#!/usr/bin/env python3
"""Extract a frame review pack from a local short video. No Python dependencies."""
import argparse
import json
import math
import subprocess
import tempfile
from bisect import bisect_left
from fractions import Fraction
from pathlib import Path

if __package__:
    from .review_page import render
else:
    from review_page import render

CONFIG = Path(__file__).resolve().parents[1] / "config" / "director.json"


def run(command):
    try:
        result = subprocess.run(command, capture_output=True, check=True)
    except FileNotFoundError as error:
        raise RuntimeError(f"找不到 {command[0]}。请安装 FFmpeg 并加入 PATH。") from error
    except subprocess.CalledProcessError as error:
        detail = error.stderr.decode("utf-8", "replace").strip()[-600:]
        raise RuntimeError(f"{command[0]} 执行失败。\n{detail}") from error
    return result.stdout


def positive(value):
    try:
        number = float(Fraction(str(value)))
        return number if number > 0 and math.isfinite(number) else None
    except (ValueError, ZeroDivisionError, OverflowError):
        return None


def probe(clip):
    entries = ("stream=index,width,height,avg_frame_rate,duration:"
               "stream_side_data=rotation:"
               "frame=best_effort_timestamp_time,duration_time,pkt_duration_time")
    data = json.loads(run([
        "ffprobe", "-v", "error", "-select_streams", "V:0", "-show_frames",
        "-show_entries", entries, "-of", "json", str(clip.resolve())
    ]))
    frames = data.get("frames", [])
    if not data.get("streams") or not frames:
        raise ValueError("没有可解码的视频帧。请检查输入文件。")
    stream = data["streams"][0]
    fps = positive(stream.get("avg_frame_rate"))
    try:
        stamps = [float(frame["best_effort_timestamp_time"]) for frame in frames]
    except (KeyError, ValueError, TypeError) as error:
        raise ValueError("缺少有效视频时间戳，请重新封装视频。") from error
    if not all(math.isfinite(t) for t in stamps) or any(
            a > b for a, b in zip(stamps, stamps[1:])):
        raise ValueError("视频时间戳异常，无法可靠抽帧。")
    times = [round(t - stamps[0], 6) for t in stamps]
    duration = positive(stream.get("duration"))
    source = "stream"
    if not duration or duration <= times[-1]:
        last = frames[-1]
        interval = positive(last.get("duration_time")) or positive(last.get("pkt_duration_time"))
        if not interval and fps:
            interval = 1 / fps
        if not interval and len(times) > 1:
            interval = positive(times[-1] - times[-2])
        if not interval:
            raise ValueError("无法确定视频时长。")
        duration = times[-1] + interval
        source = "estimated_from_frames"
    width, height = stream["width"], stream["height"]
    rotation = next((item["rotation"] for item in stream.get("side_data_list", [])
                     if "rotation" in item), 0)
    if abs(rotation) % 180 == 90:
        width, height = height, width
    return {
        "width": width, "height": height, "rotation": rotation,
        "avg_fps": round(fps or len(times) / duration, 6),
        "duration_s": round(duration, 6), "duration_source": source,
        "frame_count": len(times), "stream_index": stream["index"]
    }, times


def nearest(times, target):
    """Use real presentation timestamps. A tie goes to the earlier frame."""
    index = bisect_left(times, target)
    if index == len(times):
        return index - 1
    if index and target - times[index - 1] <= times[index] - target + 1e-9:
        return index - 1
    return index


