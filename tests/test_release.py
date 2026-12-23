"""Contract checks for the current automatic workflow and historical inputs."""
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest
from unittest.mock import patch
import os

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import audio_qc
import build_muse
import extract_frames as ex
import preflight


def data(name):
    return json.loads((ROOT / "config" / (name+".json")).read_text(encoding="utf-8"))


CFG = data("director")


class Release(unittest.TestCase):
    def test_gate(self):
        for h,s,expected in [(28,82,"redo"),(28,87.9,"redo"),(28,88,"pass"),(28,90,"pass"),
                             (28,92,"pass"),(28,93,"redo"),(25,90,"redo"),(34,88,"redo"),
                             (32,92,"pass"),(None,90,"review"),(0,90,"review"),(28,100,"review")]:
            with self.subTest(head=h,shoes=s):
                result=preflight.check(h,s,CFG["framing"])
                self.assertEqual(result["status"], expected)
                self.assertEqual(result["movement"] is None, expected!="pass")
                self.assertLessEqual(len(result["codes"]),1)

    def test_audio_thresholds(self):
        for a,b,status in [(-15,-1,"pass"),(-13,-1,"pass"),(-14,-.99,"off"),(-12.48,-.57,"off"),
                           (-15.01,-2,"off"),(float("-inf"),-5,"off")]:
            self.assertEqual(audio_qc.evaluate(a,b)["status"],status)
        self.assertIn("afade=t=out:st=9.7:d=0.3",audio_qc.delivery_filter())

    def test_review_coverage_for_all_old_plans(self):
        plans=list((ROOT/"examples").rglob("*-plan.json"))
        self.assertEqual(len(plans),29)
        mock_video=dict(width=720,height=1280,avg_fps=24,duration_s=10,duration_source="stream",frame_count=240)
        stamps=[round(i/24,6) for i in range(240)]
        with tempfile.TemporaryDirectory() as tmp, patch.object(ex,"probe",return_value=(mock_video,stamps)), patch.object(ex,"extract"):
            for plan in plans:
                report=ex.review(ROOT/"examples/demo-grey-cap-street.mp4",Path(tmp)/plan.stem,[],plan,
                                 measured_audio={"status":"pass"})
                frames=report["frames"]
                self.assertEqual(len(frames),len({f["index"] for f in frames}))
                self.assertEqual(frames[-1]["index"],239)
                for t in CFG["acceptance"]["checkpoints_s"]:
                    self.assertLessEqual(min(abs(f["time_s"]-t) for f in frames),1/48+1e-6,plan.name)
                if report["dance"]["segments"][-1]["start"]>9.2:
                    self.assertIn("TEMPO_RUSH","".join(report["notes"]))

    def test_catalogue_and_deviations(self):
        lib=data("wardrobe-library")
        ids=[w["id"] for w in lib["items"]]
        self.assertEqual(ids,[f"WARD-{n:03d}" for n in range(1,200)])
        self.assertEqual(lib["count"],CFG["hard_lock"]["wardrobe"]["count"])
        self.assertEqual(lib["count"],len(ids))
        self.assertTrue(all((ROOT/w["file"]).is_file() for w in lib["items"]))
        self.assertEqual({w["category"] for w in lib["items"]},set(data("matching")["profiles"]))
        codes=set(re.findall(r"^\| ([A-Z_]+) \|",build_muse.read("references/acceptance.md"),re.M))
        self.assertEqual(codes,set(CFG["acceptance"]["deviation_codes"]))
        self.assertEqual(data("choreography")["action_density"]["gesture_ratio_max"],.3)

    def test_both_release_manifests(self):
        for full in [False,True]:
            files=build_muse.release_files(full)
            for name in ("scripts/preflight.py","scripts/audio_qc.py","scripts/direction.js",
                         "config/matching.json","config/prompt-templates.json","assets/character-reference.png",
                         "CHANGELOG.md","references/acceptance.md","SKILL.md"):
                self.assertIn(name,files)
            self.assertTrue(all(row["file"] in files for row in data("wardrobe-library")["items"]))
            self.assertTrue(all((ROOT/name).is_file() for name in files))
            self.assertFalse(any("__pycache__" in name for name in files))
            self.assertEqual("tests/test_muse.py" in files,full)

    def test_links_and_wardrobe_index(self):
        self.assertEqual(build_muse.wardrobe_table(),build_muse.read("references/wardrobe-library.md"))
        for full in [False,True]:
            files=set(build_muse.release_files(full))
            for name in sorted(files):
                if not name.endswith(".md"):
                    continue
                page=build_muse.read("templates/muse-readme.md.in" if name=="README.md" and not full else name)
                for target in re.findall(r"\]\(([^)#]+)\)",page):
                    if "://" in target:
                        continue
                    dest=Path(os.path.normpath(Path(name).parent/target)).as_posix()
                    self.assertTrue(dest in files or any(f.startswith(dest+"/") for f in files), (name,dest))
