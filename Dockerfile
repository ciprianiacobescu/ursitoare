# syntax=docker/dockerfile:1
# The engine image: every URSITOARE_ROLE, from source; the build context is cut by .dockerignore.

FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/package.json
RUN pnpm install --frozen-lockfile
COPY web web
RUN pnpm --filter @ursitoare/web run build

FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/package.json
RUN pnpm install --frozen-lockfile --prod

FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./package.json
COPY --chown=node:node src ./src
COPY --from=build --chown=node:node /app/web/dist ./web/dist
COPY --chown=node:node deploy/owner-job.sh ./deploy/owner-job.sh
USER node
EXPOSE 8080
CMD ["node", "src/main.ts"]
" filePath="/home/runner/.cache/l4/worktrees/ursitoare-302fad6a21/openspec/add-hobbyist-compose/Dockerfile