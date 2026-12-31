**English** · [Français](CHANGELOG.fr.md)

# Changelog

All notable changes to DomoCave are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### 📚 Documentation
- New wiki chapter **AI and Grapeminds** (French and English): which method to choose, how to fill in a sheet for free with Gemini or Copilot (step-by-step GIF), your own keys, bulk update, bargains, label reading, Grapeminds, what is sent and to whom, troubleshooting. Added a "Where to store the bottle?" section to Getting started and a "Verifying the download" section (SHA-256 checksums) to the installation pages. Missing English texts of the sheet's AI block were added.

### 🏠 Home automation
- **Backup and updates from Jeedom or Home Assistant** (Configuration > Home automation): a dedicated token (stored on the server, never in backups or the log) opens two addresses. `POST /api/domo/backup` starts a backup (copy on the server disk, plus Samba if configured; `?wait=1` waits for the end and returns the result). `GET /api/domo/status` returns the date of the last backup (`backup.last`), whether one is running, and `update.available` (a newer release exists on GitHub).
- **Notification when a backup ends** (daily, Samba or requested): an event `domocave_backup` plus the entities `sensor.domocave_last_backup` and `binary_sensor.domocave_update` for Home Assistant; optional virtual "info" commands (date, OK/ERROR, update flag) for Jeedom. A test button is provided. Ready-to-copy YAML and addresses are given in the settings.
- **Cellar statistics** with the same token: `GET /api/domo/stats` returns the total, colours, bottles to drink and urgent, maturity, unplaced bottles, rack fill, bottles added and drunk over 30 days, vintages, top regions, countries, appellations and producers, and each rack's fill. No price, note, barcode or slot position is sent; the estimated value is added only if you tick the option. Ready-to-copy Home Assistant sensors are provided.
- Without a token the API is closed; wrong tokens block the address temporarily; two requested backups cannot follow each other within 30 s. Tested against fake Home Assistant, Jeedom and GitHub servers only, not with real ones.

### 🎨 Interface
- A real `favicon.ico` (16, 32, 48 px) and PNG icons are now served, so tools that cannot read an SVG logo (KeePass favicon download, bookmarks, older browsers) find the DomoCave logo.

## [0.3.0] - 🍷 DomoCave v0.3.0

This version adds spot suggestions when storing a bottle, a clearer glass bin, a stricter security setup (login throttling, strict Content-Security-Policy, files bundled instead of loaded from the internet) and the fixes for the CodeQL alerts. Please make a full backup before upgrading.

### 📍 Storage
- **Suggest a spot**: when adding a bottle (button in the form, also shown if you save without choosing) and on the wine sheet (bottle in a rack or not), DomoCave offers up to three free spots next to the closest bottles (same wine, appellation, region, colour). For several identical bottles it proposes neighbouring spots. "Show" highlights the spot in the cellar.

### 🍾 Glass bin
- The wine sheet of a drunk bottle now says clearly that it is in the glass bin (banner, no "Drink" or "Move" button) and offers "Put back in cellar". The table's "Not assigned to a rack" filter never lists bin bottles, and the "Include the glass bin" box is cleared again when filters are reset.

### 🔎 Adding and describing wines
- Optional **Grapeminds** wine database (free key at grapeminds.eu, 250 requests per month on the free plan): a "Grapeminds" button in "Online information" of the wine sheet searches the name you typed and fills the empty fields (producer, region, country, grapes, pairings, tasting notes, drinking window). Fields you already filled are kept unless you choose to replace them, field by field.
- Key stored on the server only (`grapeminds.json`, never in backups, the log or API answers), monthly request counter and adjustable limit, nothing is sent without a click, and only the wine name is transmitted. The drinking window is flagged to be checked.

### 🤖 AI and API
- In Configuration > AI and API, the blocks of services you do not use (no key yet) are collapsed to their title; click a title to open or close it. The ones with a key stay open. The same applies to Samba backup, lighting and air conditioning, syslog, and the widget's appearance and integration blocks: they stay folded until configured.
- **Mistral AI** is now available next to Gemini and Claude in Configuration > AI and API (key, model, connection test, or the `MISTRAL_API_KEY` variable). It does the web search of wine sheets and deals through Mistral's built-in web search, with the sources it returns. Automatic mode picks the first service that has a key (Gemini, Claude, Mistral). Reading labels from photos still uses Claude only. Tested against a local fake server only, not with a real Mistral account.

### 💾 Backup
- Restoring a backup made before the glass bin existed no longer breaks the deletion of a wine sheet afterwards (found by the new restore tests).
- New automated tests export a full cellar, restore it into another one and check that placed, unplaced, drunk and deleted bottles all come back, including an older-format file, merge mode and invalid files.

