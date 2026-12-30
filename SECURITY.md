**English** · [Français](SECURITY.fr.md)

# Security

DomoCave is designed for a trusted home network. Do not expose it directly to the internet: use a VPN (Tailscale, WireGuard…) or an HTTPS proxy with authentication, and set a password.

## Reporting a vulnerability

Please do not open a public issue for a security flaw. Use **Report a vulnerability** in the Security tab of the GitHub repository (private report), or write to the author through their GitHub profile. I will answer as soon as possible.

## Supported versions

Only the latest published version receives fixes.

## Alignment with ANSSI recommendations (self-assessment)

**DomoCave has not been audited, certified or qualified by ANSSI**, the French national cybersecurity agency. Such labels (for example CSPN) require an evaluation by an accredited laboratory, and there is no "ANSSI test" an application can simply pass. What follows is the author's own check of the code against the general principles of ANSSI and CNIL guidance: *Recommandations relatives à l'authentification multifacteur et aux mots de passe* (ANSSI-PG-078, 2021), *Recommandations de sécurité relatives à TLS* (SDE-NT-35) and the *Guide d'hygiène informatique*. The interpretation is the author's, not ANSSI's, and the table lists the gaps as well as what is done.

| Topic | Status | What DomoCave does |
|---|---|---|
| Passwords never stored in clear | Done | Salted hash (scrypt), compared in constant time. |
| No forced periodic renewal | Done | The password never expires; it can be changed at any time, which closes all sessions. |
| Minimum length | Done | 10 characters minimum for the password set in the app; a simple passphrase is encouraged. |
| Password masked when typed | Done | Password fields are masked. |
| Limiting guessing attempts | Done | Each failed login is delayed. From the 5th failure, the address is blocked for 30 seconds, and the delay doubles with each new failure (up to 15 minutes). The counter resets after one hour without error or after a successful login. A distributed attack slows every attempt down without ever locking the owner out. |
| Session cookies | Done | Random token, `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS; only a hash of the token is stored on the server. |
| Cross-site requests | Done | Requests from another origin are refused and logged. |
| Secrets (AI keys, Home Assistant token, Jeedom key, Grapeminds key) | Done | Stored on the server in files readable only by the service account (mode 0600), never returned by the API, never written to the log or to backups. |
| Home automation API (start a backup, read status) | Done | Closed until a dedicated token is generated (kept in `domo.json`, mode 0600, never in backups or the log). Compared in constant time; wrong tokens count as failed logins (temporary blocking). It only starts a backup (at most one per 30 s) and reads the status and aggregate statistics (totals, no price unless you tick the option, no notes, barcodes or bottle positions): it gives no access to individual bottle data. The token can be sent in a header, or in the address (`?t=`) for tools that cannot set headers: prefer the header. |
| Backups | Done | Optional AES-256-GCM encryption with a key derived from a passphrase (scrypt). |
| Browser hardening headers | Done | Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, Permissions-Policy, anti-framing (except the widget, made to be embedded). |
| Strict Content-Security-Policy | Done, except styles | Scripts allow only the page itself, the bundled label reader (WebAssembly) and the few scripts embedded in the pages, one by one by SHA-256 fingerprint: no `'unsafe-inline'`, no `'unsafe-eval'`, no external host (fonts and OCR engine are bundled). Remaining gap: styles still allow `'unsafe-inline'` (style attributes used throughout the interface). |
| Security log | Done | Logins, failures, blocked requests and password changes are logged. |
| TLS (HTTPS) | By your setup | DomoCave itself serves plain HTTP. For HTTPS, put it behind a reverse proxy and configure TLS following the ANSSI TLS guide (see the wiki page "HTTPS and camera"). The `Secure` cookie flag and the `Strict-Transport-Security` header are sent when HTTPS is detected. |
| Multi-factor authentication | **Not available** | A single shared password, no per-user accounts. If you need more, keep DomoCave behind a VPN or a proxy that provides multi-factor authentication. |
| Password required | **Optional** | By default no password is set (home network assumption). Set one in Configuration > Profile and security as soon as the app is reachable by other people: a red banner reminds you while none is set. With `REQUIRE_PASSWORD=1`, other machines are refused until a password exists. |
| Minimal exposure | Done | Local network only by design; no telemetry; the app contacts the outside only for features you trigger. The guest page never shows prices, positions or notes. |
| Supply chain | Done | No npm dependency. Dependabot (actions, Docker image), CodeQL code scanning and a weekly Trivy scan of the Docker image are configured on the repository. Releases come with SHA-256 checksums (`SHA256SUMS.txt`) and a build provenance attestation (verifiable with `gh attestation verify`). |

Independent review is welcome: please report findings privately as described above.
