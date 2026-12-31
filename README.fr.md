<p align="center"><img src="docs/screenshots/banner.png" alt="DomoCave" width="720"></p>

<p align="center">
  <b>Votre cave à vin, chez vous. Privée, auto-hébergée, sans cloud.</b><br>
  <a href="README.md">English</a> · <b>Français</b> · <a href="docs/INSTALL.fr.md">Installation</a> · <a href="docs/LISEZMOI.txt">Manuel</a> · <a href="CHANGELOG.fr.md">Changelog</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licence AGPL-3.0" src="https://img.shields.io/badge/licence-AGPL--3.0-8b1e3f"></a>
  <a href="https://github.com/abarthau/domocave/releases"><img alt="Version" src="https://img.shields.io/github/v/release/abarthau/domocave?color=c9a04a"></a>
  <a href="https://github.com/abarthau/domocave/actions/workflows/ci.yml"><img alt="Tests" src="https://github.com/abarthau/domocave/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Aucune dépendance" src="https://img.shields.io/badge/dépendances-0-2e7d5b">
  <img alt="Langues" src="https://img.shields.io/badge/interface-fr%20%7C%20en-555">
</p>

**DomoCave** suit chaque bouteille de votre cave : où elle est, ce que c'est, quand la boire, et quoi ouvrir ce soir. Il tourne sur votre ordinateur ou votre serveur domestique (Docker, Synology…). **Rien ne sort de chez vous** : pas de compte, pas d'abonnement, pas de suivi.

Né du mélange de mes passions, le vin, la domotique et les bons repas en famille ou entre amis, il a d'abord été conçu pour ma propre cave, puis partagé gratuitement.

![Tableau de bord](docs/screenshots/dashboard.png)

<p align="center"><img src="docs/screenshots/accord-mets-vins.gif" alt="Démo de l'accord mets-vins" width="640"></p>

## Ce qu'il fait

- **Connaître sa cave** : dessinez vos casiers, placez les bouteilles, suivez le remplissage, la valeur, les couleurs, millésimes, cépages et la maturité.
- **Ajouter vite** : scan du code-barres (caméra ou téléphone), lecture de l'étiquette, saisie assistée (suggestions issues de votre cave et d'un catalogue d'appellations). Une recherche IA facultative (Gemini, Claude ou Mistral, avec *votre* clé) ou la base de vins Grapeminds facultative (clé gratuite) peut compléter une fiche, et **gratuitement sans clé** en collant la question dans Gemini ou Copilot (voir le [chapitre du wiki](https://github.com/abarthau/domocave/wiki/IA-et-Grapeminds)).
- **Savoir quand boire** : périodes de garde, courbe de maturité, température de service, **temps d'aération / carafage**, liste « à boire maintenant ».
- **Accords mets-vins** : choisissez un plat, DomoCave classe les bouteilles de votre cave et explique pourquoi. Fonctionne hors ligne, sans IA. Une liste de course signale les appellations qui vous manquent.
- **Carte des vins pour les invités** : un QR code ouvre la carte sur leur téléphone (lecture seule, sans prix) ; ils demandent « quel vin pour ce plat ? », comparent deux vins et en choisissent un. Une carte A4 imprimable est incluse.
- **Domotique** : température et hygrométrie de la cave via **Jeedom ou Home Assistant**, historique et courbes, **lumière de la cave** et pilotage d'une **clim ou d'un chauffage** depuis le tableau de bord. Un widget s'intègre à vos propres tableaux de bord.
- **Sauvegarde et mises à jour depuis la domotique** : Jeedom ou Home Assistant peuvent déclencher une sauvegarde, lire la date de la dernière, être prévenus à la fin voir si une mise à jour de DomoCave est disponible et lire des statistiques sur la cave (jeton dédié).
- **Entretien** : fusion des doublons, contrôle de cohérence, benne à verre, sauvegardes automatiques, copies chiffrées vers un partage réseau (Samba).
- Interface **française et anglaise**.

