# 第三只眼 · Mixkit 课堂片段素材清单 V1

> 用途：课程作业（非商用）演示。实测下载时间 2026-11-19。
> 交付物：1 条拼接好的演示片 + 6 条原始片段 + 1 张封面。
> 授权口径：Mixkit 的 Restricted 条目为「720p 免费下载，仅限个人使用」，课程作业属于个人非商用，可用；如后续商用，需改走 Envato Elements 授权或换成 Free 条目。

---

## 一、成品文件

| 文件 | 位置 | 规格 | 说明 |
|---|---|---|---|
| 演示片 | `prototype/assets/video/demo-classroom-720p.mp4` | 1280×720 / 30fps / H.264 / 73 秒 / 17 MB / 无音轨 | 6 段拼接，0.8 秒叠化，片头片尾淡入淡出 |
| 封面 | `prototype/assets/video/demo-poster.jpg` | 1280×720 | 可直接做 `<video poster>` |
| 原始片段 | `prototype/assets/video/source/*.mp4` | 720p/1080p | 已加入 `.gitignore`，仅本地保留 |

**片内标识**：片头标注「观察工作台 · 模拟课堂演示素材 · Mixkit 免费片段拼接 · 非真实课例」，右下角全程水印「演示素材 · 非真实课例」，符合 PRD「演示素材不得冒充真实课例」的要求。

---

## 二、原始片段明细

| 编号 | 文件 | 内容 | 时长 | 分辨率 | 授权 | 建议用途 |
|---|---|---|---|---|---|---|
| M01 | `48165.mp4` | 大学课堂全景，教授在前 | 8.08s | 1280×720 | Restricted（个人使用） | 课堂导入 / 全景空镜 |
| M02 | `5940.mp4` | 教师面向班级讲授 | 18.52s | 1280×720 | Restricted（个人使用） | 讲授环节、教师语言标注 |
| M03 | `35954.mp4` | 学生举手 | 21.49s | 1280×720 | Restricted（个人使用） | **提问 / 互动** 事件标注 |
| M04 | `48166.mp4` | 大学生小组合作 | 11.12s | 1280×720 | Restricted（个人使用） | **小组活动** 事件标注 |
| M05 | `4619.mp4` | 学生在黑板演算公式 | 12.56s | 1920×1080 | **Free License（可商用、免署名）** | 板书 / 演示 / 封面 |
| M06 | `36046.mp4` | 教师个别指导学生 | 19.19s | 1280×720 | Restricted（个人使用） | 个别指导、差异化教学 |

### 演示片时间轴（可直接用于 F-05 标注演示）

| 时间 | 内容 | 对应教学事件 |
|---|---|---|
| 00:00–00:03 | 片头标题卡 | — |
| 00:02–00:10 | 课堂全景 | 课堂导入 |
| 00:10–00:23 | 教师讲授 | 讲授 |
| 00:23–00:37 | 学生举手 | **提问 / 互动** |
| 00:37–00:48 | 小组合作 | **小组活动** |
| 00:47–00:59 | 黑板演算 | 板书 |
| 00:59–01:13 | 个别指导 | 个别指导 |

> 段落之间为 0.8 秒叠化，时间轴有约 1 秒重叠，标注时以画面实际内容为准。

---

## 三、来源与授权原文

| 编号 | Mixkit 条目页 |
|---|---|
| M01 | https://mixkit.co/free-stock-video/university-students-in-a-classroom-with-a-professor-48165/ |
| M02 | https://mixkit.co/free-stock-video/teacher-speaking-to-her-class-5940/ |
| M03 | https://mixkit.co/free-stock-video/classroom-with-children-raising-their-hands-35954/ |
| M04 | https://mixkit.co/free-stock-video/group-of-college-students-working-together-in-a-classroom-48166/ |
| M05 | https://mixkit.co/free-stock-video/scientist-student-solving-formulas-on-a-blackboard-4619/ |
| M06 | https://mixkit.co/free-stock-video/children-and-her-teacher-learning-didactically-36046/ |

**授权判定依据**（条目页原文）：

- Restricted 条目：「Free Download - 720p Version for Personal Use only … under the Mixkit Restricted License」
- M05 条目：`data-license="videoFree"`，属 Mixkit Stock Video Free License
- 许可总页：https://mixkit.co/license/

**使用结论**：本作业为非商用课程项目，M01–M06 均可用于演示；报告中建议注明「素材来源：Mixkit，个人使用授权」。若以后对外商用，Restricted 条目需替换。

---

## 四、已知限制

1. **全部片段无音轨**：可以跑通播放、进度、时间戳标注，但**不能**用于 F-07 说课视频的语音/转写评价；说课实训仍需真人录制。
2. **内容是通用课堂空镜**，不是真实中文课例：适合演示交互链路，不能当作教学法分析材料。
3. **时长 73 秒**，低于 PRD 里「15–40 分钟真实课例」的正式要求；正式环境仍需合作学校授权的完整课例。
4. 4619 原始文件为 1080p/37 MB，演示片中已压到 720p。

---

## 五、接入状态（已完成）

- [x] 观察工作台：`observe-workbench.html` 已用 `<video id="stageVideo">` 替换静态封面，时间戳取 `video.currentTime`，标注仍写入服务器；
- [x] 课程学习页：`course-learn.html` 已用 `<video id="courseVideo" loop>` 替换静态封面，播放器时钟/进度条跟随真实视频，学习进度仍按 10 秒一拍上报；
- [x] 样式：`src/styles/input.css` 增加 `.stage video` 规则并重新构建 `app.css`；
- [x] 已用 Playwright 实测两页：视频可播放、时钟与进度条联动、无控制台报错；
- [ ] 说课实训页保留「上传本地视频」逻辑，演示时现场上传一段手机自录视频。

截图存档：`docs/截图/接入演示视频-观察工作台.png`、`docs/截图/接入演示视频-课程学习.png`。
