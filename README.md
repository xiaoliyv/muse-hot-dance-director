# Muse 热舞短片导演 · v2.8.6

> **开源版说明**：本仓库含全部规则、配置、服装库图（199 套）与人物参考图；BGM 等待自备合集上传，见 `assets/bgm/README.md`。

将项目文件夹完整解压。入口为 [SKILL.md](SKILL.md)，默认只交付一条带音乐的短片。看图、定妆和视频生成由宿主模型完成，本项目提供指令、编舞、音频处理和验收工具。无需在本项目配置模型密钥。

## 直接给 Muse 的一句话

> 请读取包内 SKILL.md，使用默认人物和我的音乐，从库里选一套合适的服装。先做水泥墙定妆图并核对构图，按实际节拍编舞，制作 10 秒竖屏短片。交付前检查音量、头脚和结尾。缺工具时说明完成到哪一步。

正式 BGM 库为空，可以直接发一首至少 10 秒的音乐。也可另发服装图、指定 WARD 编号，或发新人物图替换默认人物。服装参考图只用于提取衣物。

## 本地自动模式

需要 Node.js 18+、Python 3.9+、FFmpeg 5.1+ 和 ffprobe。下列命令在项目根目录运行，工作目录放在项目以外。请先复制并按实际情况填写配置。示例记录使用“女团卡点”曲风。

1. 运行 `node scripts/auto-director.js config/look.library.example.json "../音乐.mp3" ../job01`。查看 `plan.json` 中的人物、服装图路径和舞号。另有 [自备服装示例](config/look.example.json)。
2. 给图像工具提供 A、B 和 `still.txt`，获取定妆图 F。检查人脸、发型、服饰、鞋子、墙面及左右余量。按实际画高百分比执行 `python3 scripts/preflight.py --head 28 --shoes 90 --job ../job01`。28 和 90 仅为示例，必须换成实测值。
3. 构图通过后才生成 `motion.txt`。将 F、动作指令和 `music.wav` 交给视频工具。目标为 9:16、24 fps、10 秒、1 倍速。不要把动作草稿直接交给模型。
4. 运行 `python3 scripts/finish_clip.py "../渲染.mp4" ../job01 ../delivery01`。打开 `review/index.html` 查看音轨实测和关键帧，连续回放后确认是否采用 `dance.mp4`。

## 版本与工具

- 新版从原图提取人物与穿搭，自动使用目标水泥墙和动态首帧。显式设置 `mode` 为 `classic` 可沿用原背景和旧版流程。
- 定格模式从 9.2 秒开始收住，保留完整 0.8 秒。默认及节拍单验收合并固定时刻与动态拍点。音频目标为 −14 ±1 LUFS，真峰值≤−1 dBTP，最后 0.3 秒淡出。
- [自动执行与连载台账](references/auto.md) · [服装目录](references/wardrobe-library.md) · [58 套动作](references/picker.md) · [偏差代码](references/acceptance.md) · [更新记录](CHANGELOG.md)
- [手动编舞台](Muse-Dance-Studio-v1.4.html) 是经典模式，可离线使用。使用水泥墙方案时先准备合格的定妆图 F，再把 F 作为手动编舞台的参考图。离线页面只生成提示词和节拍单，不调用视频模型。

## 完整版的示例与手动工具

[单图与经典流程](references/legacy.md) · [脚本与选舞规则](references/auto.md)

**[打开抖音编舞台](Muse-Dance-Studio-v1.4.html)**　·　[58 套动作速查](references/dance-index.md)　·　[音乐对齐说明](references/music.md)　·　[技能入口](SKILL.md)

## 手动编排 · 抖音卡点舞 20 选

打开页面默认显示 D39–D58。选 **D39 九字甩胯**，点 **120 · 霓虹切拍** 练习。第 5 秒起按「后甩、收半、再顶、回看」分四个半拍，切换到 **D41 拉绳双弹** 即可在同一段音乐里比较另一种跳法。

