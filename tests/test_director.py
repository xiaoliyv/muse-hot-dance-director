"""Run from the project directory with python3 -m unittest discover -s tests -v."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import extract_frames as ex
import preflight

CFG = json.loads(ex.CONFIG.read_text(encoding="utf-8"))
VIDEO = ROOT / "examples" / "demo-grey-cap-street.mp4"
SAMPLE = [round(i / 24, 6) for i in range(240)]


class Preflight(unittest.TestCase):
    def mode(self, h, s):
        return preflight.plan(h, s, CFG["framing"])[0]

    def test_step_thresholds(self):
        for s, expected in [(85, "step"), (85.1, "half"), (90, "half"),
                            (90.1, "stay"), (94, "stay"), (94.1, "hold")]:
            with self.subTest(shoes=s):
                self.assertEqual(self.mode(28, s), expected)

    def test_missing_and_edge(self):
        for h, s in [(None, None), (28, None), (None, 90), (0, 90), (28, 100)]:
            self.assertEqual(self.mode(h, s), "review")

    def test_head_overrides_shoes(self):
        for h in [25.9, 34.1]:
            self.assertEqual(self.mode(h, 82), "hold")
        for h in [26, 34]:
            self.assertEqual(self.mode(h, 82), "step")

    def test_invalid_measurement(self):
        for h, s in [(95, 28), (28, 28), (-1, 80), (20, 101), (float("nan"), 80)]:
            with self.assertRaises(ValueError):
                self.mode(h, s)


class Schedule(unittest.TestCase):
    def test_continuous_time_and_template(self):
        template = (ROOT / "templates/dance-prompt-template.md").read_text(encoding="utf-8")
        previous = 0
        for segment in CFG["segments"]:
            start, end = segment["start"], segment["end"]
            self.assertEqual(start, previous)
            self.assertGreater(end, start)
            self.assertIn(f"{start:.2f}–{end:.2f}s", template)
            previous = end
        self.assertEqual(previous, CFG["target"]["duration_s"])

    def test_default(self):
        records = ex.schedule(SAMPLE, 10, CFG)
        required = CFG["acceptance"]["checkpoints_s"]
        for t in required:
            self.assertLessEqual(min(abs(f["time_s"]-t) for f in records),1/48+1e-6)
        indices = [row["index"] for row in records]
        self.assertEqual(indices, sorted(set(indices)))
        self.assertTrue({0, 12, 48, 115, 120, 125, 158, 182, 192, 206, 221, 239}
                        .issubset(indices))
        requested = {c["target_s"] for f in records for c in f["checks"]}
        for seg in CFG["segments"]:
            for d in (-1, 0, 1):
                t = round(seg["start"] + d, 6)
                if 0 <= t < 10:
                    self.assertIn(t, requested)

    def test_nearby_and_identical_targets(self):
        records = ex.schedule(SAMPLE, 10, CFG, [5, 5.001, 5.04, 5.04])
        by_index = {row["index"]: row for row in records}
        self.assertEqual(len(records), 10)
        self.assertNotEqual(by_index[120]["file"], by_index[121]["file"])
        self.assertEqual(len(by_index[120]["checks"]), 2)

    def test_invalid_times(self):
        for b in [-1, 10, 32, float("inf"), float("nan")]:
            with self.assertRaises(ValueError):
                ex.schedule(SAMPLE, 10, CFG, [b])

    def test_last_timestamp_and_short_clip(self):
        tail = ex.schedule(SAMPLE, 10, CFG, [9.99])[-1]
        self.assertEqual(tail["index"], 239)
        self.assertIn(9.99, [c["target_s"] for c in tail["checks"]])
        self.assertEqual(len(ex.schedule([0], 0.04, CFG)), 1)
        self.assertEqual(len(ex.schedule([0, 0.04], 0.08, CFG)), 2)

    def test_irregular_pts(self):
        self.assertEqual(ex.nearest([0, 0.04, 0.24, 0.31], 0.18), 2)
        self.assertEqual(ex.nearest([0, 0.04, 0.24, 0.31], 0.14), 1)

    def test_nonzero_pts_rotation_and_missing_duration(self):
        data = {"streams": [{"index": 1, "width": 1280, "height": 720,
                             "avg_frame_rate": "0/0", "side_data_list": [{"rotation": -90}]}],
                "frames": [{"best_effort_timestamp_time": "5.00"},
                           {"best_effort_timestamp_time": "5.05", "duration_time": "0.05"}]}
        with patch.object(ex, "run", return_value=json.dumps(data)):
            meta, times = ex.probe(VIDEO)
        self.assertEqual(times, [0, 0.05])
        self.assertEqual((meta["width"], meta["height"]), (720, 1280))
        self.assertEqual(meta["avg_fps"], 20)
        self.assertEqual(meta["duration_s"], 0.1)
        self.assertEqual(len(ex.compare_specs(meta, CFG["target"])), 3)

    def test_missing_dependency(self):
        with patch.object(subprocess, "run", side_effect=FileNotFoundError):
            with self.assertRaisesRegex(RuntimeError, "ffprobe"):
                ex.probe(VIDEO)

    def test_existing_results_protected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "keep.txt"
            path.write_text("original", encoding="utf-8")
            with self.assertRaises(ValueError):
                ex.review(VIDEO, path.parent, [])
            self.assertEqual(path.read_text(encoding="utf-8"), "original")


class Gallery(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            self.images.append(dict(attrs)["src"])


class PackagedExample(unittest.TestCase):
    def test_annotated_gallery_is_complete(self):
        folder = ROOT / "examples" / "demo-review"
        report = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(report["version"], "1.5.0")  # historical hand-annotated fixture
        self.assertEqual(report["visual_review"], "annotated")
        self.assertEqual(report["exported"], 26)
        self.assertEqual(ex.render(report), (folder / "index.html").read_text(encoding="utf-8"))
        for frame in report["frames"]:
            self.assertTrue((folder / frame["file"]).is_file())

    def test_filename_is_escaped(self):
        report = json.loads((ROOT / "examples/demo-review/manifest.json").read_text(encoding="utf-8"))
        report["clip"] = "<script>alert(1)</script>.mp4"
        self.assertNotIn("<script>", ex.render(report))


@unittest.skipUnless(shutil.which("ffprobe") and shutil.which("ffmpeg"), "需要 FFmpeg")
class VideoIntegration(unittest.TestCase):
    def test_real_demo_and_gallery(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "抽帧 demo"
            result = ex.review(VIDEO, out, [])
            v = result["video"]
            self.assertEqual((v["width"], v["height"], v["frame_count"]), (720, 1280, 240))
            self.assertEqual((v["avg_fps"], v["duration_s"]), (24, 10))
            self.assertEqual(ex.compare_specs(v, CFG["target"]), [])
            self.assertEqual(result["audio"]["code"], "AUDIO_OFF")
            self.assertIn("AUDIO_OFF", result["notes"][0])
            self.assertEqual(result["exported"], len(list(out.glob("*.jpg"))))
            self.assertEqual(result["exported"], len(ex.schedule(SAMPLE,10,CFG)))
            self.assertTrue({0, 36, 239} <= {f["index"] for f in result["frames"]})
            self.assertEqual(json.loads((out / "manifest.json").read_text(encoding="utf-8")), result)
            parser = Gallery()
            parser.feed((out / "index.html").read_text(encoding="utf-8"))
            self.assertEqual(parser.images, [f["file"] for f in result["frames"]])
            for file in parser.images:
                self.assertTrue((out / file).read_bytes().startswith(b"\xff\xd8"))
            # Decode the last frame independently, without a select filter.
            last = Path(tmp) / "last.jpg"
            ex.run(["ffmpeg", "-v", "error", "-ss", "9.958", "-i", str(VIDEO),
                    "-frames:v", "1", "-q:v", "2", "-threads", "1", str(last)])
            self.assertEqual(last.read_bytes(), (out / parser.images[-1]).read_bytes())

    def test_short_clip_cli(self):
        with tempfile.TemporaryDirectory() as tmp:
            clip = Path(tmp) / "短片 demo.mp4"
            out = Path(tmp) / "check"
            ex.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                    "testsrc2=size=96x128:rate=25:duration=0.2", "-c:v", "mpeg4", str(clip)])
            ex.run([sys.executable, "-B", str(ROOT / "scripts/extract_frames.py"),
                    str(clip), str(out), "0.04", "0.08", "0.199"])
            report = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual([f["index"] for f in report["frames"]], [0, 1, 2, 4])
            self.assertEqual(len(ex.compare_specs(report["video"], CFG["target"])), 3)
            self.assertEqual(report["audio"]["status"], "off")
            self.assertIn("AUDIO_OFF",report["notes"][-1])

    def test_invalid_clip(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "bad.mp4"
            out = Path(tmp) / "output"
            bad.write_bytes(b"invalid media")
            with self.assertRaises(RuntimeError):
                ex.review(bad, out, [])
            self.assertFalse(out.exists())


if __name__ == "__main__":
    unittest.main()
