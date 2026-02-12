# Build Stage
FROM node:18-alpine AS builder

WORKDIR /app

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install
RUN npx prisma generate

COPY . .
RUN npm run build

# Production Stage
FROM node:18-alpine

WORKDIR /app

# Install OpenSSL for Runtime
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm install --only=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Environment variables should be passed at runtime
ENV PORT=3000
EXPOSE 3000

# Run migrations (if needed on startup) and start
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