### 🔒 Security
- The Docker image no longer contains npm, npx, corepack or yarn (DomoCave needs none of them, and their bundled libraries made up most of the image scan's alerts) and applies the latest Alpine security updates (busybox) when it is built.
- Fixes for the CodeQL alerts (the QR code is now built node by node, and crash stack traces go to the server console only, never to the log shown in the app): outgoing lookups only reach the three known services (Open Food Facts, UPCitemdb) over HTTPS, the password from `CAVE_PASSWORD` is now kept as a salted scrypt hash in memory, internal errors no longer return their text or stack trace to the browser (the stack goes to the server console only), the sign-in page rebuilds its return address from the page's own origin, the QR code is inserted as a parsed SVG, and the tag-stripping in the anomaly checker repeats until nothing is left.
- Login attempts: from the 5th wrong password the address is blocked for 30 seconds, and the delay doubles with each new failure (15 minutes at most). A distributed attack slows every attempt down without locking the owner out.
- Stricter Content-Security-Policy: scripts no longer allow `'unsafe-inline'` or `'unsafe-eval'`; the scripts embedded in the pages are allowed by SHA-256 fingerprint, and inline event handlers were removed.
- Fonts (Manrope, Fraunces) and the label-reading engine (Tesseract.js 5.1.1 with French and English data) are now bundled in `public/vendor/` instead of being loaded from Google Fonts and jsDelivr: no external request any more to display the pages or read a label, and the policy no longer allows any external host. Licences are in `public/vendor/LICENSES.txt`. This adds about 25 MB to the package.
- New `REQUIRE_PASSWORD=1` option: other machines are refused until a password exists. `Strict-Transport-Security` is sent when HTTPS is detected.
- Releases now come with SHA-256 checksums and a build provenance attestation, and the Docker image is scanned weekly with Trivy.
- New automated tests check that no password, API key or token leaks through the API or the log.

### ⚙️ Interface
- The footer now shows the version number, and the Configuration menu "AI" is renamed "AI and API".

### 📚 Documentation and project
- Security self-assessment against the principles of ANSSI and CNIL guidance (passwords, sessions, TLS, hygiene), with the known gaps listed: see `SECURITY.md` and the wiki page "Security". It is not an ANSSI certification.
- Documentation, READMEs and wiki are now available in both English and French, with a language link at the top of each page.

## [0.2.0] - 🍷 DomoCave v0.2.0

I am happy to announce DomoCave version 0.2.0, the first release published on GitHub with a Windows installer, a Docker image and the documentation. Please make sure you take a full backup before upgrading!

Questions, ideas or feedback? Join the discussion [on GitHub](https://github.com/abarthau/domocave/discussions), or open an [issue](https://github.com/abarthau/domocave/issues) if you found a bug.

**Changes since 0.1.0**

### 📈 Updates
- **Check for updates** button in Configuration > Version and files: asks the GitHub repository whether a newer release exists and links to its notes. Manual only, nothing is sent but the server's IP address.

### 🏠 Home automation: widget
- New options: small DomoCave logo, "Open DomoCave" button (renamed), server address, frame width and height.
- Settings are now saved on the server automatically and reloaded after a restart.
- Configuration > Widget shows whether the secret token is present or missing, with buttons to generate or remove it.
- Fixed: the widget preview showed "Cellar unreachable (HTTP 403)" when a token was set, and the saved settings were not reloaded when reopening the panel.

### 📦 Install
- Docker and Portainer: no data folder to prepare, a named volume (`domocave-data`) is created automatically; a bind-mounted folder remains possible (optional settings are marked *Facultatif* in the compose files).
- Rewritten Portainer and Docker installation guide.

### 📚 Documentation and project
- GitHub wiki: first steps, guest list, home automation and widget, HTTPS and camera, Portainer, FAQ.
- READMEs with more screenshots and animated demos (pairing, guest list, widget, cellar climate).
- Code of conduct; weekly dependency updates (Dependabot) and code scanning (CodeQL); release notes generated from this file.
- The name "DomoCave" and its logo are not covered by the AGPL-3.0 license.

## [0.1.0] - Initial version

First tagged version of DomoCave. It was built for one private cellar, then shared for free.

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
- Guest wine list reached by QR code: read-only, no prices by default, filters, "which wine for this dish?", comparison of two wines, "help me choose", wine selection, guest preferences, skins.
- Printable A4 wine list.

### 🏠 Home automation
- Cellar temperature and humidity from **Jeedom or Home Assistant**, with history, curves and import of past data.
- Cellar light on / off, air conditioner or heater control (mode and setpoint), with safe limits.
- Embeddable read-only widget (Jeedom, Home Assistant): racks, totals and "drink soon" list, with an optional secret token.

### 🔒 Data, security, privacy
- Everything stays on your machine: no online account, no statistics. Data in a readable JSON file under `data/`.
- Password with login page, optional profile, session cookies, CSRF protection, security headers, brute-force limit, optional HTTPS enforcement.
- Automatic local backups, encrypted copies to a Samba share, syslog output.

### 📦 Install
- Windows installer and portable ZIP (Node.js bundled), multi-architecture Docker image (amd64, arm64), Portainer stack, plain `node server.js`.
- French and English interface; AGPL-3.0 license; zero npm dependencies; automated tests.
