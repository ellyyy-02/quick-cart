# Stage 1: Build React + Vite + Tailwind frontend
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Express API + built React static assets
FROM node:22-alpine
WORKDIR /app/server
ENV NODE_ENV=production
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY server/sql ./sql
COPY --from=client-build /app/client/dist /app/client/dist

EXPOSE 4000
CMD ["node", "src/index.js"]
