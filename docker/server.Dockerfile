FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
RUN npm install --workspace=shared --workspace=server

COPY shared ./shared
COPY server ./server
RUN npm run build --workspace=shared && npm run build --workspace=server

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache docker-cli

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/server/package.json ./server/
COPY --from=builder /app/server/dist ./server/dist

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["node", "server/dist/index.js"]
