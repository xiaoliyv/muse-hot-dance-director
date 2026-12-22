#!/usr/bin/env python3
"""Rebuild the offline studio from its local template, JS and dance data."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build():
    data = json.loads((ROOT / "references/dances.json").read_text(encoding="utf-8"))
    page = (ROOT / "templates/studio.html").read_text(encoding="utf-8")
    for tag, name in [("@@MUSIC@@", "accompaniment.js"), ("@@ENGINE@@", "beat-engine.js"), ("@@STUDIO@@", "studio.js")]:
        source = (ROOT / "scripts" / name).read_text(encoding="utf-8")
        page = page.replace(tag, source)
    return page.replace("@@DATA@@", json.dumps(data, ensure_ascii=False).replace("<", "\\u003c"))


if __name__ == "__main__":
    (ROOT / "Muse-Dance-Studio-v1.4.html").write_text(build(), encoding="utf-8")
