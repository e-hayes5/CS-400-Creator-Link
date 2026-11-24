# Production container: runs the KreaterLink collab scheduler.
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

# Install only runtime dependencies (no Jest).
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src
COPY public ./public

# Run as the unprivileged "node" user that ships with the image.
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
