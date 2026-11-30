# ── Stage 1: build ──────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency manifests first for layer caching
COPY package.json package-lock.json ./

RUN npm ci --ignore-scripts

# Copy all source (node_modules excluded by .dockerignore)
COPY . .

# Build with safe defaults: v0 tier (browser Web Speech API, no vendor keys needed)
# VITE_* vars are inlined at compile-time; app falls back gracefully when unset.
RUN VITE_VOICE_TIER=v0 VITE_API_BASE=/api npm run build

# ── Stage 2: serve ──────────────────────────────────────────────────────────
FROM nginx:stable-alpine AS runner

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config: serve SPA, listen on 3000
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
