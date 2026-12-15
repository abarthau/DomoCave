# Changelog

All notable changes to DomoCave are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.2.0] - 🍷 DomoCave v0.2.0, first public release

I am happy to announce the first release of DomoCave, version 0.2.0! DomoCave was built for one private cellar, then shared for free, and this is the first version I share with you.

I hope you will enjoy your DomoCave experience. As always, please make sure you take a full backup before upgrading!

Questions, ideas or feedback? Join the discussion [on GitHub](https://github.com/abarthau/domocave/discussions), or open an [issue](https://github.com/abarthau/domocave/issues) if you found a bug.

**Changelog (1)**

### 🍾 Cellar
- Racks drawn on screen (stackable), bottles placed in slots, fill level, value, colours, vintages, grapes, maturity.
- Dashboard with statistics, "drink now" list, glass bin for finished bottles, France map of origins.
- "Optimise the layout" assistant, duplicate merge, data-quality checks (anomalies).

### 🔎 Adding and describing wines
- Barcode scan (camera or phone photo), label reading, assisted entry with suggestions and an appellation catalogue.
- Optional AI search (Gemini or Claude, with your own key) and paste-in answers from Gemini / Copilot.
- Wine sheet with drinking window, maturity chart, serving temperature, **aeration / decanting time**, price history, stock and consumption.

### 🍽️ Pairings and guests
- Food and wine pairing from your own cellar, offline; shopping list with missing appellations and deals search.
- Guest wine list reached by QR code: read-only, no prices by default, filters, "which wine for this dish?", comparison of two wines, "help me choose", "surprise me", wine selection, guest preferences, skins.
- Printable A4 wine list.

### 🏠 Home automation
- Cellar temperature and humidity from **Jeedom or Home Assistant**, with history, curves and import of past data.
- Cellar light on / off, air conditioner or heater control (mode and setpoint), with safe limits.
- Embeddable read-only widget (Jeedom, Home Assistant): racks, totals, "drink soon" list, optional small DomoCave logo, "Open DomoCave" and wine-list buttons. Settings (content, look, server address, frame size) are saved on the server automatically. An optional secret token protects its address; its status (present or missing) is shown in Configuration > Widget, with buttons to generate or remove it.

### 🔒 Data, security, privacy
- Everything stays on your machine: no online account, no statistics. Data in a readable JSON file under `data/`.
- Password with login page, optional profile, session cookies, CSRF protection, security headers, brute-force limit, optional HTTPS enforcement.
- Automatic local backups, encrypted copies to a Samba share, syslog output.

### 📈 Updates
- **Check for updates** button in Configuration > Version and files: asks the GitHub repository whether a newer release exists and links to its notes. Manual only, nothing is sent but the server's IP address.

### 📦 Install
- Windows installer and portable ZIP (Node.js bundled), multi-architecture Docker image (amd64, arm64), Portainer stack, plain `node server.js`.
- Docker and Portainer: no data folder to prepare, a named volume (`domocave-data`) is created automatically; a bind-mounted folder remains possible (optional settings are marked *Facultatif* in the compose files).
- French and English interface; AGPL-3.0 license; zero npm dependencies; automated tests.

### 📚 Documentation and project
- Step-by-step install guide (Windows, Docker, Portainer), French and English READMEs with screenshots and animated demos (pairing, guest list, widget, cellar climate).
- GitHub wiki: first steps, guest list, home automation and widget, HTTPS and camera, Portainer, FAQ.
- Help built into the application, in French and English.
- Security policy, code of conduct and contribution guide; weekly dependency updates (Dependabot) and code scanning (CodeQL); release notes generated from this file.
- The name "DomoCave" and its logo are not covered by the AGPL-3.0 license.
