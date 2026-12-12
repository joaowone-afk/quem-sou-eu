# Imagem única: compila o frontend e serve site + WebSocket pelo mesmo servidor Node.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
ARG VITE_SERVER_URL=""
ARG VITE_PUBLIC_URL=""
ENV VITE_SERVER_URL=$VITE_SERVER_URL VITE_PUBLIC_URL=$VITE_PUBLIC_URL
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --workspace server && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/server/data server/data
COPY --from=build /app/client/dist client/dist
EXPOSE 3001
HEALTHCHECK CMD wget -qO- http://localhost:${PORT:-3001}/health || exit 1
CMD ["node", "server/dist/index.js"]
