# 第三只眼 · 交给 ChatGPT 生图的提示词

> 用法：打开 ChatGPT，先上传 `ChatGPT参考卡.png`（品牌简报图），再复制下面的提示词。
> 提醒：生图模型出的是**概念图**，不是矢量稿；中文和字母一定会写歪，所以提示词里明确禁止出现文字。最终 logo 还需要按矢量重绘。

---

## 一、直接出 4 个新方向（推荐先跑这个）

```text
Create 4 original logo marks for an education platform named "Third Eye" (第三只眼), a classroom observation and lesson-critique training platform for pre-service teachers. Its job: watch classroom video, mark evidence on a timeline, write a critique, get an observation report.

Show all 4 marks in one clean 2×2 grid on a plain warm-white background (#F5F6F4), each mark centered with generous margin:
1. Viewfinder: four corner brackets framing one off-center dot.
2. Numeral three: a "3" built from two arcs, with a small dot in the upper bowl.
3. Overlapping views: two offset rounded-square frames with a dot at the intersection.
4. One additional original direction that belongs to the same family.

Style: flat vector logo, geometric, minimal, uniform stroke weight, rounded caps, exactly two colors — deep ink blue #1F3D4F and terracotta #B26B3F. No gradients, no shadows, no 3D, no texture, no text, no letters, no Chinese characters, no literal eye, no eyelashes, no pupil, no mascot, no stock-icon look. Each mark must still read at 16×16 px. No mockups, no business cards, no extra decoration.
```

**中文对照（给模型看也行，但英文效果更稳）**：

```text
为「第三只眼」设计 4 个 logo 概念，这是一个面向师范生的课堂观察与评课训练平台：看课堂录像、在时间轴上标注证据、写评课稿、生成观察报告。
在一张 2×2 网格里展示 4 个方案，暖白底，每个标志居中、留足边距：
1. 取景框：四个取景角 + 一个偏心圆点；
2. 数字三：两段弧构成的“3”，上弧里一个小圆点；
3. 视角交叠：两个错位的圆角方框，交叠处一个圆点；
4. 一个同族的原创方向。
风格：扁平矢量、几何、极简、统一描边、圆头端点；只用两种颜色——墨蓝 #1F3D4F、赭石 #B26B3F。不要渐变、阴影、3D、纹理、文字、字母、汉字、写实的眼睛、睫毛、瞳孔、吉祥物、素材站图标感。每个标志在 16×16 像素下仍要可辨认。
```

---

## 二、让它点评我们的 A/B/C（适合先听意见）

先上传 `ChatGPT参考卡.png`，再发：

```text
I'm attaching a one-page logo brief with three candidate directions:
A. Viewfinder — four corner brackets + one accent dot.
B. Numeral three — a "3" made of two arcs with a dot.
C. Overlapping views — two offset frames with a dot at the intersection.

Act as a senior brand designer. Critique them: which best expresses "classroom observation and evidence-based critique"? Which survives at 16 px? Which feels most distinctive rather than like a stock icon? Then propose 3 improved variants that keep the strongest idea but fix its weaknesses. Show them as flat vector marks on a plain background, same two-color system (#1F3D4F / #B26B3F). No text, no literal eye.
```

---

## 三、选定一个方向后精修

把“A/B/C”替换成你要的方向：

```text
Refine direction [A/B/C] into a final logo mark. Keep [核心想法]. Fix [具体问题，例如：线条太细 / 小尺寸糊 / 太像素材图标]. Output one large mark centered on white, plus the same mark at 64 px, 32 px and 16 px in a row. Flat vector, two colors #1F3D4F and #B26B3F, uniform stroke, rounded caps, no gradients, no text, no eye.
```

**精修时可以追加的约束**：

```text
Simplify to at most 5 strokes and 1 dot. Increase the gap between strokes so it stays legible at 16 px. Keep the accent dot smaller than the frame strokes.
```

---

## 四、让它输出可交给设计师的矢量规格

生图模型不能直接导出干净的 SVG，但可以把它画的东西描述成施工图：

```text
Now describe the final mark as precise SVG construction instructions: canvas size, shape coordinates, stroke widths, corner radii, colors, spacing, and the 16 px simplification. Do not generate an image — give me a spec a vector designer can redraw exactly.
```

---

## 五、负面清单（结果跑偏时追加）

```text
Negative: literal eye, eyelashes, iris, pupil, cartoon, mascot, 3D, gradient, glow, bevel, drop shadow, photo, mockup, business card, stationery, lettering, Chinese characters, "3E" text, clip-art, stock icon, thin hairlines, too many details, decorative circles, badge or shield shape.
```

---

## 六、使用提醒

1. **别让它写字**。中文、英文、数字在生图里都会变形；logo 里的“第三只眼”由我们在矢量里排版。
2. **要 2×2 网格**，一次看 4 个方向，比单张更省额度。
3. **结果只当概念**。挑中最喜欢的一个，截图发我，我按它的结构重绘成 SVG，再替换导航栏、favicon 和登录页。
4. 如果它一直画出“眼睛”，把提示词里的 `no literal eye` 改成 `absolutely no eye shape, no almond outline, no iris`，并追加 `abstract geometric mark only`。
5. ChatGPT 的图片模型对“矢量、扁平、两色”的理解比“设计一个 logo”更准，所以提示词里尽量用这些具体词。

---

## 七、一句话版本（懒得贴长文时）

```text
4 flat vector logo marks for "Third Eye", a classroom observation platform for pre-service teachers. 2×2 grid, warm white background, two colors only (#1F3D4F ink blue, #B26B3F terracotta). Concepts: viewfinder + dot; numeral 3 made of two arcs + dot; two offset frames + dot at intersection; one original variant. Geometric, uniform stroke, rounded caps, readable at 16 px, no text, no letters, no literal eye, no gradients, no 3D.
```
