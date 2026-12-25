# syntax=docker/dockerfile:1

FROM oven/bun:1.2.23 AS web-builder
WORKDIR /app

COPY package.json bun.lock tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
RUN bun install --frozen-lockfile

COPY apps ./apps
RUN bun run --cwd apps/web build

FROM oven/bun:1.2.23 AS runtime
WORKDIR /app/apps/server

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    python3 \
    python3-pip \
    python-is-python3 \
  && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --break-system-packages "Pillow==11.3.0"

COPY apps/server/package.json ./package.json
RUN bun install --production

COPY apps/server/src ./src
COPY tools /app/tools
COPY --from=web-builder /app/apps/web/dist /app/apps/web/dist

RUN mkdir -p /app/apps/server/logs /app/apps/server/.runtime /app/apps/server/.tmp

ENV LANRARAGI_BASE_URL=http://localhost:3001 \
  CBZ2XTC_PATH=/app/tools/cbz2xtc/cbz2xtc.py \
  PNG2XTC_PATH=/app/tools/epub2xtc/png2xtc.py

EXPOSE 3000
CMD ["bun", "run", "src/index.ts"]
