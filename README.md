# 第三只眼 · Third Eye

面向师范生的**课堂观察与评课分析平台**。不分析课堂，而分析"看课堂的人"——输入课堂录像 + 师范生的观察打点，输出**观察能力画像**。

> 江南大学 2026 秋 · 智能学习平台课程项目 · 第三组
>
> **当前版本 v2.0.0（2026-12-01）** · 全栈可运行版
> 需要下载或部署？请看 **[下载与使用说明.md](下载与使用说明.md)**（含给 AI 助手的一键指令）

## 小组成员

| 学号 | 姓名 | 分工 |
| --- | --- | --- |
| 1150424123 | 章乐 | 项目经理（主题 / 架构 / UI） |
| 1150424101 | 姚思雨 | — |
| 1150424108 | 孙慧敏 | — |
| 1101230202 | 刘瑞霖 | — |

## 理论模型

以教师教育中的 **Professional Vision（专业视域）** 为理论依据，拆成三个可计算维度：

- **Noticing** 注意 —— 看到了什么
- **Reasoning** 推理 —— 怎么解释
- **Articulating** 表述 —— 怎么表达

技术亮点：多观察者一致性分析（Cohen's Kappa），依赖 xAPI + LRS 的多人行为数据。

## 目录结构

```
.
├── prototype/            # 当前前端原型（Tailwind 静态站点）
├── web/
│   ├── 任务二前端/        # 任务二原生 HTML/CSS/JS 实现
│   └── 产品演示页/
├── backend/              # 后端 API（Express 5 + MySQL + JWT）
├── db/
│   ├── init.sql          # 建库建表脚本（14 张表）
│   └── 数据库设计说明.md
├── docs/
│   ├── PRD-需求规范V1.md      # 课程 PRD 需求规范
│   ├── PRD-第三只眼V1.2.md    # 当前版本 PRD
│   ├── 实验材料/              # 实验三、实验四提交文档
│   ├── 截图/                  # 提交用界面截图
│   └── 配色.png
├── tools/                # 导出、转文档等小脚本
├── _archive/             # 旧版本、压缩包、原始素材（不入库）
└── docker-compose.yml    # 本地 MySQL 环境
```

## 本地运行

### 快速启动（新成员按顺序执行）

```bash
# 1. 数据库
cp .env.example .env                 # 填入 MYSQL_ROOT_PASSWORD
docker compose up -d                 # 首次会自动执行 db/init.sql

# 2. 后端
cd backend
cp .env.example .env                 # DB_PASSWORD 与根目录 .env 一致；设置 JWT_SECRET
npm install
npm run migrate                      # 自动执行 db/migrations 并记录版本
npm run seed                         # 演示账号 linsiqi@example.com / demo1234
npm start                            # http://127.0.0.1:3000

# 3. 前端（另开一个终端）
cd prototype
npm install
npm run serve                        # http://127.0.0.1:4173/pages/login.html
```

如果 `mysql-data/` 数据卷已经存在，`init.sql` 不会重复执行，进入 `backend` 执行一次 `npm run migrate` 即可补齐所有迁移（脚本会用 `schema_migrations` 表记录已执行版本，可重复运行）。

AI 评估是可选的：在 `backend/.env` 里填 `AI_API_BASE / AI_API_KEY / AI_MODEL` 即启用 OpenAI 兼容模型；留空或调用失败会自动降级到本地规则引擎，不影响页面。

当前版本包含：新版登录/首页/课程/观察/工作台/个人中心、独立编辑资料页、顶栏「继续观看」、说课实训、推荐、Kappa 一致性、自动迁移、Docker/Nginx 部署方案、演示课堂视频（`prototype/assets/video/demo-classroom-720p.mp4`，无需外网）。

### 1. 前端原型

```bash
cd prototype
npm install          # 首次
npm run serve        # 打开 http://localhost:4173
```

改了样式源文件后：`npm run build:css`

> 登录注册与全部业务页（课程学习、打卡、首页、课堂观察、教案评价、个人中心）都已接真实后端：需先按下一节启动 MySQL 与 `backend` API，再用 `http://localhost:4173` 打开页面。只起静态服务而不起后端时，页面会提示「无法连接后端 API」。

### 2. 数据库

需要 Docker Desktop 已启动。

```bash
cp .env.example .env    # 首次：复制后填入自己的密码
docker compose up -d
```

| 项 | 值 |
| --- | --- |
| 地址 | `127.0.0.1:3306` |
| 库名 | `third_eye` |
| 用户 | `root`（密码见 `.env`，课程要求与 `db/init.sql` 保持一致） |

首次启动时，`db/init.sql` 会被挂载到 `docker-entrypoint-initdb.d` 自动执行，建好 14 张表。
数据卷已存在时不会重复执行，需要重建时：

```bash
docker exec -i third-eye-mysql mysql -uroot -p"$MYSQL_ROOT_PASSWORD" < db/init.sql
```

验证：

```bash
docker exec -it third-eye-mysql mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "USE third_eye; SHOW TABLES;"
```

数据库结构详见 [db/数据库设计说明.md](db/数据库设计说明.md)。

> `.env` 已在 `.gitignore` 中，密码不会进仓库。

数据落在 `./mysql-data/`，该目录不进仓库。

### 3. 后端 API

已实现登录注册、课程与学习进度、打卡、首页聚合、课堂观察（标注 / 评课 / 三维报告）、教案评价（草稿 / 分析 / 六维报告 / 反思）与个人中心。接口清单、错误码与前端接入示例见 [backend/README.md](backend/README.md)。

```bash
cd backend
cp .env.example .env     # 首次：确认 DB_PASSWORD 与根目录 .env 一致，并设置 JWT_SECRET
npm install              # 首次
npm run seed             # 创建演示账号 linsiqi@example.com / demo1234
npm run dev              # http://127.0.0.1:3000
```

验证：

```bash
curl http://127.0.0.1:3000/api/health
curl http://127.0.0.1:3000/api/health/db
```

测试：`npm test`（24 项，不依赖数据库）、`npm run smoke`（需 MySQL 与 API 已启动）。

## 协作约定

- 主干 `main`，各自开分支开发，提 Pull Request 合并
- 提交信息用中文，一句话说清"改了什么"
- `node_modules/`、`*.zip`、`mysql-data/` 不进仓库
