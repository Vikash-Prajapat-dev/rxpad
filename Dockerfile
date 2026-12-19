# Node 24 ships npm 11, which the lock file was written with.
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV npm_config_fetch_retries=5 npm_config_fetch_timeout=1800000
# Prisma needs OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && apt-get clean

FROM base AS build
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM base
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./
# The seed runs inside this container and imports src/lib.
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src ./src
RUN chown -R node:node /app/.next
USER node
EXPOSE 3005
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p 3005"]
