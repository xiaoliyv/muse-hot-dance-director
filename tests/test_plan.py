"""Offline studio and audio-aware frame selection."""
import csv
import json
import subprocess
import sys
import shutil
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_studio
import extract_frames
import review_page


class DanceTests(unittest.TestCase):
    def test_offline_page(self):
        html = (ROOT / "Muse-Dance-Studio-v1.4.html").read_text(encoding="utf-8")
        self.assertEqual(html, build_studio.build())
        self.assertNotIn("@@", html)
        self.assertNotIn("<script src=", html)

    def test_dances(self):
        dances = json.loads((ROOT / "references/dances.json").read_text(encoding="utf-8"))
        self.assertEqual([d["id"] for d in dances], [f"D{i:02d}" for i in range(1, 59)])
        self.assertEqual(len(set(d["style"] for d in dances)), 12)
        self.assertEqual(len(set(d["moves"][3] for d in dances)), 58)
        self.assertTrue(all(len(d["moves"]) == 6 and d["caption"] and d["fallback"] for d in dances))

    def test_douyin_topics(self):
        rows = json.loads((ROOT/"references/dances.json").read_text(encoding="utf-8"))[38:]
        self.assertEqual(len(rows), 20)
        self.assertEqual(len({d["trend"]["keyword"] for d in rows}), 20)
        with (ROOT/"references/douyin-charts.csv").open(encoding="utf-8-sig") as f:
            records = list(csv.reader(f))[1:]
        for d in rows:
            history = d["trend"]["history"]
            self.assertEqual([r["date"] for r in history], sorted({r["date"] for r in history},reverse=True))
            self.assertTrue(all("2026-12-19" <= r["date"] <= "2026-12-22"
                                and 1 <= r["rank"] <= 50 for r in history))
            actual = [(r[3][:10],int(r[4])) for r in records if r[0]==d["id"]]
            self.assertEqual(actual, [(r["date"],r["rank"]) for r in history])

    def test_all_new_sheet_exports(self):
        data = json.loads((ROOT/"references/dances.json").read_text(encoding="utf-8"))
        folder = ROOT/"examples/douyin"
        text = (folder/"抖音卡点舞-20套提示词.txt").read_text(encoding="utf-8-sig")
        self.assertEqual(text.count("可复制提示词"), 21)
        for d in data[38:]:
            path=folder/(d["id"]+"-plan.json")
            sheet=extract_frames.load_plan(path)
            self.assertEqual(sheet["name"], d["name"])
            self.assertEqual([x["cue"] for x in sheet["accents"]], d["counts"])
            self.assertIn(d["trend"]["keyword"],text)
            for move in d["moves"]:
                self.assertIn(move, text)

    @unittest.skipUnless(shutil.which("ffprobe") and shutil.which("ffmpeg"), "需要 FFmpeg")
    def test_douyin_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = extract_frames.review(ROOT/"examples/demo-grey-cap-street.mp4", Path(tmp)/"out", [],
                                      ROOT/"examples/douyin/D41-plan.json")
            self.assertEqual(r["dance"]["id"], "D41")
            html = review_page.render(r)
            for a in r["dance"]["accents"]:
                self.assertIn(a["cue"], html)
                self.assertTrue(any(abs(f["time_s"] - a["at"]) <= 1/48+1e-6 for f in r["frames"]))

    def test_kpop_plans(self):
        files = sorted((ROOT / "examples/kpop").glob("*-plan.json"))
        self.assertEqual(len(files), 8)
        for f in files:
            dance = extract_frames.load_plan(f)
            self.assertEqual(len(dance["accents"]), 4)
            self.assertEqual(dance["accents"][0]["at"], dance["hit"])

    @unittest.skipUnless(shutil.which("ffprobe") and shutil.which("ffmpeg"), "需要 FFmpeg")
    def test_d32_frames(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = extract_frames.review(ROOT / "examples/demo-grey-cap-street.mp4", Path(tmp)/"out", [],
                                      ROOT / "examples/kpop/D32-plan.json")
            ids = [frame["index"] for frame in r["frames"]
                   if any(c["cue"].startswith("半拍 ") for c in frame["checks"])]
            self.assertEqual(ids, [120,126,132,138])

    def test_plan_errors(self):
        path = ROOT / "examples/D04-plan.json"
        d = json.loads(path.read_text(encoding="utf-8"))
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp) / "plan.json"
            for bad in (dict(d, hit=0), dict(d, bpm="NaN"), dict(d, segments=[]), {}):
                f.write_text(json.dumps(bad), encoding="utf-8")
                with self.assertRaises(ValueError):
                    extract_frames.load_plan(f)
            d["segments"][2]["start"] += 0.2
            f.write_text(json.dumps(d), encoding="utf-8")
            with self.assertRaises(ValueError):
                extract_frames.load_plan(f)

    @unittest.skipUnless(shutil.which("ffprobe") and shutil.which("ffmpeg"), "需要 FFmpeg")
    def test_plan_and_video(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "out"
            r = extract_frames.review(ROOT / "examples/demo-grey-cap-street.mp4", out, [],
                                      ROOT / "examples/D04-plan.json")
            hit = r["dance"]["hit"]
            self.assertEqual(r["mode"], "dance")
            self.assertNotEqual(hit, 5.0)
            self.assertIn("斜线切拍", review_page.render(r))
            for t in [hit-0.12, hit, hit+0.12]:
                self.assertTrue(any(abs(frame["time_s"]-t) <= 1/48+1e-6 for frame in r["frames"]))
            self.assertEqual(r["frames"][-1]["index"], 239)

    @unittest.skipUnless(shutil.which("node"), "需要 Node.js")
    def test_beat_engine(self):
        subprocess.run(["node", str(ROOT / "tests/test_beats.js")], check=True)
        subprocess.run(["node", "--check", str(ROOT / "scripts/studio.js")], check=True)
