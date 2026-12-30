[English](SECURITY.md) · **Français**

# Sécurité

DomoCave est conçu pour un réseau local de confiance (domicile). Ne l'exposez pas directement sur internet : passez par un VPN (Tailscale, WireGuard…) ou un proxy HTTPS avec authentification, et définissez un mot de passe.

## Signaler une vulnérabilité

Merci de ne pas ouvrir de ticket public pour une faille. Utilisez **Report a vulnerability** dans l'onglet Security du dépôt GitHub (signalement privé), ou écrivez à l'auteur via son profil GitHub. Je répondrai dès que possible.

## Versions prises en charge

Seule la dernière version publiée reçoit des correctifs.

## Alignement avec les recommandations de l'ANSSI (auto-évaluation)

**DomoCave n'a été ni audité, ni certifié, ni qualifié par l'ANSSI**, l'agence nationale de la sécurité des systèmes d'information. Ces labels (par exemple la CSPN) exigent une évaluation par un laboratoire agréé, et il n'existe pas de « test ANSSI » qu'une application pourrait simplement passer. Ce qui suit est la vérification, par l'auteur, du code au regard des principes généraux des guides de l'ANSSI et de la CNIL : *Recommandations relatives à l'authentification multifacteur et aux mots de passe* (ANSSI-PG-078, 2021), *Recommandations de sécurité relatives à TLS* (SDE-NT-35) et le *Guide d'hygiène informatique*. L'interprétation est celle de l'auteur, pas celle de l'ANSSI, et le tableau indique aussi les écarts.

| Sujet | État | Ce que fait DomoCave |
|---|---|---|
| Mots de passe jamais stockés en clair | Fait | Empreinte salée (scrypt), comparée en temps constant. |
| Pas de renouvellement périodique imposé | Fait | Le mot de passe n'expire jamais ; on peut le changer à tout moment, ce qui ferme toutes les sessions. |
| Longueur minimale | Fait | 10 caractères minimum pour le mot de passe défini dans l'appli ; une phrase simple est encouragée. |
| Saisie masquée | Fait | Les champs de mot de passe sont masqués. |
| Limitation des essais | Fait | Chaque échec de connexion est ralenti. Dès le 5e échec, l'adresse est bloquée 30 secondes, et le délai double à chaque nouvel échec (jusqu'à 15 minutes). Le compteur repart à zéro après une heure sans erreur ou après une connexion réussie. Une attaque répartie ralentit toutes les tentatives sans jamais enfermer dehors le propriétaire. |
| Cookies de session | Fait | Jeton aléatoire, `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS ; seule l'empreinte du jeton est conservée sur le serveur. |
| Requêtes inter-sites | Fait | Les requêtes venant d'une autre origine sont refusées et journalisées. |
| Secrets (clés IA, jeton Home Assistant, clé Jeedom, clé Grapeminds) | Fait | Conservés sur le serveur dans des fichiers lisibles uniquement par le compte du service (mode 0600), jamais renvoyés par l'API, jamais écrits dans le journal ni dans les sauvegardes. |
| API domotique (lancer une sauvegarde, lire l'état) | Fait | Fermée tant qu'un jeton dédié n'est pas généré (conservé dans `domo.json`, mode 0600, jamais dans les sauvegardes ni le journal). Comparé en temps constant ; un jeton erroné compte comme une connexion ratée (blocage temporaire). Elle ne fait que lancer une sauvegarde (une toutes les 30 s au plus) et lire l'état et des statistiques agrégées (totaux, pas de prix sauf si vous cochez l'option, ni notes, ni codes-barres, ni emplacement des bouteilles) : aucun accès aux fiches individuelles. Le jeton peut être envoyé en en-tête, ou dans l'adresse (`?t=`) pour les outils qui ne savent pas le faire : préférez l'en-tête. |
| Sauvegardes | Fait | Chiffrement AES-256-GCM facultatif, avec une clé dérivée d'une phrase (scrypt). |
| En-têtes de durcissement du navigateur | Fait | Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, Permissions-Policy, protection contre l'intégration dans un cadre (sauf le widget, fait pour être intégré). |
| Content-Security-Policy stricte | Fait, sauf les styles | Les scripts n'autorisent que la page elle-même, le lecteur d'étiquette embarqué (WebAssembly) et les quelques scripts intégrés aux pages, un par un par leur empreinte SHA-256 : ni `'unsafe-inline'`, ni `'unsafe-eval'`, aucun hôte externe (polices et moteur OCR sont embarqués). Reste : les styles autorisent encore `'unsafe-inline'` (attributs `style` utilisés partout dans l'interface). |
| Journal de sécurité | Fait | Connexions, échecs, requêtes bloquées et changements de mot de passe sont journalisés. |
| TLS (HTTPS) | Selon votre installation | DomoCave sert lui-même du HTTP simple. Pour le HTTPS, placez-le derrière un proxy inverse et configurez TLS selon le guide TLS de l'ANSSI (voir la page du wiki « HTTPS et caméra »). Le drapeau `Secure` du cookie et l'en-tête `Strict-Transport-Security` sont envoyés quand le HTTPS est détecté. |
| Authentification multifacteur | **Non disponible** | Un seul mot de passe partagé, pas de comptes individuels. Si vous avez besoin de plus, gardez DomoCave derrière un VPN ou un proxy qui apporte l'authentification multifacteur. |
| Mot de passe obligatoire | **Facultatif** | Par défaut, aucun mot de passe n'est défini (hypothèse du réseau domestique). Définissez-en un dans Configuration > Profil et sécurité dès que d'autres personnes peuvent joindre l'appli : un bandeau rouge vous le rappelle tant qu'il n'y en a pas. Avec `REQUIRE_PASSWORD=1`, les autres machines sont refusées tant qu'aucun mot de passe n'existe. |
| Exposition minimale | Fait | Réseau local uniquement par conception ; aucune télémétrie ; l'appli ne contacte l'extérieur que pour les fonctions que vous déclenchez. La page des invités n'affiche jamais les prix, les emplacements ni les notes. |
| Chaîne d'approvisionnement | Fait | Aucune dépendance npm. Dependabot (actions, image Docker), l'analyse de code CodeQL et une analyse hebdomadaire Trivy de l'image Docker sont configurés sur le dépôt. Les versions publiées sont accompagnées d'empreintes SHA-256 (`SHA256SUMS.txt`) et d'une attestation de provenance (vérifiable avec `gh attestation verify`). |

Les relectures indépendantes sont les bienvenues : signalez vos constats en privé comme indiqué plus haut.
