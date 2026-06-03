FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/users ./services/users
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database && npm run build -w @fire/shared && npm run build -w user-service
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/users/dist ./services/users/dist
COPY --from=builder /app/services/users/package.json ./services/users/
COPY services/users/openapi.yaml ./services/users/openapi.yaml
WORKDIR /app/services/users
EXPOSE 3002
CMD ["node", "dist/index.js"]
