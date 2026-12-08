# ============================================
# 智康云前端（TS / React + Vue 岛）- 多阶段构建
# ============================================

# 阶段1: 构建（Vite 6 要求 Node >= 18，与 CI 的 Node 20 保持一致）
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --registry=https://registry.npmmirror.com
COPY . .
# build 脚本内含 tsc --noEmit，类型不过直接让镜像构建失败
RUN npm run build

# 阶段2: Nginx 运行
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist .

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
