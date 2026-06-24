# ── Stage 1: Install dependencies & generate Prisma client ──────────────────
FROM node:20-alpine AS deps

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./
COPY database/prisma/schema.prisma ./database/prisma/schema.prisma

# Install all dependencies (including prisma CLI for generate)
RUN npm ci --omit=dev

# Generate Prisma client
RUN npx prisma generate --schema=database/prisma/schema.prisma

# ── Stage 2: Production image ────────────────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nodeuser

# Copy node_modules and generated Prisma client from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY --chown=nodeuser:nodejs . .

# Switch to non-root user
USER nodeuser

# Expose port (AWS will override via PORT env var)
EXPOSE 4000

ENV NODE_ENV=production
ENV PORT=4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "require('http').get('http://localhost:' + (process.env.PORT||4000) + '/health', r => r.statusCode === 200 ? process.exit(0) : process.exit(1)).on('error', () => process.exit(1))"

# Start server with dumb-init for proper signal forwarding
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server.js"]
