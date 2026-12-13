# Installation de DomoCave

Dans tous les cas, ouvrez ensuite l'adresse indiquée, puis **Configuration > Profil et sécurité** pour définir un mot de passe (recommandé dès que l'appli est joignable depuis votre réseau).

## 1. Windows (installateur)

1. Téléchargez `DomoCave-Setup-x.y.z.exe` dans les Releases GitHub.
2. Lancez-le. Options : icône sur le Bureau, démarrage automatique avec Windows, et (droits administrateur) autorisation du pare-feu pour le réseau local.
3. DomoCave s'ouvre dans votre navigateur sur http://localhost:3000.
4. Vos données sont dans `%APPDATA%\DomoCave` (`data.json`, sauvegardes, journaux). La désinstallation ne les supprime pas.
5. Menu Démarrer : « DomoCave », « Arrêter DomoCave », « Dossier des données ».

Pour que des téléphones ou des invités ouvrent la carte des vins, ils doivent être sur le même réseau ; ouvrez `http://<adresse IP du PC>:3000`. Pour changer de port : variable d'environnement utilisateur `DOMOCAVE_PORT`.

Windows peut afficher « Windows a protégé votre ordinateur » au premier lancement de l'installateur : le programme n'est pas signé. Choisissez « Informations complémentaires » puis « Exécuter quand même ».

### Version portable
Décompressez le ZIP où vous voulez (clé USB, dossier), lancez `DomoCave.vbs`. Les données sont dans le sous-dossier `data`.

## 2. Docker / Docker Compose

```
docker compose up -d
```
Si l image n est pas encore publiée, construisez-la : `docker compose up -d --build`.
Ouvrez http://adresse-de-la-machine:3000. Les données sont dans le volume `domocave-data`.

Image multi-architecture (amd64, arm64 : PC, serveur, Raspberry Pi) : `ghcr.io/abarthau/domocave:latest`.

## 3. Portainer

Stacks > Add stack > Web editor : collez `docker/portainer-stack.yml`, puis Deploy the stack. Variables facultatives : `CAVE_PASSWORD`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`.

Sur Synology, pour garder les données dans un dossier visible : `/volume1/docker/domocave/data:/data`, avec des droits d'écriture pour l'utilisateur 1000 (l'image n'est pas exécutée en root).

## 4. Variante « dossier monté »

`docker/docker-compose.mounted.yml` utilise l'image officielle Node et monte le dossier de l'application. Les mises à jour se font par simple copie des fichiers (`server.js`, `package.json`, `public/`) dans le dossier monté, puis redémarrage du conteneur si `server.js` a changé.

## 5. Node.js seul

```
node server.js
```
Variables : `PORT` (3000), `HOST` (0.0.0.0), `DATA_DIR` (dossier des données), `CAVE_PASSWORD`.

Par défaut, les données sont dans le sous-dossier `data/` (créé au premier lancement). Une ancienne installation dont `data.json` est à côté de `server.js` continue de fonctionner sans changement ; pour passer au dossier `data/`, déplacez-y `data.json` et les autres fichiers de données (`auth.json`, `settings.json`, `sauvegardes/`…).

## HTTPS et caméra

Les navigateurs n'autorisent la caméra qu'en HTTPS (ou sur localhost). Sur téléphone, utilisez « Analyser une photo » ou placez DomoCave derrière un proxy HTTPS (voir `docs/LISEZMOI.txt`).

## Mettre à jour

- Windows : relancez le nouvel installateur par-dessus l'ancien (les données sont conservées).
- Docker : `docker compose pull && docker compose up -d`.
