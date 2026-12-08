# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY scripts/generate-third-party-notices.mjs ./scripts/generate-third-party-notices.mjs
RUN node scripts/generate-third-party-notices.mjs

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=8000
WORKDIR /app
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json LICENSE ./
COPY --from=dependencies --chown=node:node /app/THIRD_PARTY_NOTICES.txt ./THIRD_PARTY_NOTICES.txt
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node docker/start.mjs ./docker/start.mjs
USER node
EXPOSE 8000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=15s --timeout=4s --start-period=30s --retries=4 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/health/ready',{signal:AbortSignal.timeout(3000)}).then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node","docker/start.mjs"]
