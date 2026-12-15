# syntax=docker/dockerfile:1
# ── 1-bosqich: tekshiruv va build ─────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# "true" — tasdiqlanmagan (tekshiruvdagi) reaksiyalar ham ko'rinadi; ustoz tasdiqlagach "false" qiling
ARG VITE_SHOW_UNREVIEWED=true
ENV VITE_SHOW_UNREVIEWED=${VITE_SHOW_UNREVIEWED}
# Kimyoviy ma'lumotlar va unit testlar o'tmasa — image yig'ilmaydi
RUN npm run validate:data && npm test && npm run build

# ── 2-bosqich: faqat statik fayllar + nginx (Node yo'q, root emas) ──
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
