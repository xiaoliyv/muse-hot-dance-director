# 📚 Muse 热舞短片导演 v3.1.0 文档索引

欢迎使用 Muse 热舞短片导演 v3.1.0！这是一次专门针对**抖音擦边女团舞**的重大更新。

---

## 🚀 快速开始

### 我是新用户
1. 👉 [README_v3.1.0_UPDATE.md](README_v3.1.0_UPDATE.md) - 快速开始指南
2. 👉 [SKILL.md](SKILL.md) - 完整使用说明
3. 👉 [UPDATE_SUMMARY_v3.1.0.md](UPDATE_SUMMARY_v3.1.0.md) - 更新内容总结

### 我想了解更新详情
1. 👉 [CHANGELOG_v3.1.0.md](CHANGELOG_v3.1.0.md) - 详细更新日志
2. 👉 [VERIFICATION_REPORT_v3.1.0.md](VERIFICATION_REPORT_v3.1.0.md) - 更新验证报告
3. 👉 [UPDATE_SUMMARY_v3.1.0.md](UPDATE_SUMMARY_v3.1.0.md) - 更新总结

---

## 📖 核心文档

### 使用说明
- **[SKILL.md](SKILL.md)** - 完整的技能使用说明（v3.1.0）
  - 制作流程
  - 抖音擦边女团舞专用章节
  - BPM 自适应规则
  - 舞种推荐（D59-D66）
  - 服装推荐（WARD-200~207）
  - 避雷提醒
  - 发布建议

### 更新文档
- **[README_v3.1.0_UPDATE.md](README_v3.1.0_UPDATE.md)** - 快速开始指南
  - 3 步快速开始
  - BPM 匹配建议
  - 核心亮点
  - 预期效果

- **[UPDATE_SUMMARY_v3.1.0.md](UPDATE_SUMMARY_v3.1.0.md)** - 更新总结
  - 更新内容概览
  - 技术更新详情
  - 使用指南
  - 注意事项

- **[CHANGELOG_v3.1.0.md](CHANGELOG_v3.1.0.md)** - 详细更新日志
  - 完整的更新历史
  - 技术实现细节
  - 配置文件变更
  - 代码更新说明

- **[VERIFICATION_REPORT_v3.1.0.md](VERIFICATION_REPORT_v3.1.0.md)** - 更新验证报告
  - 更新清单
  - 数量统计
  - 功能验证
  - 合规性验证

---

## ⚙️ 配置文件

### 核心配置
- **[config/matching.json](config/matching.json)** - 配套规则配置（v3.1.0）
  - BGM 风格匹配
  - 服装推荐矩阵
  - 女团擦边专用配置

- **[config/choreography.json](config/choreography.json)** - 编舞规则配置（v3.1.0）
  - 钩子和中段线
  - 女团擦边编舞规则
  - BPM 自适应规则
  - 避雷提醒

- **[config/wardrobe-library.json](config/wardrobe-library.json)** - 服装库（v3.1.0，212 套）
  - 199 套经典服装
  - 8 套女团擦边专用服装（WARD-200~207）

- **[config/camera.json](config/camera.json)** - 运镜配置（v3.1.0）
  - CAM-A 固定
  - CAM-B 微推
  - CAM-C 跟随
  - CAM-D 仰拍

- **[config/director.json](config/director.json)** - 导演配置（v3.1.0）
  - 构图规则
  - 帧率和分辨率
  - 验收标准

- **[config/audio.json](config/audio.json)** - 音频配置（v3.1.0）
  - LUFS 标准
  - 真峰值限制
  - 音频处理规则

- **[config/prompt-templates.json](config/prompt-templates.json)** - 提示词模板（v3.1.0）
  - 视频生成提示词
  - 定妆图提示词
  - 负面提示词

---

## 💃 数据文件

### 舞蹈库
- **[references/dances.json](references/dances.json)** - 舞蹈库（v3.1.0，66 套）
  - 58 套经典舞蹈
  - 8 套女团擦边专用舞蹈（D59-D66）
  - 每套舞蹈包含：动作描述、节拍、文案、备用方案

### 指南文档
- **[references/picker.md](references/picker.md)** - 选舞指南
  - 如何根据 BGM 选择舞蹈
  - 舞蹈风格分类
  - BPM 匹配建议

- **[references/wardrobe-library.md](references/wardrobe-library.md)** - 服装库指南
  - 服装分类说明
  - 服装搭配建议
  - 女团擦边服装推荐

