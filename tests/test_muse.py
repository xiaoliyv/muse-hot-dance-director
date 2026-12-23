"""Integration checks for the image-role prompts, audio plan and final delivery."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_muse
import extract_frames
import finish_clip
import preflight

JS = shutil.which("node")
AUDIO = JS and shutil.which("ffmpeg")
VIDEO = AUDIO and shutil.which("ffprobe")


def task(tempo, dest, look=None, song=None):
    return subprocess.run(["node", str(ROOT / "scripts/auto-director.js"),
        str(look or ROOT / "config/look.example.json"),
        str(song or ROOT / f"examples/bgm/Muse-{tempo}.mp3"), str(dest)],
        capture_output=True, text=True)


class MuseTests(unittest.TestCase):
    def test_readable_portable(self):
        src = build_muse.portable()
        self.assertEqual(src.count("| D"), 58)
        for name in ("references/", "config/", ".json", ".md", "/work/"):
            self.assertNotIn(name, src)
        self.assertIn("定妆图 F", src)
        self.assertEqual(build_muse.catalogue(), build_muse.read("references/picker.md"))

    @unittest.skipUnless(JS, "需要 Node.js")
    def test_matching(self):
        subprocess.run(["node", str(ROOT / "tests/test_match.js")], check=True)

    @unittest.skipUnless(AUDIO, "需要 Node.js 与 FFmpeg")
    def test_three_tracks(self):
        with tempfile.TemporaryDirectory() as tmp:
            ids=set()
            for tempo in (96,120,144):
                out = Path(tmp)/f"歌 {tempo}"
                result=task(tempo, out)
                self.assertEqual(result.returncode,0,result.stderr)
                self.assertNotEqual(task(tempo,out).returncode,0)
                plan = extract_frames.load_plan(out/"plan.json")
                ids.add(plan["id"])
                self.assertAlmostEqual(plan["bpm"], tempo, delta=.3)
                self.assertAlmostEqual(plan["hit"], 5, delta=.025)
                self.assertEqual(plan["offset_s"],0)
                with wave.open(str(out/"music.wav"),"rb") as w:
                    self.assertEqual((w.getnchannels(),w.getframerate(),w.getnframes()),(2,48000,480000))
                self.assertFalse((out/"motion.txt").exists())
                self.assertIn("唯一视频首帧",(out/"motion.draft.txt").read_text(encoding="utf-8"))
                self.assertEqual(plan["segments"][-1]["start"],9.2)
            self.assertEqual(len(ids),3)

    @unittest.skipUnless(AUDIO, "需要 Node.js 与 FFmpeg")
    def test_trim_audio_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)
            song=folder/"音乐 带前奏.wav"
            subprocess.run(["ffmpeg","-v","error","-i",str(ROOT/"examples/bgm/Muse-120.mp3"),
                            "-af","adelay=12125:all=1","-ar","48000","-ac","2",str(song)],check=True)
            look = json.loads(build_muse.read("config/look.example.json"))
            look["start_s"]=12.125
            changed = folder/"新任务.json"
            changed.write_text(json.dumps(look),encoding="utf-8")
            result=task(120,folder/"work",changed,song)
            self.assertEqual(result.returncode,0,result.stderr)
            plan=json.loads((folder/"work/plan.json").read_text(encoding="utf-8"))
            self.assertAlmostEqual(plan["source_hit_s"],12.125+plan["hit"])
            with wave.open(str(song),"rb") as src, wave.open(str(folder/"work/music.wav"),"rb") as cut:
                src.setpos(582000)
                self.assertTrue(src.readframes(480000)==cut.readframes(480000))

    @unittest.skipUnless(VIDEO, "需要 Node.js、FFmpeg 与 ffprobe")
    def test_finish_and_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            job=Path(tmp)/"audio"
            out=Path(tmp)/"ready"
            self.assertEqual(task(120,job).returncode,0)
            movie=ROOT/"examples/demo-grey-cap-street.mp4"
            with self.assertRaisesRegex(ValueError,"预检"):
                finish_clip.finish(movie,job,out)
            rules=json.loads(build_muse.read("config/director.json"))["framing"]
            preflight.apply_to_job(job,preflight.check(28,90,rules))
            self.assertTrue((job/"motion.txt").read_text(encoding="utf-8").startswith("【构图预检通过】"))
            report=finish_clip.finish(movie,job,out)
            self.assertEqual(report["audio"]["status"],"pass")
            self.assertLessEqual(report["audio"]["true_peak_dbtp"],-1)
            self.assertLessEqual(abs(report["audio"]["lufs"]+14),1)
            self.assertIn("LUFS",(out/"review/index.html").read_text(encoding="utf-8"))
            self.assertEqual(report["audio"]["fade_out_s"],.3)
            preflight.apply_to_job(job,preflight.check(28,82,rules))
            self.assertFalse((job/"motion.txt").exists())
            self.assertTrue((out/"dance.mp4").is_file())
            self.assertTrue((out/"review/index.html").is_file())
            self.assertEqual(report["video"]["frame_count"],240)
            self.assertEqual(report["visual_review"],"pending")
            self.assertEqual(len(report["dance"]["accents"]),4)
            with self.assertRaises(ValueError):
                finish_clip.finish(movie,job,out)
