FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /app/web
ENV NEXT_TELEMETRY_DISABLED=1
COPY web/package*.json ./
RUN npm ci
COPY src/assets/images/LogicMaple-*.png ../src/assets/images/
COPY web/ ./
RUN npm run build && npm prune --omit=dev && chown -R node:node .next
ENV NODE_ENV=production
USER node
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0"]
