# Privacy Filter service, beside the Worker as a Cloudflare Container.
# The weights are baked in at build time (a cold start never downloads them).
FROM node:24-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
RUN node scripts/download-model.ts /app/models \
  && rm -rf /app/models/.cache

ENV MODEL_PATH=/app/models
ENV PORT=8080
EXPOSE 8080
CMD ["node", "src/server.ts"]
