# syntax=docker/dockerfile:1
FROM node:24.14.0-alpine AS deps
WORKDIR /app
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

FROM node:24.14.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
