#!/usr/bin/env python3
"""Choose movement limits from manually observed frame-height percentages."""
import argparse
import json
import math
from pathlib import Path

CONFIG = Path(__file__).resolve().parents[1] / "config" / "director.json"


def plan(head, shoes, rules):
    for value in (head, shoes):
        if value is not None and (not math.isfinite(value) or not 0 <= value <= 100):
            raise ValueError("请用 0 到 100 的百分数。不可见时省略对应参数。")
    if head is not None and shoes is not None and head >= shoes:
        raise ValueError("头顶坐标必须小于鞋底坐标。请从画面上沿向下量。")

    if head is None or shoes is None or head == 0 or shoes == 100:
        return "review", "头脚不可见、未测量或贴边。先核对全身参考图，暂不安排前移。"
    low, high = rules["head_range"]
    if not low <= head <= high:
        return "hold", "头顶超出推荐区间。保留首帧，原地小幅律动，提示构图偏差。"
    if shoes <= rules["step_limit"]:
        return "step", "最多向前一小步，也可原地收尾。"
    if shoes <= rules["half_step_limit"]:
        return "half", "最多向前半步，随后落稳。"
    if shoes <= rules["shoe_warning"]:
        return "stay", "双脚原地，靠肩部律动和眼神完成互动。"
    return "hold", "下沿余量不足。双脚固定，不前倾，改用眼神或轻触已有配饰。"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--head", type=float, help="头发或帽顶的纵坐标百分数")
    parser.add_argument("--shoes", type=float, help="双鞋最下缘的纵坐标百分数")
    args = parser.parse_args()
    try:
        rules = json.loads(CONFIG.read_text(encoding="utf-8"))["framing"]
        mode, advice = plan(args.head, args.shoes, rules)
    except (OSError, ValueError, KeyError) as err:
        parser.error(str(err))
    print(f"[{mode}] {advice}")


if __name__ == "__main__":
    main()