1. 选择「强拍肩胯」「脚步切换」「甜辣手势」或「节日卡点」。按最近在榜或最高名次排序，查看话题在对应快照里的位置。
2. 点「复制话题词」或「去抖音找原声」，按实际版本选一段至少 10 秒的音乐，导入后试听。提示词中的 BPM 和时间会随校拍结果更新。
3. 保留首帧的人物与构图，复制提示词到视频生成工具。下载节拍单后可按自己的音乐核对成片。

~~~bash
python3 scripts/extract_frames.py "我的成片.mp4" review-douyin --plan examples/douyin/D39-plan.json
~~~

[20 套完整动作与节拍单](examples/douyin/README.md)　·　[纯文本提示词](examples/douyin/抖音卡点舞-20套提示词.txt)　·　[话题名次明细](references/douyin-charts.md)

选题取自 2026 年 12 月 19–22 日中国抖音综合挑战榜的公开存档，主拍和动作是本项目新编的单人版。话题名次与作品发布效果是两个不同指标。原声版本、剪辑点和速度以实际导入的音乐为准。

## 韩风胯舞专辑

点「韩风胯舞」查看 D31–D38。选择「全部」可回到完整的 58 套动作。每套韩风编舞都为成年舞者设计，包含半拍分解和建议配乐。曲名是选曲线索，艺术家仅用于标明歌曲，文件内不包含商业录音或原版编舞。

[查看八套完整提示词和 JSON 节拍单](examples/kpop/README.md)　·　[节拍说明](references/music.md)

| 编号 | 舞名 | 选曲参考 | 两拍四个动作 |
|---|---|---|---|
| D31 | 侧身双顶回眸 | KISS OF LIFE · Sticky | 轻后顶 → 收回 → 再后顶 → 回眸停 |
| D32 | 低音四下抖臀 | ATEEZ · BAD | 重弹 → 轻弹 → 重弹 → 轻弹 |
| D33 | 甜辣左右碰胯 | YENA · Catch Catch | 右碰 → 回中 → 左碰 → 歪头停 |
| D34 | 反拍甩胯急停 | JENNIE · like JENNIE | 右甩 → 停住 → 左切 → 收肘 |
| D35 | 夏日后坐三弹 | SISTAR · Touch My Body | 短弹 → 短弹 → 后坐 → 抬眼停 |
| D36 | 一圈半的猫步 | HWASA · So Cute | 右起 → 绕后 → 左顶 → 抬头 |
| D37 | 水波八字胯 | BTS · SWIM | 右前 → 右后 → 左前 → 左后 |
| D38 | 斜后双弹换肩 | RIIZE · Do your dance | 后弹 → 再弹 → 左肩击 → 回看 |

## 先试一支舞

解压后，用浏览器打开根目录的 `Muse-Dance-Studio-v1.4.html`。单独复制这个 HTML 也能离线使用。若文件预览不支持播放或脚本，先下载到本地并用浏览器打开。无需账号、服务器或 Python。

1. 先点「韩风胯舞」，再选 **D32 低音四下抖臀**，点击上方 **120 · 霓虹切拍**。第 5 秒开始，四个半拍依次为重、轻、重、轻。勾选节拍器可听到两次额外的半拍提示。另有 96 和 144 BPM 两段原创练习伴奏，均可在 [音频目录](examples/bgm/) 中找到。
2. 换自己的音乐时点 **导入 BGM**，选取至少 10 秒的本地音频。拖动截取起点，自动估计速度和主拍。听一次节拍器，再用点按、波形或 ±20 ms 校准。建议用节奏稳定的片段。
3. 按风格、脚步和难度选舞。24 套固定脚位、20 套原地换重、14 套小范围侧步。每套有独立的开场、主律动、预备、重拍、回应和收势。结尾可选定格或回到首帧。填写参考图里可见的特征后复制提示词，配文另外复制。
4. 在自己的视频工具中以参考图生成短片。保存 10 秒音频和节拍单。剪辑时将截取片段的开头对齐视频首帧。提示词中的音乐信息用于描述动作时机，成片仍需检查。
5. 有成片后按节拍单抽帧，或用下方的经典模式。主拍两侧各加一个 0.12 秒的检查点。抖音和韩风专辑还会抽取四个半拍的对应帧。音频在本地处理，只有主动打开外链时才访问相应网站。手动保存设置和结果，关闭页面即结束本次编辑。

