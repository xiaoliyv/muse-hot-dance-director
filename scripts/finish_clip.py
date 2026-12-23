#!/usr/bin/env python3
"""Use the selected BGM exactly once. Keep the rendered video stream and export review frames."""
import argparse
import json
import tempfile
import wave
from pathlib import Path
if __package__:
    from .extract_frames import load_plan, probe, review, run
    from . import audio_qc
else:
    from extract_frames import load_plan, probe, review, run
    import audio_qc


def finish(clip, job, dest):
    if dest.exists() or dest.is_symlink():
        raise ValueError("交付目录已存在，请另选新目录。")
    plan = job / "plan.json"
    dance = load_plan(plan)
    if dance["mode"] == "cement":
        gate = job / "preflight.json"
        if not gate.is_file() or json.loads(gate.read_text(encoding="utf-8")).get("status") != "pass":
            raise ValueError("此任务还未通过构图预检。请先核对 F，使用 preflight.py --job 记录结果。")
    audio = job / "music.wav"
    with wave.open(str(audio), "rb") as stream:
        if stream.getnframes() != stream.getframerate() * 10:
            raise ValueError("请使用对应任务输出的 10 秒音乐。")
    spec, stamps = probe(clip)
    if abs(spec["duration_s"] - 10) > 0.05 or stamps[-1] < 9.90:
        raise ValueError("视频长度与 10 秒音轨不符，先检查生成参数。未自动变速或裁切。")
    dest.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        folder = Path(tmp) / "delivery"
        folder.mkdir()
        out = folder / "dance.mp4"
        # Always encode from the original selected WAV, even on a peak-overshoot retry.
        processed = []
        for attempt, margin in enumerate((0, 1, 2)):
            candidate = folder / f"take-{attempt}.mp4"
            run(["ffmpeg", "-nostdin", "-v", "error", "-n", "-i", str(clip.resolve()),
                 "-i", str(audio.resolve()), "-map", f"0:{spec['stream_index']}", "-map", "1:a:0",
                 "-map_metadata", "-1", "-map_chapters", "-1", "-c:v", "copy", "-c:a", "aac",
                 "-af", audio_qc.delivery_filter(margin), "-ar", str(audio_qc.RULES["rate"]),
                 "-b:a", audio_qc.RULES["bitrate"], "-movflags", "+faststart", str(candidate)])
            metrics = audio_qc.measure(candidate)
            metrics.update(fade_out_s=audio_qc.RULES["fade_out_s"], extra_headroom_db=margin)
            processed.append((candidate, metrics))
            if metrics.get("true_peak_dbtp", -100) <= audio_qc.RULES["true_peak_db"]:
                break
        chosen, metrics = processed[-1]
        chosen.rename(out)
        for candidate, _ in processed[:-1]:
            candidate.unlink()
        streams = json.loads(run(["ffprobe", "-v", "error", "-show_entries",
                                  "stream=codec_type,start_time,duration", "-of", "json", str(out)]))["streams"]
        indexed = {s["codec_type"]: s for s in streams}
        if set(indexed) != {"video", "audio"} or len(streams) != 2:
            raise ValueError("封装后音视频轨道数量异常。")
        start_delta = float(indexed["audio"]["start_time"]) - float(indexed["video"]["start_time"])
        if abs(start_delta) > .05 or abs(float(indexed["audio"]["duration"]) - 10) > .05:
            raise ValueError("封装后音轨起点或时长异常，需要检查原视频的时间戳。")
        report = review(out, folder / "review", [], plan, measured_audio=metrics)
        if report["video"]["frame_count"] != spec["frame_count"]:
            raise ValueError("封装改变了视频帧数，请检查输入片段。")
        folder.rename(dest)
        return report


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("clip", type=Path)
    p.add_argument("job", type=Path)
    p.add_argument("delivery", type=Path)
    args = p.parse_args()
    try:
        report = finish(args.clip, args.job, args.delivery)
    except (RuntimeError, ValueError, KeyError, TypeError, OSError, wave.Error, EOFError) as e:
        p.exit(1, f"未完成合成。{e}\n")
    print(f"视频与音乐已封装，抽取 {report['exported']} 帧。仍需看图和连续回放核对人物、服装和动作落点。")
    for note in report["notes"]:
        print(note)
