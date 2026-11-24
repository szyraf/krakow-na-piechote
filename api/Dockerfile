FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
# Only the sources: the root .dockerignore does not apply to this build context,
# so "COPY . ." would drag in the host's node_modules, dist and data.
COPY tsconfig.json nest-cli.json ./
COPY src ./src
RUN npm run build
ENV NODE_ENV=production
# The data file lives outside the image, so orders survive a rebuild.
VOLUME /data
EXPOSE 4000
CMD ["node", "dist/main.js"]
