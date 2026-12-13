# © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
# Image DomoCave : sans dépendance, tourne sous l'utilisateur « node » (non root). Données dans le volume /data.
#   docker build -t domocave .
#   docker run -d -p 3000:3000 -v domocave-data:/data domocave
FROM node:22-alpine

LABEL org.opencontainers.image.title="DomoCave" \
      org.opencontainers.image.description="Gestionnaire de cave à vin local (Node.js, sans dépendance)" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.source="https://github.com/OWNER/domocave"

# facultatif : sauvegarde des données sur un partage Samba (Configuration > Données)
RUN apk add --no-cache samba-client tzdata

WORKDIR /app
COPY package.json server.js ./
COPY public ./public

ENV HOST=0.0.0.0 PORT=3000 DATA_DIR=/data TZ=Europe/Paris NODE_ENV=production
RUN mkdir -p /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "server.js"]
