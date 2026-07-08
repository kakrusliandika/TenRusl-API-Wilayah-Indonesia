# ============================================
# TenRusl API - Dockerfile
# ============================================
# Multi-stage build untuk optimasi ukuran image
# ============================================

# Stage 1: Build
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Install tsx for TypeScript execution
RUN npm install --global tsx

# Type-check (build script is tsc --noEmit)
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS production

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3000

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# Copy built files from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/adapters ./adapters
COPY --from=builder /app/src ./src

# Copy public data
COPY public ./public

# Create non-root user
RUN addgroup -g 1001 -S tenrusl && \
    adduser -S tenrusl -u 1001

# Change ownership
RUN chown -R tenrusl:tenrusl /app

# Install curl for health check (must be before USER switch for root access)
RUN apk add --no-cache curl

# Switch to non-root user
USER tenrusl

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/v1/health || exit 1

# Start server using tsx (since we're running .ts files)
CMD ["tsx", "adapters/docker/server.ts"]
