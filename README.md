# DomoCave

Gestionnaire de cave à vin **local** : bouteilles, casiers, scan de code-barres (webcam ou téléphone), carte des vins pour vos invités, accords mets-vins, liste de course, widget Jeedom / Home Assistant. Aucun compte en ligne, aucune statistique : tout reste chez vous.

*A local wine-cellar manager: bottles, racks, barcode scanning, a guest wine list, food pairings, a Jeedom / Home Assistant widget. No online account, no tracking. Interface in French and English.*

## Installer

| Vous avez… | Faites… |
|---|---|
| Un PC Windows | Téléchargez `DomoCave-Setup-x.y.z.exe` dans les [Releases](../../releases), ou la version portable (ZIP). |
| Docker, Portainer, un NAS | `docker compose up -d`, ou collez `docker/portainer-stack.yml` dans Portainer. |
| Node.js (≥ 18) | `node server.js`, puis http://localhost:3000 |

Le détail pas à pas est dans [docs/INSTALL.md](docs/INSTALL.md). Le guide complet de l'application est dans [docs/LISEZMOI.txt](docs/LISEZMOI.txt) et dans l'Aide intégrée.

## Fonctions

Tableau de bord, vue casiers, fiches détaillées, benne à verre, carte invité (QR code), carte papier A4, accords mets-vins, détection d'anomalies et de doublons, sauvegardes (dont partage Samba chiffré), climat de la cave via Jeedom, interface française et anglaise.

## Organisation du dépôt

```
server.js        serveur (Node.js, sans dépendance)
public/          interface web (HTML, CSS, JavaScript) ; public/lang/ : traductions
tests/           tests automatiques (npm test)
docs/            guide d'installation et manuel
docker/          pile Portainer, variante NAS
installer/       installateur Windows (Inno Setup) et version portable
scripts/         outils locaux (non publiés)
.github/         intégration continue et publication des versions
```

## Vie privée

DomoCave tourne chez vous. Il ne contacte l'extérieur que pour les fonctions que vous déclenchez (recherche de code-barres, recherche par IA avec votre propre clé…). Voir la rubrique « Vie privée et RGPD » de l'Aide.

## Contribuer, signaler un problème

Voir [CONTRIBUTING.md](CONTRIBUTING.md) et [SECURITY.md](SECURITY.md).

## Soutenir le projet

DomoCave est gratuit, développé à mes heures perdues. Un don est le bienvenu, jamais obligatoire : https://paypal.me/ThankYouCaVino

## Licence

[GNU AGPL-3.0](LICENSE) · © 2026 Aymeric Barthaux-Pavlin. Voir aussi [NOTICE.txt](NOTICE.txt).
