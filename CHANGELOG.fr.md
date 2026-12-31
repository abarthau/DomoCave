[English](CHANGELOG.md) · **Français**

# Changelog

Les changements notables de DomoCave sont listés ici (traduction française de `CHANGELOG.md`). Le format suit [Keep a Changelog](https://keepachangelog.com/), et les versions suivent le [versionnage sémantique](https://semver.org/lang/fr/).

## [Unreleased]

### 📚 Documentation
- Nouveau chapitre du wiki **IA et Grapeminds** (français et anglais) : quelle méthode choisir, comment renseigner une fiche gratuitement avec Gemini ou Copilot (GIF pas à pas), clés personnelles, mise à jour en masse, bonnes affaires, lecture d'étiquette, Grapeminds, ce qui est envoyé et à qui, dépannage. Ajout d'une section « Où ranger la bouteille ? » à Premiers pas et d'une section « Vérifier le téléchargement » (sommes SHA-256) aux pages d'installation. Textes anglais manquants du bloc IA de la fiche ajoutés.

### 🏠 Domotique
- **Sauvegarde et mises à jour depuis Jeedom ou Home Assistant** (Configuration > Domotique) : un jeton dédié (conservé sur le serveur, jamais dans les sauvegardes ni le journal) ouvre deux adresses. `POST /api/domo/backup` lance une sauvegarde (copie sur le disque du serveur, plus Samba si configuré ; `?wait=1` attend la fin et renvoie le résultat). `GET /api/domo/status` renvoie la date de la dernière sauvegarde (`backup.last`), si une sauvegarde est en cours, et `update.available` (une version plus récente existe sur GitHub).
- **Notification à la fin d'une sauvegarde** (quotidienne, Samba ou demandée) : événement `domocave_backup` et entités `sensor.domocave_last_backup` et `binary_sensor.domocave_update` pour Home Assistant ; commandes virtuelles « info » facultatives (date, OK/ERREUR, indicateur de mise à jour) pour Jeedom. Un bouton de test est fourni. Le YAML et les adresses prêts à copier sont donnés dans les réglages.
- **Statistiques de la cave** avec le même jeton : `GET /api/domo/stats` renvoie le total, les couleurs, les bouteilles à boire et urgentes, la maturité, les bouteilles non affectées, le remplissage, les ajouts et bouteilles bues sur 30 jours, les millésimes, les principales régions, pays, appellations et producteurs, et le remplissage de chaque casier. Ni prix, ni notes, ni code-barres, ni position des bouteilles ; la valeur estimée n'est ajoutée que si vous cochez l'option. Des capteurs Home Assistant prêts à copier sont fournis.
- Sans jeton l'API est fermée ; les jetons erronés bloquent temporairement l'adresse ; deux sauvegardes demandées ne peuvent pas se suivre à moins de 30 s. Testé uniquement contre de faux serveurs Home Assistant, Jeedom et GitHub, pas avec de vrais.

### 🎨 Interface
- Un vrai `favicon.ico` (16, 32, 48 px) et des icônes PNG sont maintenant servis : les outils qui ne lisent pas le logo SVG (téléchargement de favicon de KeePass, favoris, anciens navigateurs) trouvent le logo DomoCave.

## [0.3.0] - 🍷 DomoCave v0.3.0

Cette version ajoute la suggestion d'emplacement au rangement, une benne à verre plus claire, une sécurité renforcée (blocage progressif des connexions, politique de sécurité stricte, fichiers embarqués au lieu d'être chargés depuis internet) et les corrections des alertes CodeQL. Pensez à faire une sauvegarde complète avant de mettre à jour.


### 📍 Rangement
- **Proposer un emplacement** : à l'ajout d'une bouteille (bouton dans le formulaire, affiché aussi si vous enregistrez sans avoir choisi) et sur la fiche (bouteille rangée ou non), DomoCave propose jusqu'à trois emplacements libres à côté des bouteilles les plus proches (même vin, appellation, région, couleur). Pour plusieurs bouteilles identiques, il propose des emplacements voisins. « Voir » met l'emplacement en évidence dans la cave.

### 🍾 Benne à verre
- La fiche d'une bouteille bue indique maintenant clairement qu'elle est dans la benne à verre (bandeau, plus de bouton « Boire » ni « Déplacer ») et propose « Remettre en cave ». Le filtre « Non affectées à un casier » du tableau ne liste jamais les bouteilles de la benne, et la case « Inclure la benne à verre » est décochée à l'effacement des filtres.

