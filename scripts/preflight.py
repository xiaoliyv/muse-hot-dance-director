#!/usr/bin/env python3
"""Check an observed full-body anchor before issuing a motion prompt."""
import argparse
import json
import math
import os
import tempfile
from pathlib import Path

CONFIG = Path(__file__).resolve().parents[1] / "config" / "director.json"


def observed(head, shoes):
    for value in (head, shoes):
        if value is not None and (isinstance(value, bool) or not math.isfinite(value) or not 0 <= value <= 100):
            raise ValueError("请用 0 到 100 的百分数。不可见时省略对应参数。")
    if head is not None and shoes is not None and head >= shoes:
        raise ValueError("头顶坐标必须小于鞋底坐标。")
    return head is not None and shoes is not None and head > 0 and shoes < 100


def plan(head, shoes, rules):
    """Legacy movement ceiling. This never approves an anchor."""
    if not observed(head, shoes):
        return "review", "头脚不清或贴边，暂不前移。"
    low, high = rules["head_range"]
    if not low <= head <= high:
        return "hold", "头顶超出推荐区间，固定脚位。"
    for key, mode, advice in [
        ("step_limit", "step", "最多向前一小步。"),
        ("half_step_limit", "half", "最多向前半步。"),
        ("shoe_warning", "stay", "原地收尾，双脚不向前。")]:
        if shoes <= rules[key]:
            return mode, advice
    return "hold", "下沿余量不足，固定脚位。"


def check(head, shoes, rules):
    result = dict(status="review", head=head, shoes=shoes, movement=None,
                  advice="头脚未测量或贴边，先复核全身构图。", codes=[])
    if not observed(head, shoes):
        return result
    hmin, hmax = rules["head_range"]
    smin, smax = rules["shoe_pass_range"]
    height = round(shoes - head, 4)
    result["height"] = height
    issues = []
    if not hmin <= head <= hmax:
        issues.append(f"头顶应在 {hmin}%–{hmax}%")
    if not smin <= shoes <= smax:
        issues.append(f"鞋底应在 {smin}%–{smax}%")
    if height < rules["person_min_height"]:
        issues.append(f"人物高度仅 {height:g}%，至少应为 {rules['person_min_height']}%")
    if issues:
        small = height < rules["person_min_height"] or shoes < smin or head > hmax
        result.update(status="redo", codes=["FRAME_SMALL" if small else "FRAME_LARGE"],
                      advice="请重做定妆首帧。" + "，".join(issues) + "。")
    else:
        action, advice = plan(head, shoes, rules)
        result.update(status="pass", movement=action, advice=advice)
    return result


def atomic_write(path, text):
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(text)
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def apply_to_job(folder, result):
    job = json.loads((folder / "plan.json").read_text(encoding="utf-8"))
    if job.get("mode") != "cement":
        raise ValueError("仅用于新版水泥墙任务。")
    motion = folder / "motion.txt"
    draft = (folder / "motion.draft.txt").read_text(encoding="utf-8")
    if not draft.startswith("【构图待核对】"):
        raise ValueError("无法识别动作草稿。")
    if motion.is_symlink() or (motion.exists() and not motion.read_text(encoding="utf-8").startswith("【构图预检通过】")):
        raise ValueError("检测到非本工具生成的动作文件，请先保留该文件。")
    if result["status"] == "pass" and not job.get("approach"):
        result = dict(result, movement="stay", advice="保留编舞原有脚位，不向前走。")
    elif result["status"] == "pass":
        result = dict(result, advice="7.6 秒后收尾时" + result["advice"] + "鞋底不超过画高 94%。")
    if result["status"] == "pass":
        atomic_write(motion, draft.replace("【构图待核对】", "【构图预检通过】" + result["advice"], 1))
    else:
        motion.unlink(missing_ok=True)
    atomic_write(folder / "preflight.json", json.dumps(result, ensure_ascii=False, indent=2)+"\n")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--head", type=float)
    parser.add_argument("--shoes", type=float)
    parser.add_argument("--job", type=Path, help="通过时从任务草稿生成 motion.txt")
    parser.add_argument("--classic", action="store_true", help="只计算经典移动上限")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    try:
        rules = json.loads(CONFIG.read_text(encoding="utf-8"))["framing"]
        if args.classic:
            if args.job:
                parser.error("--classic 不能放行新版任务。")
            mode, advice = plan(args.head, args.shoes, rules)
            result = dict(status=mode, advice=advice)
        else:
            result = check(args.head, args.shoes, rules)
            if args.job:
                result = apply_to_job(args.job, result)
    except (OSError, ValueError, KeyError) as err:
        parser.error(str(err))
    print(json.dumps(result, ensure_ascii=False) if args.json else f"[{result['status']}] {result['advice']}")
    if not args.classic and result["status"] != "pass":
        raise SystemExit(2)


if __name__ == "__main__":
    main()
