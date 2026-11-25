FROM node:20-alpine

WORKDIR /app

# 仅复制依赖声明并安装生产依赖
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# 复制后端源码与运维脚本
COPY src ./src
COPY scripts ./scripts

# 创建上传目录并切换为非 root 用户运行
RUN mkdir -p /app/uploads/avatars /app/uploads/plans && chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "src/server.js"]
