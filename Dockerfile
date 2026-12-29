# © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
# Image DomoCave : sans dépendance, tourne sous l'utilisateur « node » (non root). Données dans le volume /data.
#   docker build -t domocave .
#   docker run -d -p 3000:3000 -v domocave-data:/data domocave
FROM node:26-alpine

LABEL org.opencontainers.image.title="DomoCave" \
      org.opencontainers.image.description="Gestionnaire de cave à vin local (Node.js, sans dépendance)" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.source="https://github.com/abarthau/domocave"

# facultatif : sauvegarde des données sur un partage Samba (Configuration > Données)
# apk upgrade : applique les correctifs de sécurité Alpine parus depuis la publication de l'image de base (busybox, etc.)
# Suppression de npm, npx, corepack et yarn : DomoCave n'a aucune dépendance et ne lance que « node server.js ».
# Ces outils embarquent des dizaines de bibliothèques (tar, glob, semver…) qui n'ont aucune utilité ici et alourdissent l'analyse de sécurité.
RUN apk upgrade --no-cache && apk add --no-cache samba-client tzdata \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-v* /usr/local/bin/yarn /usr/local/bin/yarnpkg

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
