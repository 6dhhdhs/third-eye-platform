# 信师通 InfoTeach

面向在校大学生的**高中《信息技术》教师资格证全流程智能备考平台**。

> 江南大学 2026 秋 · 智能学习平台课程项目 · 第三组
>
> **当前版本 v3.0.0（2026-12-02）**
> 需要下载或部署？请看 **[下载与使用说明.md](下载与使用说明.md)**（含给 AI 助手的一键指令）

---

## 平台做什么

把高中信息技术教资的备考压缩成一条打开就能上手的闭环：

```
设定目标考期
   ↓
① 考点微课  →  科一/科二/科三高频精讲 + 高中面试示范课
② 全科刷题  →  科一/科二/科三专项刷题 + 自动错题本
③ AI 评教案  →  提交高中教案，输出核心素养六维批改与修改建议
④ 模拟试讲  →  抽高中真题 + 10 分钟倒计时 + 试讲五维诊断
```

覆盖笔试三科（综合素质、教育知识与能力、高中信息技术学科知识）与面试试讲全流程。

## 角色

| 角色 | 能做什么 |
| --- | --- |
| 师范生 / 考生 | 微课学习、刷题与错题本、教案评价、模拟试讲、个人备考档案 |
| 指导教师 | 查看学生提交、给出复核意见 |
| 管理员 | 题库导入、内容与用户管理、平台运维 |

## 技术栈

- 前端：原生 HTML / CSS / JavaScript + Tailwind，Apple Liquid Glass 视觉体系，支持日间/暗夜双模
- 后端：Node.js 20 + Express 5 + MySQL 8 + JWT
- 数据库：`infoteach`，16 张表，增量迁移脚本管理版本
- 部署：Docker Compose，附带 Nginx 生产配置与 Windows 一键启停脚本
- AI：兼容 OpenAI Chat Completions 协议；未配置或调用失败时自动降级到本地规则引擎

## 小组成员

| 学号 | 姓名 | 分工 |
| --- | --- | --- |
| 1150424123 | 章乐 | 项目经理（主题 / 架构 / UI） |
| 1150424101 | 姚思雨 | — |
| 1150424108 | 孙慧敏 | — |
| 1101230202 | 刘瑞霖 | — |

## 目录结构

```
.
├── prototype/            # 前端页面（15 页）
├── backend/              # 后端 API
│   ├── src/routes        # 路由
│   ├── src/services      # 业务逻辑
│   ├── src/rules         # 本地规则引擎（AI 未配置时的兜底）
│   └── scripts           # 迁移、种子数据、题库导入
├── db/
│   ├── init.sql          # 建库建表
│   ├── migrations/       # 增量迁移
│   └── 数据库设计说明.md
├── deploy/               # Nginx 配置与一键启停脚本
├── docs/                 # PRD、实验材料、界面截图
├── 一键启动_信师通平台.bat
└── 一键停止_信师通平台.bat
```

## 快速启动

完整步骤见 [下载与使用说明.md](下载与使用说明.md)。Windows 用户可直接双击 `一键启动_信师通平台.bat`。

手动三步：

```bash
# 1. 数据库
cp .env.example .env      # MYSQL_ROOT_PASSWORD 与 MYSQL_DATABASE=infoteach
docker compose up -d

# 2. 后端
cd backend && cp .env.example .env   # DB_NAME=infoteach，设置 JWT_SECRET
npm install && npm run migrate && npm run seed && npm start

# 3. 前端（另开终端）
cd prototype && npm install && npm run serve
```

浏览器打开 http://127.0.0.1:4173/pages/login.html

## 版本沿革

| 版本 | 日期 | 说明 |
| --- | --- | --- |
| v3.0.0 | 2026-12-02 | 产品主题切换为「信师通」高中信息技术教资备考，新增刷题与错题本、模拟试讲 |
| v2.0.0 | 2026-12-01 | 「第三只眼」全栈版：后端 API、迁移机制、教师端与管理端 |
| v1.0 | 2026-11-03 | 「第三只眼」首版：静态前端原型 + 建库脚本 |

> 仓库 `third-eye-platform` 保留了从 v1 到 v3 的完整提交历史，早期版本可在 Tags 与 Releases 中查看。

## 协作约定

- 主干 `main`，各自开分支开发，提 Pull Request 合并
- 提交信息用中文，一句话说清"改了什么"
- `node_modules/`、`*.zip`、`.env`、`mysql-data/` 不进仓库
