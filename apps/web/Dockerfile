# syntax=docker/dockerfile:1
FROM node:24.14.0-alpine AS base
# Prisma 6 detects OpenSSL when generating the musl engine, then loads it at runtime.
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=campusnet-pnpm,target=/pnpm/store \
    corepack enable && pnpm install --frozen-lockfile --prefer-offline --store-dir=/pnpm/store

FROM deps AS migrator
COPY prisma ./prisma
ENV AUTH_DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build AUTH_MIGRATION_URL=postgresql://build:build@127.0.0.1:5432/build
RUN pnpm exec prisma generate
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

FROM migrator AS build
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM base AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Keep application files root-owned; only the Next.js cache needs to be writable.
RUN mkdir -p /app/.next/cache && chown node:node /app/.next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