- **[references/auto.md](references/auto.md)** - 自动执行说明
  - 脚本使用方法
  - 工作流程
  - 故障排除

- **[references/matching.md](references/matching.md)** - 配套规则说明
  - BGM 与服装匹配
  - 编舞与运镜配套
  - 水泥墙选择规则

- **[references/framing-rules.md](references/framing-rules.md)** - 构图规则
  - 头脚位置要求
  - 构图预检标准
  - 常见问题解决

- **[references/audio.md](references/audio.md)** - 音频处理
  - LUFS 标准说明
  - 音频质量控制
  - 常见问题解决

- **[references/acceptance.md](references/acceptance.md)** - 验收标准
  - 偏差代码说明
  - 验收流程
  - 常见问题解决

---

## 💻 代码文件

### 核心脚本
- **[scripts/direction.js](scripts/direction.js)** - 编舞指导脚本（v3.1.0）
  - 已更新：添加女团擦边模式识别
  - BPM 自适应算法
  - 眼神引导和臀部弹跳强化

- **[scripts/auto-director.js](scripts/auto-director.js)** - 自动导演脚本
  - 音乐处理
  - 节拍检测
  - 任务生成

- **[scripts/beat-engine.js](scripts/beat-engine.js)** - 节拍引擎
  - 节拍检测算法
  - BPM 计算
  - 节拍位置定位

- **[scripts/preflight.py](scripts/preflight.py)** - 构图预检
  - 头脚位置检查
  - 构图合格判断
  - 自动调整建议

- **[scripts/audio_qc.py](scripts/audio_qc.py)** - 音频质量控制
  - LUFS 测量
  - 真峰值检测
  - 音频标准化

- **[scripts/extract_frames.py](scripts/extract_frames.py)** - 视频抽帧
  - 关键帧提取
  - 验收页面生成
  - 清单文件生成

- **[scripts/studio.js](scripts/studio.js)** - 离线 HTML 编舞工具
  - 可视化编舞界面
  - 实时预览
  - 导出功能

- **[scripts/build_muse.py](scripts/build_muse.py)** - 项目构建脚本
  - 文件打包
  - 版本管理
  - 部署准备

---

## 🎯 v3.1.0 核心更新

### 新增功能
1. **抖音擦边女团舞专用模块**
   - 自动 BPM 识别
   - 智能舞种匹配
   - 服装自动搭配

2. **8 套专用服装**（WARD-200~207）
   - 黑色镂空、酒红丝绒、白色蕾丝等
   - 专为擦边女团舞设计

3. **8 套专用舞蹈**（D59-D66）
   - 弹臀三下、腰线切拍、臀浪滑步等
   - 详细动作描述和节拍

4. **BPM 自适应算法**
   - 96-108 BPM：慢扭撩人
   - 110-128 BPM：标准卡点
   - 128-132 BPM：快节奏弹跳

5. **眼神引导强化**
   - 斜眼看镜头
   - 眼神追随动作
   - 挑眉微笑

6. **臀部弹跳优化**
   - 像弹簧一样有弹性
   - 频率与 BPM 匹配
   - 每个动作末尾加小弹跳

7. **腰线强调**
   - 手扶腰突出曲线
   - 扭腰15度
   - 衣服贴身设计

### 更新统计
- **版本号**：2.8.6 → 3.1.0
- **服装总数**：199 套 → 212 套
- **舞蹈总数**：58 套 → 66 套
- **配置文件**：8 个全部升级

---

## 📞 获取帮助

### 文档查阅
- 使用说明：`SKILL.md`
- 快速开始：`README_v3.1.0_UPDATE.md`
- 更新详情：`CHANGELOG_v3.1.0.md`

### 配置调整
- 服装选择：`config/wardrobe-library.json`
- 舞蹈选择：`references/dances.json`
- 编舞规则：`config/choreography.json`
- 配套规则：`config/matching.json`

### 代码调试
- 编舞逻辑：`scripts/direction.js`
- 节拍检测：`scripts/beat-engine.js`
- 音频处理：`scripts/audio_qc.py`

---

## 🎉 开始创作

现在您已经了解了所有文档，准备好开始创作抖音擦边女团舞视频了吗？

1. 阅读 `README_v3.1.0_UPDATE.md` 快速开始
2. 上传您的 BGM
3. 选择自动模式或手动模式
4. 生成视频
5. 发布到抖音

**祝您创作愉快！** 🎬✨

---

**版本**: 3.1.0  
**更新日期**: 2026-12-23  
**文档版本**: 1.0
