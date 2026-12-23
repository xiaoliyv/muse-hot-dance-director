"""Render a portable gallery with local image links and no remote dependencies."""
from html import escape


def render(report):
    video = report["video"]
    name = escape(report["clip"])
    label = "自定义检查" if report["mode"] == "custom" else "标准时间轴"
    if report["mode"] == "dance":
        dance = report["dance"]
        label = (f"{escape(dance['id'])} {escape(dance['name'])} · "
                 f"{dance['bpm']:g} BPM · 主拍 {dance['hit']:.3f} s")
    status = "示例已标注" if report.get("visual_review") == "annotated" else "待人工确认"
    cards = []
    for frame in report["frames"]:
        time = frame["time_s"]
        cues = list(dict.fromkeys(item["cue"] for item in frame["checks"]))
        focal = [cue for cue in cues if not cue.endswith("前后对照")]
        kind = "focus" if focal else "context"
        caption = " · ".join(focal or cues)
        file = escape(frame["file"])
        annotation = ""
        if frame.get("observation"):
            annotation = f'<p class="note">观察 · {escape(frame["observation"])}</p>'
        cards.append(f"""
        <article class="{kind}">
          <a href="{file}" target="_blank" rel="noopener">
            <img src="{file}" loading="lazy" alt="{time:.3f} 秒检查帧">
          </a>
          <div><b>{time:.3f} s</b><small>#{frame['index']:03d}</small></div>
          <p>{escape(caption)}</p>{annotation}
        </article>""")
    audio = report.get("audio", {})
    audio_line = ""
    if "lufs" in audio:
        result = "达标" if audio["status"] == "pass" else "需调整"
        fade = f" · 已应用 {audio['fade_out_s']:g} 秒淡出" if "fade_out_s" in audio else ""
        audio_line = (f'<div class="stats">音轨实测 {audio["lufs"]:.2f} LUFS · 真峰值 '
                      f'{audio["true_peak_dbtp"]:.2f} dBTP · {result}{fade}</div>')
    if report.get("dance", {}).get("record"):
        record = report["dance"]["record"]
        if isinstance(record, dict):
            summary = " · ".join(str(record.get(k) or "自选") for k in
                                 ("wardrobe_id", "wall_id", "hook_id", "camera", "ending"))
            audio_line += f'<div class="stats">{escape(summary)}</div>'
    warnings = "".join(f"<li>{escape(msg)}</li>" for msg in report["notes"])
    notices = f'<ul>{warnings}</ul>' if warnings else ""
    return f"""<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Muse · {name} · 抽帧复核</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#f3f2ed;color:#182622;font:15px/1.55 system-ui,sans-serif}}
main{{max-width:1360px;padding:28px clamp(14px,4vw,52px);margin:auto}}
header{{border-top:4px solid #154e47;padding-top:14px}}
nav,article div{{display:flex;justify-content:space-between;align-items:center;gap:6px}}
nav{{color:#155950;font-weight:700;flex-wrap:wrap}}
h1{{font-size:clamp(20px,3.8vw,38px);line-height:1.28;overflow-wrap:anywhere;margin:16px 0 10px}}
.stats{{font-variant-numeric:tabular-nums;color:#3b514d}}
aside{{margin:16px 0;padding:14px 18px;background:#e2ede6;border-radius:8px}}
aside strong{{color:#135849}}ul{{margin:8px 0 0;color:#863915}}
section{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(180px,46%),1fr));gap:14px}}
article{{background:white;border-radius:9px;overflow:hidden;border:1px solid #dcded7}}
img{{width:100%;display:block;aspect-ratio:9/16;object-fit:contain;background:#1c2425}}
a:focus-visible img{{outline:4px solid #eaac51;outline-offset:-5px}}
article div{{padding:10px 11px 4px;font-variant-numeric:tabular-nums}}
small{{color:#61746e}}
p{{font-size:13px;line-height:1.5;margin:0 11px 13px}}
.focus b{{color:#00614e}}.context{{color:#58665f}}
.note{{border-left:3px solid #bd5e38;padding:6px 8px;color:#7e381a;background:#fff2df}}
footer{{margin-top:20px;color:#53645f;font-size:13px}}
@media(max-width:520px){{section{{gap:8px}}article div{{font-size:13px}}}}
@media print{{main{{padding:0}}section{{grid-template-columns:repeat(4,1fr)}}article{{break-inside:avoid}}}}
</style></head>
<body><main><header>
<nav><span>MUSE &nbsp;/&nbsp; 画面复核</span><span>{label} · {status}</span></nav>
<h1>{name}</h1>
<div class="stats">{video['width']} × {video['height']} &nbsp; / &nbsp;
{video['avg_fps']:g} fps（平均） &nbsp; / &nbsp; {video['duration_s']:.3f} s
&nbsp; / &nbsp; 共 {video['frame_count']} 帧，抽取 {report['exported']} 张</div>{audio_line}
</header>
<aside><strong>先看头脚，再看动作。</strong>
点击图片查看原尺寸。对照首帧检查发型、服装、配饰和背景，连续播放确认动作时机与出画区间。
下方文字为检查提示，时间为实际帧相对首帧的时间。{notices}</aside>
<section>{''.join(cards)}</section>
<footer>Muse v{escape(report['version'])} · 帧号从 0 开始。目标秒数和完整检查项见同目录的 manifest.json。</footer>
</main></body></html>"""