### 🔎 Ajout et description des vins
- Base de vins **Grapeminds** facultative (clé gratuite sur grapeminds.eu, 250 requêtes par mois avec l'offre gratuite) : un bouton « Grapeminds » dans « Informations en ligne » de la fiche d'un vin cherche le nom saisi et complète les champs vides (domaine, région, pays, cépages, accords, dégustation, période de garde). Les champs déjà remplis sont conservés, sauf si vous choisissez de les remplacer, champ par champ.
- Clé conservée uniquement sur le serveur (`grapeminds.json`, jamais dans les sauvegardes, le journal ni les réponses de l'API), compteur mensuel de requêtes et limite réglable ; rien n'est envoyé sans clic, et seul le nom du vin est transmis. La période de garde est signalée « à vérifier ».

### 🤖 IA et API
- Dans Configuration > IA et API, les blocs des services que vous n'utilisez pas (pas de clé) sont repliés sur leur titre ; un clic sur le titre les ouvre ou les ferme. Ceux qui ont une clé restent ouverts. Même principe pour la sauvegarde Samba, l'éclairage et la climatisation, le syslog, et les blocs apparence et intégration du widget : ils restent repliés tant qu'ils ne sont pas configurés.
- **Mistral AI** est maintenant proposé à côté de Gemini et Claude dans Configuration > IA et API (clé, modèle, test de connexion, ou variable `MISTRAL_API_KEY`). Il fait la recherche web des fiches et des bonnes affaires avec la recherche web intégrée de Mistral, et reprend les sources qu'elle renvoie. Le mode automatique prend le premier service qui a une clé (Gemini, Claude, Mistral). La lecture d'étiquettes en photo reste réservée à Claude. Testé seulement contre un faux serveur local, pas avec un vrai compte Mistral.

### 💾 Sauvegarde
- La restauration d'une sauvegarde faite avant l'existence de la benne à verre ne casse plus la suppression d'une fiche ensuite (trouvé par les nouveaux tests de restauration).
- De nouveaux tests automatiques exportent une cave complète, la restaurent dans une autre et vérifient que les bouteilles rangées, non affectées, bues et supprimées reviennent, y compris avec un fichier d'ancien format, en mode fusion et avec des fichiers invalides.

### 🔒 Sécurité
- L'image Docker ne contient plus npm, npx, corepack ni yarn (DomoCave n'en a pas besoin, et leurs bibliothèques embarquées faisaient l'essentiel des alertes de l'analyse d'image) et applique les dernières mises à jour de sécurité d'Alpine (busybox) à sa construction.
- Corrections des alertes CodeQL (le QR code est construit nœud par nœud, et les piles d'appels des plantages vont dans la console du serveur seulement, jamais dans le journal affiché par l'appli) : les recherches sortantes n'atteignent que les trois services connus (Open Food Facts, UPCitemdb) en HTTPS, le mot de passe de `CAVE_PASSWORD` est gardé en mémoire sous forme de hash scrypt salé, les erreurs internes ne renvoient plus leur texte ni leur pile d'appels au navigateur (la pile va seulement dans la console du serveur), la page de connexion reconstruit son adresse de retour à partir de sa propre origine, le QR code est inséré comme SVG analysé, et le retrait des balises du contrôle d'anomalies se répète jusqu'à épuisement.
- Tentatives de connexion : dès le 5e mot de passe erroné, l'adresse est bloquée 30 secondes, et le délai double à chaque nouvel échec (15 minutes au plus). Une attaque répartie ralentit toutes les tentatives sans enfermer dehors le propriétaire.
- Content-Security-Policy plus stricte : les scripts n'autorisent plus `'unsafe-inline'` ni `'unsafe-eval'` ; les scripts intégrés aux pages sont autorisés par leur empreinte SHA-256, et les gestionnaires d'événements en ligne ont été supprimés.
- Les polices (Manrope, Fraunces) et le moteur de lecture d'étiquette (Tesseract.js 5.1.1 avec les données françaises et anglaises) sont maintenant embarqués dans `public/vendor/` au lieu d'être chargés depuis Google Fonts et jsDelivr : plus aucune requête externe pour afficher les pages ou lire une étiquette, et la politique n'autorise plus aucun hôte externe. Les licences sont dans `public/vendor/LICENSES.txt`. Cela ajoute environ 25 Mo au paquet.
- Nouvelle option `REQUIRE_PASSWORD=1` : les autres machines sont refusées tant qu'aucun mot de passe n'existe. `Strict-Transport-Security` est envoyé quand le HTTPS est détecté.
- Les versions publiées sont accompagnées d'empreintes SHA-256 et d'une attestation de provenance, et l'image Docker est analysée chaque semaine avec Trivy.
- De nouveaux tests automatiques vérifient qu'aucun mot de passe, clé d'API ou jeton ne fuit par l'API ou le journal.

### ⚙️ Interface
- Le pied de page affiche maintenant le numéro de version, et le menu de la Configuration « IA » devient « IA et API ».

### 📚 Documentation et projet
- Auto-évaluation de la sécurité au regard des principes des guides de l'ANSSI et de la CNIL (mots de passe, sessions, TLS, hygiène), avec la liste des écarts connus : voir `SECURITY.fr.md` et la page « Sécurité » du wiki. Ce n'est pas une certification de l'ANSSI.
- La documentation, les README et le wiki sont désormais disponibles en français et en anglais, avec un lien de changement de langue en haut de chaque page.

## [0.2.0] - 🍷 DomoCave v0.2.0

Je suis heureux d'annoncer la version 0.2.0 de DomoCave, la première version publiée sur GitHub avec un installateur Windows, une image Docker et la documentation. Pensez à faire une sauvegarde complète avant de mettre à jour !

Des questions, des idées, des retours ? Rejoignez la discussion [sur GitHub](https://github.com/abarthau/domocave/discussions), ou ouvrez un [ticket](https://github.com/abarthau/domocave/issues) si vous avez trouvé un bogue.

**Changements depuis la 0.1.0**

### 📈 Mises à jour
- Bouton **Vérifier les mises à jour** dans Configuration > Version et fichiers : interroge le dépôt GitHub pour savoir si une version plus récente existe et renvoie vers ses notes. Uniquement à votre demande ; seule l'adresse IP du serveur est transmise.

### 🏠 Domotique : widget
- Nouvelles options : petit logo DomoCave, bouton « Ouvrir DomoCave » (renommé), adresse du serveur, largeur et hauteur du cadre.
- Les réglages sont maintenant enregistrés automatiquement sur le serveur et rechargés après un redémarrage.
- Configuration > Widget indique si le jeton secret est présent ou absent, avec des boutons pour le générer ou le retirer.
- Corrigé : l'aperçu du widget affichait « Cave injoignable (HTTP 403) » quand un jeton était défini, et les réglages enregistrés n'étaient pas rechargés à la réouverture du panneau.

### 📦 Installation
- Docker et Portainer : aucun dossier de données à préparer, un volume nommé (`domocave-data`) est créé automatiquement ; un dossier monté reste possible (les réglages facultatifs sont repérés par *Facultatif* dans les fichiers compose).
- Guide d'installation Portainer et Docker réécrit.

### 📚 Documentation et projet
- Wiki GitHub : premiers pas, carte des invités, domotique et widget, HTTPS et caméra, Portainer, FAQ.
- README avec davantage de captures et de démos animées (accords, carte des invités, widget, climat de la cave).
- Code de conduite ; mises à jour hebdomadaires des dépendances (Dependabot) et analyse du code (CodeQL) ; notes de release générées depuis ce fichier.
- Le nom « DomoCave » et son logo ne sont pas couverts par la licence AGPL-3.0.

## [0.1.0] - Version initiale

Première version étiquetée de DomoCave. Elle a été conçue pour une cave privée, puis partagée gratuitement.

### 🍾 Cave
- Casiers dessinés à l'écran (empilables), bouteilles placées dans les emplacements, remplissage, valeur, couleurs, millésimes, cépages, maturité.
- Tableau de bord avec statistiques, liste « à boire maintenant », bac à verre pour les bouteilles terminées, carte de France des origines.
- Assistant « Optimiser le rangement », fusion des doublons, contrôles de qualité des données (anomalies).

### 🔎 Ajout et description des vins
- Scan de code-barres (caméra ou photo du téléphone), lecture d'étiquette, saisie assistée avec suggestions et catalogue d'appellations.
- Recherche IA facultative (Gemini ou Claude, avec votre propre clé) et réponses collées depuis Gemini / Copilot.
- Fiche du vin avec période de garde, courbe de maturité, température de service, **temps d'aération / carafage**, historique des prix, stock et consommation.

### 🍽️ Accords et invités
- Accords mets-vins depuis votre propre cave, hors ligne ; liste de course avec les appellations manquantes et recherche de bonnes affaires.
- Carte des vins des invités ouverte par QR code : lecture seule, sans prix par défaut, filtres, « quel vin pour ce plat ? », comparaison de deux vins, « aidez-moi à choisir », sélection de vins, préférences des invités, thèmes.
- Carte des vins imprimable en A4.

### 🏠 Domotique
- Température et hygrométrie de la cave depuis **Jeedom ou Home Assistant**, avec historique, courbes et import des données passées.
- Lumière de la cave allumée / éteinte, commande de la clim ou du chauffage (mode et consigne), avec des limites de sécurité.
- Widget en lecture seule à intégrer (Jeedom, Home Assistant) : casiers, totaux et liste « à boire bientôt », avec un jeton secret facultatif.

### 🔒 Données, sécurité, vie privée
- Tout reste sur votre machine : pas de compte en ligne, pas de statistiques. Données dans un fichier JSON lisible sous `data/`.
- Mot de passe avec page de connexion, profil facultatif, cookies de session, protection CSRF, en-têtes de sécurité, limitation des tentatives, HTTPS imposé en option.
- Sauvegardes locales automatiques, copies chiffrées vers un partage Samba, sortie syslog.

### 📦 Installation
- Installateur Windows et ZIP portable (Node.js inclus), image Docker multi-architecture (amd64, arm64), pile Portainer, simple `node server.js`.
- Interface en français et en anglais ; licence AGPL-3.0 ; aucune dépendance npm ; tests automatisés.
