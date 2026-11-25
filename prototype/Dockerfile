FROM nginx:1.27-alpine

# 清理默认页面，拷贝前端静态构建产物与 Nginx 反代配置
RUN rm -rf /usr/share/nginx/html/*
COPY prototype/index.html /usr/share/nginx/html/index.html
COPY prototype/pages /usr/share/nginx/html/pages
COPY prototype/assets /usr/share/nginx/html/assets
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