```bash
python3 scripts/extract_frames.py "我的成片.mp4" review-bgm --plan "D04-plan.json"
```

可用 [示例节拍单](examples/D04-plan.json) 测试命令。示例设置为 126 BPM、片内主拍 4.86 秒，专门演示非整数拍点，与原灰帽样片的音乐无关。

韩风专辑可用下面的命令验收。若已导出自己的节拍单，请替换示例路径。

~~~bash
python3 scripts/extract_frames.py "我的成片.mp4" review-kpop --plan examples/kpop/D32-plan.json
~~~

## 单图多方案

> 参考这张图和我上传的 BGM，按节拍给我 3 套适合抖音的 10 秒编舞。第一套走甜酷女团，第二套试国风身韵，第三套用机械停顿。主拍不同，尽量原地，结尾接回首帧。

使用 [58 套动作数据](references/dances.json) 时，整套替换经典时间轴。未导入音乐时所用的速度为推荐值。遇到变速、无鼓点或倍速判断错误，请手动调整。转身、卡点和身份稳定性需看生成结果评估。

## 经典版与验收

[单图模式](references/legacy.md) · [完整提示词示例](examples/grey-cap-prompt.md) · [样片验收页](examples/demo-review/index.html) · [原样片](examples/demo-grey-cap-street.mp4)

![Muse 热舞短片导演](assets/x-cover.jpg)

### 使用经典样片

**只看效果**　解压整个 ZIP，在浏览器中打开 `examples/demo-review/index.html`。页面离线可用，图片依赖同目录的 JPG。原样片在第 8 秒出现双鞋出画，末帧也有裁切。橙色标注来自本次逐张观察。普通抽帧只会提供检查提示。

**生成提示词**　把解压后的 `muse-hot-dance-director` 文件夹放进所用工具的技能目录，确保入口为 `muse-hot-dance-director/SKILL.md`。已有旧版时先备份，再替换同名目录。保留 `config`、`templates`、`references` 和 `scripts` 等相对路径。不使用技能管理器时，也可按 [模板](templates/dance-prompt-template.md) 手动填写。写提示词不需要 FFmpeg。

上传一张全身参考图，再发出一条请求。

> 用 Muse 热舞短片导演，做 10 秒、126 BPM 的街头舞蹈提示词。根据首帧决定能不能走近，结尾触帽檐。给出验收点和可能的偏差。

得到概念、预检结论、完整提示词、验收清单和风险。将提示词和参考图交给你使用的视频生成工具。单图提示词模式只提供文稿。

## 本地复核自己的成片

在解压后的项目根目录打开终端。建议用 Python 3.9+ 和 FFmpeg 5.1+，确保 `ffmpeg` 与 `ffprobe` 在 PATH 中。只用 Python 标准库。Windows 可将命令里的 `python3` 换为 `py -3`。

### 1. 经典模式的移动上限

从画面上沿向下量。输入帽顶或发顶与双鞋最低点的百分数。看不清时省略相应参数。这个命令按你给的数值计算移动上限，不执行图像识别。

```bash
python3 scripts/preflight.py --classic --head 27 --shoes 95
```

此例返回 `hold`。建议固定脚位，用眼神或手势收尾。完整判定见 [构图与预检](references/framing-rules.md)。

### 2. 抽帧

第一次可以用随包样片跑通流程。

```bash
python3 scripts/extract_frames.py examples/demo-grey-cap-street.mp4 review
```

换成自己的文件和一个新目录即可复用。

