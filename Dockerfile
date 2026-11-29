# syntax=docker/dockerfile:1

# ---- Build stage -----------------------------------------------------------
FROM ghcr.io/pnpm/pnpm:12

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm runtime set node lts -g
RUN pnpm fetch

COPY . .
RUN pnpm install --offline --frozen-lockfile

# vite build (client -> dist/client) && tsc (server -> dist/server.js)
RUN pnpm build

ENV NODE_ENV=production \
    # fastify.listen() in src/server.ts omits a host, which defaults to
    # 127.0.0.1; this env var makes it bind all interfaces inside the container.
    FASTIFY_ADDRESS=0.0.0.0

EXPOSE 3000
CMD ["node", "dist/server.js"]
