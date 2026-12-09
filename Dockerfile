# SafeMap: built frontend + Node API server in one image.
# Build:  docker build -t safemap .
# Run:    docker run -p 8787:8787 -v safemap-data:/data -e DATA_ENCRYPTION_KEY=... safemap

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:24-slim
ENV NODE_ENV=production \
    PORT=8787 \
    DATA_DIR=/data \
    DIST_DIR=/app/dist
WORKDIR /app
# The server has no runtime dependencies beyond Node itself
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/config').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
