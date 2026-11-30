# syntax=docker/dockerfile:1
# The e2e runner: pytest, Chromium and the Node steps of scripts/stack-e2e.sh. Its context is cut by runner.Dockerfile.dockerignore.
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS node

FROM mcr.microsoft.com/playwright/python:v1.63.0-noble@sha256:72bd171a9ffc2b4b59532aaa6210e21014d07093120dc25528870c0b840da1f0 AS runner
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/corepack/dist/corepack.js /usr/local/bin/corepack \
 && corepack enable \
 && pip install --no-cache-dir --break-system-packages uv==0.13.5
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile \
 && uv sync --project e2e --frozen
