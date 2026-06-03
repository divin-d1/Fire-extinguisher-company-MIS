FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/reports ./services/reports
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database && npm run build -w @fire/shared && npm run build -w report-service
FROM node:20-alpine
WORKDIR /app
RUN mkdir -p /app/exports
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/reports/dist ./services/reports/dist
COPY --from=builder /app/services/reports/package.json ./services/reports/
COPY services/reports/openapi.yaml ./services/reports/openapi.yaml
WORKDIR /app/services/reports
EXPOSE 3005
CMD ["node", "dist/index.js"]
