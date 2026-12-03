# Turno de Noche: sitio estático. Imágenes con versión fija, build en una etapa aparte y nginx
# sin root para servir solo los archivos del build.

# Etapa 1: build con la misma versión LTS de Node que el CI.
FROM node:26.14.0-alpine3.24 AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Sin scripts de instalación de terceros: el build no los necesita.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

# Etapa 2: nginx sin privilegios (usuario 101) en el puerto 8080.
FROM nginxinc/nginx-unprivileged:1.30.6-alpine3.24
COPY --chown=101:101 deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
