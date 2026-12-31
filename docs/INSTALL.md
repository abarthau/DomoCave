**English** · [Français](INSTALL.fr.md)

# Installing DomoCave

In every case, open the address shown, then **Configuration > Profile and security** to set a password (recommended as soon as the app is reachable from your network).

## 1. Windows (installer)

1. Download `DomoCave-Setup-x.y.z.exe` from the GitHub Releases.
2. Run it. Options: desktop icon, start automatically with Windows, and (with administrator rights) a firewall rule for the local network.
3. DomoCave opens in your browser at http://localhost:3000.
4. Your data is in `%APPDATA%\DomoCave` (`data.json`, backups, logs). Uninstalling does not delete it.
5. Start menu: "DomoCave", "Stop DomoCave", "Data folder".

For phones or guests to open the wine list, they must be on the same network: open `http://<IP address of the PC>:3000`. To change the port, set the user environment variable `DOMOCAVE_PORT`.

Windows may show "Windows protected your PC" the first time you run the installer: the program is not signed. Choose "More info", then "Run anyway".

### Portable version
Unzip the ZIP wherever you like (USB stick, folder) and run `DomoCave.vbs`. Data is stored in the `data` subfolder.

## 2. Docker / Docker Compose

```
docker compose up -d
```
If the image is not yet published, build it: `docker compose up -d --build`.
Open http://machine-address:3000. Data is stored in the `domocave-data` volume.

Multi-architecture image (amd64, arm64: PC, server, Raspberry Pi): `ghcr.io/abarthau/domocave:latest`.

## 3. Portainer

No folder to create and no file to copy: Portainer downloads the image by itself and creates the data storage.

1. In Portainer: **Stacks > Add stack**. Give it a name, for example `domocave`.
2. Choose **Web editor** and paste the content of [`docker/portainer-stack.yml`](../docker/portainer-stack.yml).
3. Optional: in **Environment variables**, add `CAVE_PASSWORD` (initial password), `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` or `MISTRAL_API_KEY`. You can also set the password later in the app.
4. Click **Deploy the stack**, then open `http://server-address:3000`.

**The `data` folder is not required.** By default your data lives in a named *Docker volume* called `domocave-data` (visible in Portainer, **Volumes** menu). It survives updates and restarts. Remember to back it up (Configuration > Data, or a backup of the volume).

**If you prefer a visible folder** (Synology, Unraid...): replace the line `domocave-data:/data` with `/volume1/docker/domocave/data:/data`, create that folder and give user 1000 write access to it (the image does not run as root). To reuse an existing cellar, copy `data.json` and the other data files into it before starting.

**Port already in use?** Change the left-hand number: `"3010:3000"`.

**Updating**: open the stack, click **Update the stack** with **Re-pull image** enabled.

**"unauthorized" error when pulling**: the image is not public yet. It must be made public on GitHub (profile > Packages > `domocave` > Package settings > Public).

## 4. "Mounted folder" variant

`docker/docker-compose.mounted.yml` uses the official Node image and mounts the application folder. Updates are done by simply copying the files (`server.js`, `package.json`, `public/`) into the mounted folder, then restarting the container if `server.js` changed.

## 5. Node.js alone

```
node server.js
```
Variables: `PORT` (3000), `HOST` (0.0.0.0), `DATA_DIR` (data folder), `CAVE_PASSWORD`.

By default data is stored in the `data/` subfolder (created on first launch). An older installation whose `data.json` sits next to `server.js` keeps working unchanged; to move to the `data/` folder, move `data.json` and the other data files (`auth.json`, `settings.json`, `sauvegardes/`…) into it.

## HTTPS and camera

Browsers only allow the camera over HTTPS (or on localhost). On a phone, use "Analyse a photo" or put DomoCave behind an HTTPS proxy (see `docs/LISEZMOI.txt`, in French, or the wiki page "HTTPS and camera").

## Verifying the download

Each GitHub release contains a `SHA256SUMS.txt` file (checksum of every file). To check yours: on Windows, `Get-FileHash .\DomoCave-Setup-X.Y.Z.exe -Algorithm SHA256` (PowerShell); on Linux or macOS, `sha256sum -c SHA256SUMS.txt`. If the hash differs, do not run the file and download it again.

## Updating

- Windows: run the new installer over the old one (data is kept).
- Docker: `docker compose pull && docker compose up -d`.
- In the app: **Configuration > Version and files > Check for updates**.
