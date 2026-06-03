FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/extinguishers ./services/extinguishers
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database && npm run build -w @fire/shared && npm run build -w extinguisher-service
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/extinguishers/dist ./services/extinguishers/dist
COPY --from=builder /app/services/extinguishers/package.json ./services/extinguishers/
COPY services/extinguishers/openapi.yaml ./services/extinguishers/openapi.yaml
WORKDIR /app/services/extinguishers
EXPOSE 3003
CMD ["node", "dist/index.js"]
