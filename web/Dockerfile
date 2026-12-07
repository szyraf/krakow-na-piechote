# Build context is the repository root: the web app imports types from api/src/contract.ts,
# which re-exports the `*.contract.ts` file of every API module, so the whole source folder is copied.
FROM node:22-alpine
WORKDIR /repo/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
COPY api/src /repo/api/src
# The path the app is served under and its public address: see web/next.config.ts.
# ENV, not only a build argument: the server reads the same config again when it starts.
ARG BASE_PATH=""
ARG PUBLIC_URL=""
ENV BASE_PATH=$BASE_PATH PUBLIC_URL=$PUBLIC_URL
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
