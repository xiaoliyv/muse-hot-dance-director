#!/usr/bin/env python3
"""Build the compact Muse index, install archive, portable text and complete project archive."""
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
VER = json.loads((ROOT / "config/director.json").read_text(encoding="utf-8"))["version"]
SLUG = "muse-hot-dance-director"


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
    """Only self-contained instructions, no ZIP-only asset or tool references."""
    core = read("SKILL.md").split("## 制作流程",1)[1].split("## 本地执行",1)[0].strip()
    if re.search(r'(references/|config/|assets/|scripts/|\.json|\.md|/work/)',core):
        raise ValueError("独立文字版存在外部依赖。")
    return (f"Muse 热舞短片导演 · 对话版 v{VER}\n\n"
            "对话版仅包含制作规则和选舞表。请使用本次上传的人物、服装和音乐。"
            "未提供人物图、服装图或音乐时，请确认要沿用的素材。不能用示例冒充。"
            "使用宿主现有的图像、音视频和剪辑能力，缺少工具时说明可完成的步骤。\n\n"
            + core + "\n\n" + catalogue())


def wardrobe_table():
    lib = json.loads(read("config/wardrobe-library.json"))
    names = {w["id"]:w["name"] for w in json.loads(read("config/cement-walls.json"))["walls"]}
    if lib["count"] != len(lib["items"]):
        raise ValueError("服装目录计数不一致。")
    rows = [f"# 服装库 · {len(lib['items'])} 套", "",
            "用户指定的衣服优先。按曲风和速度从未用款中选服装，再检查衣物和鞋子限制。只提取穿搭，不带入模特的五官、道具或原背景。",
            "墙面为推荐值，最终以任务记录为准。正式音乐库为空时等待用户提供音乐。", "",
            "| 编号 | 服装 | 类别 | 音乐建议 | 推荐水泥墙 | 动作侧重 |","|---|---|---|---|---|---|"]
    for row in lib["items"]:
        wid=row["wall_id"]
        wall=wid+" "+names[wid]
        if row["cement_wall"]!=wall:
            raise ValueError("墙面编号与名称冲突 "+row["id"])
        rows.append(f'| {row["id"]} | {row["name"]} | {row["category"]} | '
                    f'{row["bgm"]["genre"]} {row["bgm"]["bpm"]} BPM | {wall} | {row["dance_focus"]} |')
    return "\n".join(rows)+"\n"


def release_files(full):
    """Runtime bundles include the actual character, wardrobe and all active rules."""
    manifest=json.loads(read("config/distribution.json"))
    files=set(manifest["runtime"])
    files.update(r["file"] for r in json.loads(read("config/wardrobe-library.json"))["items"])
    if full:
        files.update(manifest["full_extras"])
    return sorted(files)


def build(dest):
    if __package__:
        from . import build_studio
    else:
        import build_studio
    dest.mkdir(exist_ok=True,parents=True)
    (ROOT/"references/picker.md").write_text(catalogue(),encoding="utf-8")
    (ROOT/"references/wardrobe-library.md").write_text(wardrobe_table(),encoding="utf-8")
    (ROOT/"Muse-Dance-Studio-v1.4.html").write_text(build_studio.build(),encoding="utf-8")
    (dest/f"Muse-v{VER}-对话版.txt").write_text(portable(),encoding="utf-8-sig")
    for full in (False,True):
        archive=dest/f"{SLUG}-v{VER}{'-full' if full else ''}.zip"
        entries=release_files(full)
        with ZipFile(archive,"w",ZIP_DEFLATED,compresslevel=8) as z:
            for name in entries:
                path=ROOT/name
                if not path.is_file() or path.is_symlink() or ROOT not in path.resolve().parents:
                    raise ValueError("无效的分发文件 "+name)
                if name=="README.md" and not full:
                    path=ROOT/"templates/muse-readme.md.in"
                z.write(path,f"{SLUG}/{name}")
        with ZipFile(archive) as z:
            if z.testzip() or z.namelist()!=[f"{SLUG}/{n}" for n in entries]:
                raise ValueError("分发包未通过校验。")
        print(f"{archive.name} · {len(entries)} 个文件")


if __name__=="__main__":
    build(ROOT.parent)
