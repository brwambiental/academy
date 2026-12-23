# BRW Academy: official LearnHouse 2.0.1 with the web app rebuilt with Lucide icons
# and three menu languages. API and collab come from the official image; only the email texts and the open signup change.
FROM oven/bun:1.4.5-alpine AS builder
RUN apk add --no-cache libc6-compat git
WORKDIR /src
# Release 2.0.1, pinned by commit
RUN git init -q && git remote add origin https://github.com/learnhouse/learnhouse.git \
    && git fetch -q --depth 1 origin ef160e5329fe97a3efb76845fba8edbff8b1b2b4 && git checkout -q FETCH_HEAD
WORKDIR /src/apps/web
RUN bun install --frozen-lockfile
COPY brw ./vendor
RUN bun vendor/generate-lucide-bridge.mjs && bun vendor/apply.mjs \
    && rm -rf node_modules/@phosphor-icons && bun install
ARG BUILD_ID=brw
ENV BUILD_ID=$BUILD_ID NEXT_TELEMETRY_DISABLED=1 LEARNHOUSE_PUBLIC=true
RUN rm -rf .env* ee && bun run build

# Invite only: no account without an invitation to the organization
RUN cd /src/apps/api/src/routers \
    && sed -i 's|^    return await create_user_without_org(.*$|    raise HTTPException(status_code=403, detail="You need an invite to join this organization")|' users.py \
    && test "$(grep -c '^    raise HTTPException(status_code=403, detail="You need an invite' users.py)" = 1

FROM ghcr.io/learnhouse/app:2.0.1
RUN rm -rf /app/web
COPY --from=builder /src/apps/web/.next/standalone /app/web
COPY --from=builder /src/apps/web/.next/static /app/web/.next/static
COPY --from=builder /src/apps/web/public /app/web/public
COPY --from=builder /src/apps/web/server-wrapper.js /app/web/server-wrapper.js
COPY --from=builder /src/apps/api/src/services/email/translations.py /app/api/src/services/email/translations.py
COPY --from=builder /src/apps/api/src/routers/users.py /app/api/src/routers/users.py
