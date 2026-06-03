FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared ./packages/shared
COPY database ./database
COPY services/auth ./services/auth
RUN npm install 2>/dev/null || npm install
RUN npm run generate -w database
RUN npm run build -w @fire/shared
RUN npm run build -w auth-service

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/database ./database
COPY --from=builder /app/services/auth/dist ./services/auth/dist
COPY --from=builder /app/services/auth/package.json ./services/auth/
COPY services/auth/openapi.yaml ./services/auth/openapi.yaml
ENV NODE_ENV=production
WORKDIR /app/services/auth
EXPOSE 3001
CMD ["node", "dist/index.js"]
