<p align="center"><img src="docs/screenshots/banner.png" alt="DomoCave" width="720"></p>

<p align="center">
  <b>Your wine cellar, at home. Private, self-hosted, no cloud.</b><br>
  <b>English</b> · <a href="README.fr.md">Français</a> · <a href="docs/INSTALL.md">Install</a> · <a href="docs/MANUAL.en.txt">Manual</a> · <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-8b1e3f"></a>
  <a href="https://github.com/abarthau/domocave/releases"><img alt="Release" src="https://img.shields.io/github/v/release/abarthau/domocave?color=c9a04a"></a>
  <a href="https://github.com/abarthau/domocave/actions/workflows/ci.yml"><img alt="Tests" src="https://github.com/abarthau/domocave/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-0-2e7d5b">
  <img alt="Languages" src="https://img.shields.io/badge/UI-fr%20%7C%20en-555">
</p>

**DomoCave** keeps track of every bottle in your cellar: where it is, what it is, when to drink it, and what to open tonight. It runs on your own computer or home server (Docker, Synology…). **Nothing leaves your home**: no account, no subscription, no tracking.

Born from a passion for wine, home automation and good meals with family and friends, it was first built for one private cellar, then shared for free.

![Dashboard](docs/screenshots/dashboard.png)

<p align="center"><img src="docs/screenshots/accord-mets-vins.gif" alt="Wine pairing demo" width="640"></p>

## What it does

- **Know your cellar**: draw your racks, place bottles, see the fill level, value, colours, vintages, grapes and maturity at a glance.
- **Add bottles fast**: scan the barcode with the camera or a phone, read the label, or type a few letters (suggestions come from your own cellar and a built-in appellation catalogue). An optional AI search (Gemini, Claude or Mistral, with *your* key) or the optional Grapeminds wine database (free key) can complete a wine sheet, and **for free without a key** by pasting the question into Gemini or Copilot (see the [wiki chapter](https://github.com/abarthau/domocave/wiki/AI-and-Grapeminds-EN)).
- **Know when to drink**: drinking windows, maturity chart, serving temperature, **aeration / decanting time**, and a "drink now" list.
- **Pairings**: pick a dish and get the best bottles from your cellar, with the reasons. Works offline, no AI needed. A shopping list shows which classic appellations you are missing.
- **Guest wine list**: share a QR code; guests browse the wines on their phone (read-only, no prices), ask "which wine for this dish?", compare two wines and pick one. A printable A4 wine list is included.
- **Home automation**: read cellar temperature and humidity from **Jeedom or Home Assistant**, keep the history and curves, switch the **cellar light** on and control an **air conditioner or heater** from the dashboard. A widget can be embedded in your own dashboards.
- **Backup and updates from your home automation**: Jeedom or Home Assistant can start a backup, read the date of the last one, be notified when it ends see whether a DomoCave update is available and read cellar statistics (dedicated token).
- **Housekeeping**: duplicate merge, data-quality checks, glass bin, automatic backups, encrypted copies to a network share (Samba).
- **French and English** interface.

|  | |
|---|---|
| ![Racks and wine sheet](docs/screenshots/casiers.png) | <img src="docs/screenshots/carte-invites.png" alt="Guest wine list on a phone" width="260"> |

*The screenshots use fictional demo data.*


<p align="center"><img src="docs/screenshots/widget-jeedom.gif" alt="DomoCave widget for Jeedom / Home Assistant dashboards" width="520"></p>
<p align="center"><img src="docs/screenshots/domotique-climat.gif" alt="Cellar climate: temperature, humidity, light and HVAC" width="640"></p>
## More screenshots

![Statistics](docs/screenshots/statistiques.png)
![Home automation](docs/screenshots/domotique.png)
![Food and wine pairing](docs/screenshots/accord-mets-vins.png)
![Table view](docs/screenshots/tableau.png)
![Widget](docs/screenshots/widget.png)

<p><img src="docs/screenshots/invites-accord.png" alt="Guest pairing" width="240">  <img src="docs/screenshots/invites-carte-france.png" alt="France map" width="240"></p>

## Install in minutes

| You have… | Do… |
|---|---|
| A Windows PC | Download `DomoCave-Setup-x.y.z.exe` (or the portable ZIP) from the [Releases](https://github.com/abarthau/domocave/releases). |
| Docker, Portainer, Synology or any home server | `docker compose up -d`, or paste [`docker/portainer-stack.yml`](docker/portainer-stack.yml) in Portainer. Image: `ghcr.io/abarthau/domocave` (amd64, arm64). |
| Node.js 18+ | `node server.js`, then open http://localhost:3000 |

Step by step: **[docs/INSTALL.md](docs/INSTALL.md)**. Then open **Configuration > Profile and security** and set a password if the app is reachable from your network.

## Privacy by design

DomoCave runs only at your place. It sends no statistics and has no online account. It contacts the outside only for features you trigger yourself (barcode database lookup, optional AI search with your own key, optional Grapeminds wine lookup (only the wine name is sent), update check on GitHub). The wine list for guests never shows prices, positions or your notes. Details in the in-app help ("Privacy / GDPR") and in [SECURITY.md](SECURITY.md).

DomoCave has not been audited or certified by ANSSI (there is no "ANSSI test" to pass for this kind of software), but its security measures were compared with ANSSI guidance on passwords, TLS and IT hygiene. What is done, what is partial and what is missing (no MFA, no built-in HTTPS, a permissive CSP) is listed honestly in [SECURITY.md](SECURITY.md) and on the wiki [Security](https://github.com/abarthau/domocave/wiki/Security-EN) page.

## Under the hood

Plain Node.js, **zero npm dependencies**, one `server.js` and a static web UI. Your data is a JSON file you can read, back up and move. Tests: `npm test`.

```
server.js     server            public/    web interface (public/lang: translations)
docs/         install & manual  docker/    Portainer stack, mounted-folder variant
installer/    Windows installer tests/     automated tests
```

## Contributing and support

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability privately, see [SECURITY.md](SECURITY.md).

DomoCave is free and developed in my spare time. If it is useful to you, a donation is always welcome, never required: **[paypal.me/ThankYouCaVino](https://paypal.me/ThankYouCaVino)**. Happy tasting!

## License

[GNU AGPL-3.0](LICENSE) · © 2026 Aymeric Barthaux-Pavlin. Personal and family use: no obligation. If you modify the code and offer it to other users, you must provide them the source under the same license. See also [NOTICE.txt](NOTICE.txt).

The name “DomoCave” and its logo are not covered by this license: a modified version offered to others must use another name and logo.
