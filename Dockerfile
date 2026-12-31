FROM node:22.16.0-alpine AS builder
WORKDIR /build
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY Start.cjs ./
COPY config/ config/
COPY core/ core/
COPY services/ services/
COPY failover/ failover/
COPY database/ database/
RUN npm run build

FROM node:22.16.0-alpine
ARG VERSION=dev
LABEL org.opencontainers.image.version="${VERSION}"

# 실행에는 node 만 필요하다. npm, yarn 은 취약점 검사 대상만 늘리므로 지운다
RUN apk upgrade --no-cache \
 && apk add --no-cache tzdata \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
      /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg \
 && addgroup -S -g 10001 drwas \
 && adduser -S -u 10001 -G drwas drwas

WORKDIR /app
COPY --from=builder --chown=10001:10001 /build/dist/ ./dist/

USER 10001:10001
EXPOSE 8000
ENV NODE_ENV=production \
    NODE_OPTIONS=--enable-source-maps \
    TZ=Asia/Seoul

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8000/health/ready || exit 1

CMD ["node", "dist/Start.cjs"]
