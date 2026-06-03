FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/inspections ./services/inspections
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database && npm run build -w @fire/shared && npm run build -w inspection-service
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/inspections/dist ./services/inspections/dist
COPY --from=builder /app/services/inspections/package.json ./services/inspections/
COPY services/inspections/openapi.yaml ./services/inspections/openapi.yaml
WORKDIR /app/services/inspections
EXPOSE 3004
CMD ["node", "dist/index.js"]
