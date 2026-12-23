"""Measure the decoded delivery stream. Never infer its peaks from the source WAV."""
import json
import math
import re
import subprocess
from pathlib import Path

RULES = json.loads((Path(__file__).resolve().parents[1] / "config/audio.json").read_text(encoding="utf-8"))


def normalizer(ceiling):
    return f"loudnorm=I={RULES['loudness_lufs']}:TP={ceiling:g}:LRA={RULES['lra']}"


def delivery_filter(extra_headroom=0):
    rate = RULES["rate"]
    fade = RULES["fade_out_s"]
    return (normalizer(RULES["true_peak_db"] - extra_headroom)
            + f",aresample={rate},apad=whole_len={rate*10},atrim=end_sample={rate*10},"
            + f"afade=t=out:st={10-fade:g}:d={fade:g}")


def evaluate(loudness, peak):
    if not all(math.isfinite(x) for x in (loudness, peak)):
        return {"status": "off", "code": "AUDIO_OFF", "reason": "静音或无法得到有限读数。"}
    issues = []
    if abs(loudness - RULES["loudness_lufs"]) > RULES["tolerance_lu"]:
        issues.append("综合响度超出允许范围")
    if peak > RULES["true_peak_db"]:
        issues.append("真峰值超限")
    return {"status": "off" if issues else "pass", "code": "AUDIO_OFF" if issues else None,
            "lufs": loudness, "true_peak_dbtp": peak, "reason": "，".join(issues),
            "target_lufs": RULES["loudness_lufs"], "tolerance_lu": RULES["tolerance_lu"],
            "peak_limit_dbtp": RULES["true_peak_db"]}


def measure(clip):
    command = ["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-v", "info",
               "-i", str(clip.resolve()), "-map", "0:a:0", "-vn",
               "-af", normalizer(RULES["true_peak_db"]) + ":print_format=json", "-f", "null", "-"]
    try:
        job = subprocess.run(command, capture_output=True, timeout=90)
        log = job.stderr.decode("utf-8", "replace")
        if "matches no streams" in log or "does not match any streams" in log:
            return {"status": "off", "code": "AUDIO_OFF", "reason": "未找到音轨。"}
        data = re.findall(r'\{\s*"input_i"[^{}]*\}', log)
        if job.returncode == 0 and data:
            info = json.loads(data[-1])
            return evaluate(float(info["input_i"]), float(info["input_tp"]))
    except (OSError, ValueError, KeyError, subprocess.TimeoutExpired):
        pass
    return {"status": "unmeasured", "code": None, "reason": "无法复测音频，需人工复核。"}