def schedule(times, duration, config, boundaries=None):
    selected = {}

    def add(t, cue, index=None):
        if 0 <= t < duration:
            i = nearest(times, t) if index is None else index
            check = {"target_s": round(t, 6), "cue": cue}
            if check not in selected.setdefault(i, []):
                selected[i].append(check)

    add(0, "首帧 · 核对参考图", 0)
    add(times[-1], "末帧 · 检查头脚和封面", len(times) - 1)
    add(0.5, "开场动作")
    add(duration - 0.5, "收尾动作")
    if boundaries:
        points = [(b, "自定义检查点") for b in sorted(set(boundaries))]
        if any(not math.isfinite(b) or not 0 <= b < duration for b, _ in points):
            raise ValueError(f"检查点须为有限秒数，范围为 0 ≤ t < {duration:g}。末帧会自动加入。")
    else:
        points = [(s["start"], s["cue"]) for s in config["segments"]]
        for check in config["extra_checks"]:
            add(check["at"], check["cue"])
    for t, cue in points:
        if t >= duration:
            continue
        add(t, cue)
        for delta in (-1, 1):
            add(t + delta, f"{t:g}s 前后对照")
    return [
        {"index": i, "time_s": times[i], "file": f"frame_{i:06d}.jpg",
         "checks": sorted(selected[i], key=lambda check: check["target_s"])}
        for i in sorted(selected)
    ]


def compare_specs(video, target):
    notes = []
    if abs(video["duration_s"] - target["duration_s"]) > 1 / target["fps"]:
        notes.append("时长与默认目标相差超过一帧。核对实际时间轴。")
    if abs(video["avg_fps"] - target["fps"]) > 0.01:
        notes.append("平均帧率与默认目标不同。")
    w, h = target["aspect"]
    if video["width"] * h != video["height"] * w:
        notes.append("画幅与默认目标不同。")
    if video["duration_source"] != "stream":
        notes.append("视频流未提供有效时长，使用帧时间戳估算。")
    return notes


def extract(clip, work, video, frames):
    # FFmpeg decodes once per batch. Map its sequential output back to source indices.
    for start in range(0, len(frames), 200):
        batch = frames[start:start + 200]
        expr = "+".join(f"eq(n,{f['index']})" for f in batch)
        run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(clip.resolve()),
             "-map", f"0:{video['stream_index']}", "-vf", f"select='{expr}'",
             "-fps_mode", "passthrough", "-q:v", "2", "-threads", "1",
             "-start_number", "0", "-f", "image2", str(work / "shot_%06d.jpg")])
        shots = sorted(work.glob("shot_*.jpg"))
        if len(shots) != len(batch) or not all(p.stat().st_size for p in shots):
            raise RuntimeError("提取数量与计划不符，未发布不完整结果。")
        for shot, frame in zip(shots, batch):
            shot.rename(work / frame["file"])


def load_plan(path):
    """Accept a local studio export. All segment times refer to the video, not the source song."""
    item = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    if not isinstance(item, dict) or item.get("format") not in ("muse-dance-v1.2", "muse-dance-v1.3", "muse-dance-v1.4", "muse-dance-v1.5"):
        raise ValueError("请选择 Muse v1.2 至 v1.5 编舞台导出的节拍单。")
    bpm, hit = float(item["bpm"]), float(item["hit"])
    if not 80 <= bpm <= 160 or not 4 <= hit <= 6:
        raise ValueError("节拍单的速度或主拍位置无效。")
    seq = item["segments"]
    if not isinstance(seq, list) or len(seq) != 7:
        raise ValueError("节拍单应包含七段连续动作。")
    end = 0
    segments = []
    for s in seq:
        if not isinstance(s, dict) or not isinstance(s.get("cue"), str):
            raise ValueError("节拍单缺少动作描述。")
        start = float(s["start"])
        if start != end or not start < float(s["end"]) <= 10:
            raise ValueError("节拍单存在时间空隙、重叠或越界。")
        end = float(s["end"])
        segments.append({"start": start, "end": end, "cue": f"{s['label']} · {s['cue']}"})
    if end != 10 or segments[3]["start"] != hit:
        raise ValueError("节拍单中的主拍或片尾与时间轴不一致。")
    accents = item.get("accents", [])
    if not isinstance(accents, list) or len(accents) not in (0, 4):
        raise ValueError("重拍分解应包含四个半拍。")
    for j, accent in enumerate(accents):
        if not isinstance(accent, dict) or not isinstance(accent.get("cue"), str):
            raise ValueError("缺少半拍提示。")
        t = float(accent["at"])
        if not (hit <= t < segments[3]["end"] and abs(t - hit - j*30/bpm) < 0.0011):
            raise ValueError("半拍与主拍或 BPM 不匹配。")
        accent["at"] = t
    return {"accents": accents, "id": str(item["id"]), "name": str(item["name"]), "bpm": bpm,
            "hit": hit, "segments": segments, "offset_s": float(item.get("offset_s", 0))}


