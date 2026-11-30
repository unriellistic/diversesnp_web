# syntax=docker/dockerfile:1

FROM ghcr.io/pnpm/pnpm:12

WORKDIR /app
COPY . .
RUN pnpm runtime set node lts -g
RUN pnpm approve-builds esbuild
RUN pnpm install

RUN pnpm build

ENV NODE_ENV=production 
ENV FASTIFY_ADDRESS=0.0.0.0

EXPOSE 3000
CMD ["node", "dist/server.js"]
