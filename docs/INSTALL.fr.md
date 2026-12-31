[English](INSTALL.md) · **Français**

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

Aucun dossier à créer ni fichier à copier : Portainer télécharge l'image tout seul et crée le stockage des données.

1. Dans Portainer : **Stacks > Add stack**. Donnez un nom, par exemple `domocave`.
2. Choisissez **Web editor** et collez le contenu de [`docker/portainer-stack.yml`](../docker/portainer-stack.yml).
3. Facultatif : dans **Environment variables**, ajoutez `CAVE_PASSWORD` (mot de passe initial), `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` ou `MISTRAL_API_KEY`. Vous pouvez aussi définir le mot de passe plus tard dans l'appli.
4. Cliquez sur **Deploy the stack**, puis ouvrez `http://adresse-du-serveur:3000`.

**Le dossier `data` n'est pas obligatoire.** Par défaut, vos données sont dans un *volume Docker* nommé `domocave-data` (visible dans Portainer, menu **Volumes**). Elles survivent aux mises à jour et aux redémarrages. Pensez à les sauvegarder (Configuration > Données, ou sauvegarde du volume).

**Si vous préférez un dossier visible** (Synology, Unraid...) : remplacez la ligne `domocave-data:/data` par `/volume1/docker/domocave/data:/data`, créez ce dossier et donnez-lui les droits d'écriture à l'utilisateur 1000 (l'image n'est pas exécutée en root). Pour reprendre une cave existante, copiez-y `data.json` et les autres fichiers de données avant de démarrer.

**Port déjà pris ?** Changez le nombre de gauche : `"3010:3000"`.

**Mettre à jour** : ouvrez la pile, cliquez sur **Update the stack** avec l'option **Re-pull image** activée.

**Erreur « unauthorized » au téléchargement** : l'image n'est pas encore publique. Elle doit l'être sur GitHub (profil > Packages > `domocave` > Package settings > Public).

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

## Vérifier le téléchargement

Chaque version GitHub contient un fichier `SHA256SUMS.txt` (somme de contrôle de chaque fichier). Pour vérifier le vôtre : sous Windows, `Get-FileHash .\DomoCave-Setup-X.Y.Z.exe -Algorithm SHA256` (PowerShell) ; sous Linux ou macOS, `sha256sum -c SHA256SUMS.txt`. Si l'empreinte diffère, ne lancez pas le fichier et retéléchargez-le.

## Mettre à jour

- Windows : relancez le nouvel installateur par-dessus l'ancien (les données sont conservées).
- Docker : `docker compose pull && docker compose up -d`.