def review(clip, out, boundaries, plan=None):
    if not clip.is_file():
        raise ValueError(f"找不到本地视频文件 {clip}")
    if out.is_symlink() or (out.exists() and (not out.is_dir() or any(out.iterdir()))):
        raise ValueError(f"输出目录须为空或不存在，请选择新目录。当前路径为 {out}")
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    if plan is not None:
        if boundaries:
            raise ValueError("自定义秒数和 --plan 不能同时使用。")
        dance = load_plan(plan)
        hit = dance["hit"]
        config["segments"] = dance["segments"]
        config["extra_checks"] = [
            {"at": hit - 0.12, "cue": "重拍前 · 检查预备动作是否完整"},
            {"at": hit + 0.12, "cue": "重拍后 · 对照落点与回弹"},
            {"at": 8.0, "cue": "检查头脚完整性"},
            {"at": 8.6, "cue": "核实脚位与收势"},
        ]
        config["extra_checks"].extend(
            {"at": point["at"], "cue": f"半拍 {i} · {point['cue']}"}
            for i, point in enumerate(dance["accents"], 1))
    video, times = probe(clip)
    frames = schedule(times, video["duration_s"], config, boundaries)
    report = {
        "version": config["version"], "clip": clip.name, "video": video,
        "target": config["target"], "mode": "custom" if boundaries else "default",
        "notes": compare_specs(video, config["target"]), "visual_review": "pending",
        "exported": len(frames), "frames": frames
    }
    if plan is not None:
        report.update(mode="dance", dance=dance)
        if video["duration_s"] <= dance["hit"]:
            report["notes"].append("视频在主拍前已结束，无法检查重拍动作。")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        work = Path(tmp)
        extract(clip, work, video, frames)
        (work / "manifest.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (work / "index.html").write_text(render(report), encoding="utf-8")
        out.mkdir(exist_ok=True)
        for path in work.iterdir():
            path.rename(out / path.name)
    return report


def main():
    parser = argparse.ArgumentParser(
        description="Muse v1.5 · 按实际拍点和视频帧导出检查图、清单和离线查看页。",
        epilog="示例：python3 scripts/extract_frames.py clip.mp4 review 4.8 5 5.2")
    parser.add_argument("clip", type=Path, help="本地视频")
    parser.add_argument("out_dir", nargs="?", type=Path, default=Path("check_frames"),
                        help="空目录，默认 check_frames")
    parser.add_argument("boundaries", nargs="*", type=float,
                        help="可选。用指定秒数及其前后 1 秒替代默认时间轴，保留首尾检查")
    parser.add_argument("--plan", type=Path, help="编舞台导出的节拍单 JSON，替换默认时间轴")
    args = parser.parse_args()
    try:
        result = review(args.clip, args.out_dir, args.boundaries, args.plan)
    except (ValueError, RuntimeError, OSError, KeyError, TypeError) as error:
        parser.exit(1, f"抽帧失败。{error}\n")
    meta = result["video"]
    print(f"{meta['width']}×{meta['height']}  fps={meta['avg_fps']:g}  "
          f"duration={meta['duration_s']:.3f}s  frames={result['exported']}")
    for note in result["notes"]:
        print(f"注意 · {note}")
    print(f"打开 {args.out_dir / 'index.html'} 核对画面。")


if __name__ == "__main__":
    main()
