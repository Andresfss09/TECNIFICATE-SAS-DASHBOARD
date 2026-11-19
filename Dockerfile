# Imagen de la aplicación completa: la API sirve también la interfaz web compilada.
# Se construye en dos etapas: la primera compila TypeScript y la interfaz; la segunda
# solo lleva lo necesario para ejecutar (sin herramientas de desarrollo).

FROM node:22-alpine AS construccion
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/engine/package.json packages/engine/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY packages/engine packages/engine
COPY apps/api apps/api
COPY apps/web apps/web
RUN npm run build -w @tecnificate/engine && npm run build -w @tecnificate/api && npm run build -w @tecnificate/web

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/engine/package.json packages/engine/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=construccion /app/packages/engine/dist packages/engine/dist
COPY --from=construccion /app/apps/api/dist apps/api/dist
COPY --from=construccion /app/apps/web/dist apps/web/dist
COPY apps/api/migraciones apps/api/migraciones
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/v1/salud > /dev/null || exit 1
CMD ["node", "apps/api/dist/servidor.js"]
