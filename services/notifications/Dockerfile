FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/notifications ./services/notifications
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database && npm run build -w @fire/shared && npm run build -w notification-service
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/notifications/dist ./services/notifications/dist
COPY --from=builder /app/services/notifications/package.json ./services/notifications/
WORKDIR /app/services/notifications
EXPOSE 3006
CMD ["node", "dist/index.js"]
