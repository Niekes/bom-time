FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
# The Build ID names its commit (docs/adr/0008): .git is in the context, git only in this stage
RUN apk add --no-cache git
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Joins a video's picture and sound into one file for Downloads (ADR 0009)
RUN apk add --no-cache ffmpeg
# The image's unprivileged user; it owns the files so Next.js can write .next/cache
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