```bash
python3 scripts/extract_frames.py "我的成片.mp4" review-02
```

打开输出目录下的 `index.html`。点击图片看原尺寸，按 [验收记录模板](templates/review-template.md) 记录偏差。`manifest.json` 保存实测规格、时间戳、帧号和每张图对应的检查点。脚本读取首个非封面视频流，以第一帧的显示时间为零点，按最接近的实帧采样。末帧按最后一个可解码帧导出。平均帧率无法证明全片为恒定帧率。

### 3. 自定义时间点

```bash
python3 scripts/extract_frames.py "我的成片.mp4" review-03 0 2 4.8 5 5.2 6.6 7.6 8 8.6 9.2
```

- 沿用 `视频 [输出目录] [秒数 ...]`。默认目录为 `check_frames`。为避免混入旧图，目录须为空或尚未创建。
- 默认按 [配置](config/director.json) 取必查点、各动作段起点及前后 1 秒，另查 5.2、8.0、8.6 秒。始终保留真实首末帧和片内可用的开头、结尾半秒点。
- 传入自定义秒数时替换默认动作点，也保留前后 1 秒和首尾检查。使用 `0 ≤ 秒数 < 视频时长`。例如 10 秒视频不用传 10。短片会跳过越界的默认点。非标准时长请按实际编排传入各检查点。
- 文件名如 `frame_000192.jpg`，编号从 0 开始。多次命中相同帧只生成一张，所有检查理由均保留在清单里。
- 时长、比例、平均帧率与默认规格不符会在页面提示。脚本为短片设计，需要扫描整条视频。人物一致性、角度、配饰、手势和出画情况仍需看图与连续回放。

## 经典材料与验证

| 部分 | 本版做法 |
|---|---|
| [预检](references/framing-rules.md) | 先查参考图能否满足全身构图。按头部、鞋底和遮挡情况限制移动，不补写不可见细节。 |
| [提示词](templates/dance-prompt-template.md) | 11 段经典时间轴覆盖 0–10 秒。转体、停顿、回眸分别安排，收尾遵守预检结论。 |
| [抽帧](scripts/extract_frames.py) | 用时间戳和源帧编号选图，修复相邻时间覆盖、漏末帧和默认漏查走近段的问题。 |
| [验收](examples/demo-review/index.html) | 经典版原样片实测 720×1280、24 fps、视频时长 10.000 秒、240 帧。历史版本导出 26 张，新版按检查点合并后动态计数，包含第 192 帧和第 239 帧。 |

运行测试，含实际视频集成测试。未安装 FFmpeg 时跳过视频测试，未安装 Node.js 时跳过节拍算法测试。若修改了编舞数据、脚本或 HTML 模板，先执行 `python3 scripts/build_studio.py` 重建离线页面。

```bash
python3 -m unittest discover -s tests -v
```

### 重建 Muse 分发包

运行 `python3 scripts/build_muse.py` 可在项目上一级目录生成含全部运行素材的安装 ZIP、完整项目 ZIP 及独立文字版。它还会用动作库和服装风格表刷新速选表。新增加的分发文件需加入 config/distribution.json，服装图按目录清单自动包含。用户工作文件与生成物请保存在项目目录外，避免编入分发包。自动匹配、截歌与音轨封装的测试另需 Node.js 18+ 及 FFmpeg、ffprobe。

## 来源与历史记录

此 ZIP 基于 [原项目 e95fa72](https://github.com/jiajinchen211320-alt/muse-hot-dance-director/tree/e95fa728bc9c765c6b083dc683b52015b3ed75ba) 制作。保留了原版示例、[成片记录](examples/clip-log.md)、[失败案例](references/failure-log.md)、[主页截图](assets/douyin-profile.jpg)、[作品截图](assets/douyin-works.jpg) 和原作者旧版介绍长文。历史传播数据与本版工具测试分开记录。编排和验收以当前 `SKILL.md` 及配套模板为准。

[MIT License](LICENSE) · Copyright (c) 2026 Liam
