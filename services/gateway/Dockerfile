FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY services/gateway ./services/gateway
RUN npm install 2>/dev/null || npm install
RUN npm run build -w @fire/shared && npm run build -w api-gateway
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/services/gateway/dist ./services/gateway/dist
COPY --from=builder /app/services/gateway/package.json ./services/gateway/
COPY services/gateway/openapi.yaml ./services/gateway/openapi.yaml
WORKDIR /app/services/gateway
EXPOSE 3000
CMD ["node", "dist/index.js"]