|  | |
|---|---|
| ![Casiers et fiche d'un vin](docs/screenshots/casiers.png) | <img src="docs/screenshots/carte-invites.png" alt="Carte des vins sur un téléphone" width="260"> |

*Les captures utilisent des données de démonstration fictives.*


<p align="center"><img src="docs/screenshots/widget-jeedom.gif" alt="Widget DomoCave pour Jeedom / Home Assistant" width="520"></p>
<p align="center"><img src="docs/screenshots/domotique-climat.gif" alt="Climat de la cave : température, hygrométrie, lumière et clim" width="640"></p>
## Plus de captures

![Statistiques](docs/screenshots/statistiques.png)
![Domotique](docs/screenshots/domotique.png)
![Accord mets-vins](docs/screenshots/accord-mets-vins.png)
![Vue tableau](docs/screenshots/tableau.png)
![Widget](docs/screenshots/widget.png)

<p><img src="docs/screenshots/invites-accord.png" alt="Accord invités" width="240">  <img src="docs/screenshots/invites-carte-france.png" alt="Carte de France" width="240"></p>

*Données de démonstration, cave fictive.*

## Installation en quelques minutes

| Vous avez… | Faites… |
|---|---|
| Un PC Windows | Téléchargez `DomoCave-Setup-x.y.z.exe` (ou le ZIP portable) dans les [Releases](https://github.com/abarthau/domocave/releases). |
| Docker, Portainer, Synology ou tout serveur domestique | `docker compose up -d`, ou collez [`docker/portainer-stack.yml`](docker/portainer-stack.yml) dans Portainer. Image : `ghcr.io/abarthau/domocave` (amd64, arm64). |
| Node.js 18+ | `node server.js`, puis http://localhost:3000 |

Pas à pas : **[docs/INSTALL.fr.md](docs/INSTALL.fr.md)**. Ouvrez ensuite **Configuration > Profil et sécurité** pour définir un mot de passe si l'appli est accessible depuis votre réseau.

## Vie privée

DomoCave tourne uniquement chez vous, sans statistiques ni compte en ligne. Il ne contacte l'extérieur que pour les fonctions que vous déclenchez (recherche de code-barres, recherche IA avec votre clé, recherche facultative dans la base Grapeminds (seul le nom du vin est envoyé), vérification des mises à jour sur GitHub). La carte des invités n'affiche jamais les prix, les emplacements ni vos notes. Détails dans l'Aide (« Vie privée et RGPD ») et dans [SECURITY.fr.md](SECURITY.fr.md).

DomoCave n'a pas été audité ni certifié par l'ANSSI (il n'existe pas de « test ANSSI » à passer pour ce type de logiciel), mais ses mesures de sécurité ont été comparées aux recommandations de l'ANSSI sur les mots de passe, TLS et l'hygiène informatique. Ce qui est fait, partiel ou absent (pas d'authentification multifacteur, pas de HTTPS intégré, une CSP permissive) est listé honnêtement dans [SECURITY.fr.md](SECURITY.fr.md) et sur la page [Sécurité](https://github.com/abarthau/domocave/wiki/Sécurité) du wiki.

## Sous le capot

Node.js pur, **aucune dépendance npm**, un `server.js` et une interface web statique. Vos données tiennent dans un fichier JSON lisible, facile à sauvegarder et à déplacer. Tests : `npm test`.

## Contribuer, soutenir

Les suggestions et corrections sont bienvenues : [CONTRIBUTING.fr.md](CONTRIBUTING.fr.md). Faille de sécurité : [SECURITY.fr.md](SECURITY.fr.md).

DomoCave est gratuit, développé à mes heures perdues. Un don est le bienvenu, jamais obligatoire : **[paypal.me/ThankYouCaVino](https://paypal.me/ThankYouCaVino)**. Bonnes dégustations !

## Licence

[GNU AGPL-3.0](LICENSE) · © 2026 Aymeric Barthaux-Pavlin. Usage personnel ou familial : aucune obligation. Si vous modifiez le code et le proposez à d'autres utilisateurs, vous devez leur donner accès au code source sous la même licence. Voir aussi [NOTICE.txt](NOTICE.txt).

Le nom « DomoCave » et son logo ne sont pas couverts par la licence : une version modifiée proposée à d'autres doit porter un autre nom et un autre logo.
