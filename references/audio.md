# 成片音频复核 · v3.3.1

目标为综合响度 −14 LUFS，允许偏差 ±1 LU。真峰值不高于 −1 dBTP，开头不淡入，结尾淡出 0.3 秒。测量对象为编码后的成片音轨。

自动任务先截出 10 秒 48 kHz 双声道 WAV。封装脚本按配置应用响度归一、重采样、长度校正和尾部淡出，用 AAC 192 kb/s 编码。编码后如真峰值超限，最多再尝试两次增加峰值余量，每次从同一份原始 WAV 开始，不重复截歌或叠加淡出。音轨数、轨道起点、时长和视频帧数也要复核。

验收页和 manifest.json 会给出 LUFS、dBTP 和判定。响度异常、峰值超标、静音或没有音轨时报告 AUDIO_OFF，测量失败标明待复核。只抽帧时保留原音轨。成片的清晰度、歌词、开场强拍和音乐是否自然收尾仍需试听。

单独复测时可以运行以下命令，读取 input_i 与 input_tp。

~~~bash
ffmpeg -hide_banner -nostats -i dance.mp4 -vn -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null -
~~~
