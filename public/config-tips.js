/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Info-bulles d'aide (survol de la souris) sur les champs de Configuration. Posées à l'ouverture de chaque onglet et à chaque rechargement de son contenu. */
(function () {
  const T = {
    /* Général */
    cfgLang: "Langue de l'interface. « Auto » suit la langue du navigateur (français ou anglais). Changer de langue recharge la page ; vos données ne sont jamais traduites.",
    cfgTheme: "Clair, sombre, ou automatique : l'application suit alors le réglage de votre appareil. Mémorisé dans ce navigateur.",
    cfgView: "Page affichée à l'ouverture de DomoCave : tableau de bord, vue des casiers ou tableau des bouteilles.",
    cfgBeep: "Émet un petit bip quand le scanner lit un code-barres, pratique quand on scanne sans regarder l'écran.",
    cfgDon: "Affiche ou masque le petit lien « Soutenir DomoCave » (don libre) en bas de page. Il reste visible dans Version et fichiers et dans l'aide.",
    cfgBase: "Adresse que le QR code de la carte des vins fait ouvrir aux invités, par exemple http://192.168.1.20:3000. Laissez vide pour utiliser l'adresse détectée automatiquement.",
    cfgReset: "Remet à zéro l'affichage de ce navigateur : colonnes du tableau, volets et tailles. Vos bouteilles ne sont pas touchées.",
    /* Tableau de bord */
    dcCols: "Nombre de colonnes de cartes du tableau de bord. « Automatique » s'adapte à la largeur de l'écran.",
    dcTop: "Nombre de lignes affichées dans les classements (régions, appellations, domaines…) avant « Afficher plus ».",
    dcCompact: "Réduit les espaces et la taille des textes pour voir plus de cartes à la fois.",
    dcReset: "Rétablit l'ordre et les cartes affichées d'origine.",
    /* Rétablir */
    fcReset: "Rétablit l'ordre et les blocs affichés d'origine dans la fiche d'un vin.",
    rsReset: "Rétablit les indicateurs affichés d'origine sur la vue Casiers.",
    /* Liste de course */
    scLevel: "Quelles appellations la liste propose d'abord : seulement les indispensables, ou aussi les importantes, ou tout.",
    scMin: "Nombre de bouteilles à partir duquel une appellation est considérée comme « couverte » (donc absente de la liste à acheter).",
    scLow: "Un indispensable dont il reste au plus ce nombre de bouteilles est signalé « à renforcer ». 0 : ne pas le signaler.",
    scFr: "Écarte les appellations étrangères de la liste à acheter et de l'exploration.",
    scAll: "Coche toutes les appellations proposées.",
    scAdd: "Ajoute une ligne pour votre propre incontournable (nom, mots-clés, catégorie, priorité).",
    scSave: "Enregistre ces réglages sur le serveur ; ils valent pour tous vos appareils.",
    scDef: "Revient aux réglages d'origine de la liste de course.",
    /* Données */
    bulkBtn: "Recherche sur le web les informations manquantes (appellation, cépages, période à boire…) pour toute la cave.",
    anoCfgOpen: "Cherche les erreurs et incohérences dans les fiches, sans IA ni internet, et propose de les corriger.",
    smbHost: "Adresse IP ou nom de votre serveur de fichiers, par exemple 192.168.1.180.",
    smbPort: "Port SMB du serveur de fichiers. Laissez 445 sauf configuration particulière.",
    smbShare: "Nom du dossier partagé sur le serveur de fichiers où envoyer les copies, sans « \\\\ » ni nom de serveur.",
    smbDir: "Sous-dossier du partage où ranger les copies. Facultatif : vide, elles vont à la racine du partage.",
    smbUser: "Compte du serveur de fichiers autorisé à écrire dans le partage.",
    smbPass: "Mot de passe de ce compte. Il est conservé sur le serveur, jamais renvoyé à l'écran et absent des sauvegardes.",
    smbDomain: "Domaine ou groupe de travail Windows. Facultatif, souvent vide sur un serveur domestique.",
    smbProto: "Version du protocole SMB. « Automatique » convient presque toujours ; SMB 1 seulement pour un très ancien serveur.",
    smbKeep: "Nombre de copies conservées sur le partage ; les plus anciennes sont supprimées au-delà.",
    smbEnc: "Chiffre les copies envoyées sur le serveur de fichiers (AES-256). Notez cette phrase : sans elle, les copies sont illisibles. Facultatif.",
    smbEncClear: "Les prochaines copies ne seront plus chiffrées. Les anciennes restent chiffrées.",
    smbAuto: "Envoie automatiquement une copie de la cave sur le serveur de fichiers chaque jour.",
    smbSave: "Enregistre les réglages du partage Samba.",
    smbTest: "Vérifie que le serveur arrive à se connecter au partage avec ces réglages.",
    smbNow: "Envoie tout de suite une copie de la cave sur le partage.",
    smbInstall: "Installe le client Samba nécessaire à l'envoi des copies, quand il est absent du serveur.",
    bkFile: "Choisissez un fichier de sauvegarde .json (téléchargé depuis DomoCave ou une ancienne version).",
    bkMerge: "Ajoute le contenu du fichier à la cave actuelle sans rien effacer.",
    bkReplace: "Efface la cave actuelle et la remplace entièrement par le fichier. Une copie de sécurité est conseillée avant.",
    cfgAuto: "Conserve sur le serveur une copie automatique de la cave par jour.",
    cfgKeep: "Nombre de copies quotidiennes gardées sur le serveur.",
    cfgCat: "Gère la base locale qui retient les codes-barres déjà identifiés pour éviter de les rechercher à nouveau.",
    cfgSplit: "Sépare le champ « région » et le champ « appellation » quand ils ont été saisis ensemble.",
    /* Benne */
    binQ: "Filtre la liste par nom, domaine, appellation ou millésime.",
    binScope: "Quels éléments vider : tout, seulement les fiches supprimées, ou seulement les bouteilles bues.",
    binAge: "Ne vider que ce qui est plus ancien que cette durée.",
    binEmpty: "Supprime définitivement les éléments choisis. Une confirmation est demandée ; cette action est irréversible.",
    /* Climat */
    domoProv: "Système domotique auquel DomoCave se connecte : Jeedom ou Home Assistant.",
    haUrl: "Adresse de Home Assistant, par exemple http://192.168.1.20:8123.",
    haToken: "Jeton d'accès longue durée (profil Home Assistant > Sécurité). Conservé sur le serveur, jamais renvoyé ni sauvegardé.",
    haTemp: "Nom de l'entité Home Assistant qui donne la température, par exemple sensor.cave_temperature.",
    haHum: "Nom de l'entité Home Assistant qui donne l'hygrométrie, par exemple sensor.cave_humidite.",
    jeeLOn: "Numéro (ID) de la commande Jeedom qui allume la lumière de la cave.",
    jeeLOff: "Numéro (ID) de la commande Jeedom qui éteint la lumière. Facultatif : sans elle, le bouton Éteindre n'apparaît pas.",
    jeeLSt: "Numéro (ID) de la commande Jeedom qui donne l'état de la lumière (0 ou 1). Facultatif : permet d'afficher Allumé / Éteint.",
    haLight: "Entité Home Assistant de la lumière ou de la prise de la cave, par exemple light.cave ou switch.cave.",
    lightAuto: "Éteint la lumière toute seule après ce délai, en minutes. 0 pour ne jamais l'éteindre automatiquement.",
    jeeHOn: "Numéro (ID) de la commande Jeedom qui met la clim ou le chauffage en marche.",
    jeeHOff: "Numéro (ID) de la commande Jeedom qui arrête la clim ou le chauffage.",
    jeeHSet: "Numéro (ID) de la commande Jeedom de type curseur qui règle la consigne de température.",
    jeeHSt: "Numéro (ID) de la commande Jeedom qui donne la consigne actuelle. Facultatif : permet de l'afficher.",
    haClim: "Entité Home Assistant de la clim ou du thermostat, par exemple climate.cave.",
    hvacMin: "Consigne la plus basse acceptée (°C). Protège d'une erreur de réglage.",
    hvacMax: "Consigne la plus haute acceptée (°C). Protège d'une erreur de réglage.",
    jeeUrl: "Adresse de votre Jeedom, par exemple http://192.168.1.30.",
    jeeKey: "Clé API de Jeedom (Réglages > Système > Configuration > API). Conservée sur le serveur.",
    jeeTemp: "Numéro (ID) de la commande Jeedom qui donne la température de la cave.",
    jeeHum: "Numéro (ID) de la commande Jeedom qui donne l'hygrométrie de la cave.",
    jeeTmin: "Borne basse de la température idéale (°C). En dessous, la mesure est signalée.",
    jeeTmax: "Borne haute de la température idéale (°C). Au-dessus, la mesure est signalée.",
    jeeHmin: "Borne basse de l'hygrométrie idéale (%).",
    jeeHmax: "Borne haute de l'hygrométrie idéale (%).",
    jeeOn: "Relève automatiquement température et hygrométrie à intervalle régulier.",
    jeeEvery: "Intervalle entre deux relevés automatiques, en minutes.",
    jeeTz: "Fuseau horaire de Jeedom, utilisé pour dater les mesures importées. À renseigner si les heures semblent décalées.",
    jeeSave: "Enregistre les réglages Jeedom.",
    jeeTest: "Vérifie que le serveur arrive à joindre Jeedom avec ces réglages.",
    jeeNow: "Fait un relevé tout de suite.",
    jeeDays: "Nombre de jours d'historique à récupérer depuis Jeedom.",
    jeeImp: "Importe l'historique de température et d'hygrométrie de Jeedom pour la période choisie.",
    /* Carte invité */
    mnTitle: "Titre affiché en haut de la carte des vins.",
    mnSub: "Ligne sous le titre. Facultatif.",
    mnGroup: "Comment les vins sont regroupés dans la liste : par couleur, appellation, région, pays ou pas du tout.",
    mnSort: "Ordre des vins à l'intérieur de chaque groupe.",
    mnIntro: "Message affiché sous le titre : mot de bienvenue, code Wi-Fi, consigne…",
    mnFooter: "Message affiché tout en bas de la carte.",
    mnSkin: "Style de la carte : celui d'origine ou celui que vous avez choisi pour l'application.",
    mnTheme: "Clair, sombre, ou automatique selon le téléphone de l'invité.",
    mnAccent: "Couleur des boutons et des repères de la carte.",
    mnAccentOff: "Reprend la couleur d'accent d'origine.",
    mnDrink: "Sur quels vins afficher la pastille « à boire ».",
    mnPickMax: "Nombre maximum de vins dans le bandeau « À boire en ce moment ».",
    mnSave: "Enregistre ces réglages ; ils s'appliquent à la carte ouverte par vos invités.",
    /* Widget */
    wView: "Contenu du widget : chiffres, casiers, ou les deux.",
    wMode: "Colore les bouteilles des casiers selon la couleur du vin ou selon sa maturité.",
    wTitle: "Titre affiché en haut du widget. Facultatif.",
    wTotal: "Affiche le nombre total de bouteilles.",
    wColors: "Affiche le nombre de bouteilles par couleur.",
    wDrink: "Affiche le nombre de vins à boire maintenant.",
    wSoon: "Affiche la liste des vins à boire en priorité.",
    wSoonMax: "Nombre maximum de vins dans cette liste.",
    wBtnCarte: "Ajoute un bouton qui ouvre la carte des vins.",
    wBtnApp: "Ajoute un bouton qui ouvre l'application.",
    wBtnMode: "Ajoute un bouton qui bascule entre couleur et maturité, utilisable directement depuis Jeedom.",
    wDetail: "Au toucher d'une bouteille du casier, affiche le détail du vin.",
    wTheme: "Couleur du texte : choisissez « clair » si le fond de votre tableau de bord est sombre, « sombre » s'il est clair.",
    wBg: "Fond du widget : transparent (celui de votre tableau de bord) ou uni.",
    wSize: "Taille des bouteilles dans les casiers.",
    wGap: "Espace entre les casiers.",
    wRefresh: "Fréquence de mise à jour du widget, en minutes.",
    wSave: "Enregistre les réglages du widget.",
    wBase: "Adresse de DomoCave vue depuis Jeedom ou Home Assistant, par exemple http://192.168.1.180:3000. Utilisée dans le code à copier.",
    wW: "Largeur du cadre du widget, en pixels.",
    wH: "Hauteur du cadre du widget, en pixels.",
    wCode: "Code à coller dans un widget « code » de Jeedom.",
    wCopy: "Copie le code dans le presse-papiers.",
    haCard: "Carte Lovelace à coller dans Home Assistant.",
    haCardCopy: "Copie la carte dans le presse-papiers.",
    haYaml: "Capteurs à ajouter à la configuration de Home Assistant.",
    haYamlCopy: "Copie les capteurs dans le presse-papiers.",
    /* IA */
    aiProvider: "Service utilisé pour la recherche automatique d'informations sur les vins. « Automatique » prend celui dont une clé est enregistrée.",
    aiGKey: "Clé API Gemini (Google AI Studio). Conservée sur le serveur, jamais réaffichée.",
    aiGClear: "Supprime la clé Gemini enregistrée.",
    aiGModel: "Nom du modèle Gemini à utiliser. Laissez la valeur proposée sauf besoin particulier.",
    aiGTest: "Vérifie que la clé et le modèle Gemini fonctionnent.",
    aiCKey: "Clé API Claude (console Anthropic). Conservée sur le serveur, jamais réaffichée.",
    aiCClear: "Supprime la clé Claude enregistrée.",
    aiCModel: "Nom du modèle Claude à utiliser. Laissez la valeur proposée sauf besoin particulier.",
    aiCTest: "Vérifie que la clé et le modèle Claude fonctionnent.",
    aiCopilot: "Adresse ouverte par le bouton Copilot quand on demande de l'aide à un assistant.",
    aiGWeb: "Adresse ouverte par le bouton Gemini quand on demande de l'aide à un assistant.",
    aiAssistant: "Assistant proposé en premier quand on lui soumet une question sur un vin.",
    aiSave: "Enregistre les réglages IA.",
    /* Profil et sécurité */
    profFile: "Photo affichée en haut de l'application. Facultatif.",
    profDel: "Retire la photo de profil.",
    profUser: "Nom d'utilisateur demandé à la connexion. Facultatif : sans identifiant, seul le mot de passe est demandé.",
    profCur: "Votre mot de passe actuel, demandé pour changer l'identifiant.",
    profSave: "Enregistre l'identifiant.",
    secHttps: "Refuse la connexion tant que la page n'est pas ouverte en HTTPS. Ne l'activez que si vous accédez bien à DomoCave en HTTPS, sinon vous ne pourrez plus vous connecter.",
    secTokNew: "Génère un jeton à ajouter à l'adresse du widget pour que seuls ceux qui le connaissent puissent l'afficher.",
    secTokDel: "Retire le jeton : le widget redevient accessible sans lui.",
    secRevoke: "Déconnecte tous les autres appareils et navigateurs ; celui-ci reste connecté.",
    pwCur: "Votre mot de passe actuel.",
    pwNew: "10 caractères au minimum ; une phrase convient très bien.",
    pwNew2: "Retapez le nouveau mot de passe pour confirmer.",
    pwSave: "Enregistre le mot de passe.",
    pwRemove: "Supprime le mot de passe : l'application devient accessible sans connexion sur votre réseau.",
    /* Diagnostic */
    sysOn: "Envoie chaque ligne du journal de DomoCave vers un serveur syslog (Synology, rsyslog, Graylog…).",
    sysHost: "Adresse IP ou nom du serveur syslog.",
    sysPort: "Port du serveur syslog, 514 en général.",
    sysProto: "UDP est le plus courant ; TCP si votre serveur l'exige.",
    sysFmt: "Format des messages : RFC 5424 (moderne) ou RFC 3164 (BSD, ancien). Choisissez selon votre serveur.",
    sysLevel: "Niveau minimum envoyé : les messages moins importants ne sont pas transmis.",
    sysFac: "Catégorie (facility) syslog des messages, utile pour les trier côté serveur.",
    sysApp: "Nom sous lequel DomoCave se présente dans les journaux.",
    sysSave: "Enregistre les réglages syslog.",
    sysTest: "Envoie un message de test au serveur syslog.",
    cfgLogLevel: "Quantité de détails écrits dans le journal. « Détaillé » aide à comprendre un problème mais devient volumineux.",
    logLevel: "Filtre l'affichage du journal ci-dessous, sans modifier ce qui est enregistré.",
    logRefresh: "Recharge le journal.",
    logCopy: "Copie le journal pour le joindre à une demande d'aide."
  };
  const PANEL = {                       // repères communs aux listes de cases à cocher
    dash: "Cochez pour afficher cette carte sur le tableau de bord ; utilisez ▲ ▼ pour changer son ordre.",
    fiche: "Cochez pour afficher ce bloc dans la fiche d'un vin ; utilisez ▲ ▼ pour changer son ordre.",
    rstat: "Cochez pour afficher cet indicateur sur la vue Casiers ; utilisez ▲ ▼ pour changer son ordre.",
    shop: "Décochez pour ne jamais proposer cette ligne dans la liste de course.",
    menu: "Cochez pour afficher cet élément sur la carte des vins de vos invités ; décochez pour le masquer."
  };
  const SIZE = { dash: "Largeur de cette carte : normale ou pleine largeur." };
  const set = (el, t) => { if (!el || el.title) return; el.title = t; const l = el.closest('label'); if (l && !l.title) l.title = t; };
  function apply(sec) {
    const p = sec.dataset.panel;
    sec.querySelectorAll('input,select,textarea,button').forEach(e => {
      if (e.title) return;
      const id = e.id;
      if (id && T[id]) return set(e, T[id]);
      const tx = (e.textContent || '').trim();
      if (e.tagName === 'BUTTON') {
        if (tx === '▲') return set(e, 'Monter');
        if (tx === '▼') return set(e, 'Descendre');
        return;
      }
      if (e.tagName === 'SELECT' && SIZE[p] && !id) return set(e, SIZE[p]);
      if (e.type === 'checkbox' && PANEL[p]) set(e, PANEL[p]);
    });
  }
  const dlg = document.getElementById('cfgDialog'); if (!dlg) return;
  const run = () => dlg.querySelectorAll('[data-panel]').forEach(apply);
  new MutationObserver(run).observe(dlg, { childList: true, subtree: true });
  run();
})();
