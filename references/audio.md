# 音频规范 v2.7.4

- 响度统一 **-14 LUFS**，真峰值 ≤-1dB，不爆音；出片测响度，偏差 >±1 LUFS 报 AUDIO_OFF。
- 开头不淡入，0.00 强拍直接落点；结尾淡出 0.3 秒，定格自然收尾。
- BGM 截 10 秒能量集中段，强拍 0.00、中心强拍 4–6 秒与动作对齐。
- BGM 入库时测响度标注，制作时自动调到统一标准。

处理命令：
```
ffmpeg -i in.mp4 -i bgm.mp3 -filter_complex "[1:a]loudnorm=I=-14:TP=-1:LRA=11,afade=t=out:st=9.7:d=0.3[a]" -map 0:v -map "[a]" -c:v copy -shortest out.mp4
```
