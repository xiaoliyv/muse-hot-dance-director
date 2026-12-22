#!/usr/bin/env python3
"""Build the compact Muse index, install archive, portable text and complete project archive."""
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
VER = json.loads((ROOT / "config/director.json").read_text(encoding="utf-8"))["version"]
SLUG = "muse-hot-dance-director"
FILES = ("SKILL.md skill.yaml LICENSE config/director.json config/look.example.json config/wardrobe.json "
         "references/auto.md references/dances.json references/picker.md scripts/auto-director.js scripts/match.js "
         "scripts/beat-engine.js scripts/finish_clip.py scripts/extract_frames.py scripts/review_page.py").split()


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def catalogue():
    data = json.loads(read("references/dances.json"))
    rules = json.loads(read("config/wardrobe.json"))
    header = ["# 58 套速选表", "", "先按脚位与衣物限制排除不适用项，再看风格、建议速度与当前音乐。"
              "套名不用写入画面。脚位由小到大为固定、原地、侧步。主拍一列是两拍口令或动作。", "",
              "| 编号 · 舞名 | 适配风格 | 脚位 | 练习 BPM | 主拍 |",
              "|---|---|---|---:|---|"]
    for d in data:
        n = int(d["id"][1:])
        styles = "、".join(k for k, group in rules["styles"].items() if n in group)
        cue = d["moves"][3] + (("　" + " → ".join(d["counts"])) if d.get("counts") else "")
        header.append(f'| {d["id"]} · {d["name"]} | {styles} | {d["space"]} | {d["bpm"]} | {cue} |')
    return "\n".join(header)+"\n"


def portable():
    # A standalone text version for hosts with no ZIP or shell support.
    main = read("SKILL.md").split("---\n", 2)[2].strip()
    main = main.replace("先读这个文件。只收到包时", "只收到说明时").replace("收到安装包或分批上传","收到说明或分批上传")
    main = main.replace("，再按编号读取 [58 套动作](references/dances.json) 中对应的动作", "，按表中主拍和服装限制自然补齐前后动作")
    main = main.replace("可运行脚本时按 [执行说明](references/auto.md) 自动生成两段指令、音乐和节拍单。脚本不可用时由你看图、试听并按同一规则完成。","用你能调用的工具看图、试听、剪辑和渲染，按下文规则编排。")
    main = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"「\1」",main)
    extra = read("references/auto.md").split("1. 先限动作。")[1]
    extra = re.sub("3. 脚本具体计分.*?\n","3. 服装适配和速度接近同样重要。优先鼓点轮廓一致的动作，避免重复。\n",extra)
    header = "Muse 对话版 v1.5.0　|　直接阅读本文件即可。无需 ZIP 或外部脚本。请在本次对话内持续使用以下工作流程。\n\n"
    return header+main+"\n\n## 选舞与执行\n\n1. 先限动作。"+extra+"\n"+catalogue()


def build(dest):
    (ROOT / "references/picker.md").write_text(catalogue(),encoding="utf-8")
    dest.mkdir(exist_ok=True,parents=True)
    (dest / f"Muse-v{VER}-对话版.txt").write_text(portable(),encoding="utf-8-sig")
    with ZipFile(dest/f"{SLUG}-v{VER}.zip","w",ZIP_DEFLATED,compresslevel=8) as z:
        for name in FILES:
            z.write(ROOT/name, f"{SLUG}/{name}")
        z.write(ROOT/"templates/muse-readme.md.in",f"{SLUG}/README.md")
    with ZipFile(dest/f"{SLUG}-v{VER}-full.zip","w",ZIP_DEFLATED,compresslevel=8) as z:
        roots = ["LICENSE","README.md","SKILL.md","skill.yaml",".gitignore","X长文_最终版.md",
                 "Muse-Dance-Studio-v1.4.html"]
        selected = [ROOT/name for name in roots]
        for folder in ("assets","config","examples","references","scripts","templates","tests"):
            selected.extend(sorted((ROOT/folder).rglob("*")))
        for p in selected:
            if p.is_file() and not p.is_symlink() and "__pycache__" not in p.parts and p.suffix!=".pyc":
                z.write(p, f"{SLUG}/{p.relative_to(ROOT).as_posix()}")


if __name__=="__main__":
    build(ROOT.parent)
