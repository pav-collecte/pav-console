/* Console PAV — kit de communication : TEXTES ET MODÈLES.
   C'est le seul fichier à changer pour ajuster le contenu (après la première campagne d'Albon, par exemple) :
   la mise en page est dans dessin.js, l'écran de la console dans communication.js.

   Chaque modèle reçoit « d », ce que les habitants de la commune voient vraiment (lu sur ses sites publics) :
     d.nom « Albon » · d.de « d’Albon » · d.lien adresse à ouvrir · d.court la même sans https://
     d.a(id) vrai si la commune a la fonction : alertes, actualites, agenda, signaler, salles, question, assistant, meteo, podium
     d.nomMeteo nom de la tuile météo dans cette commune
   Une ligne « condition && texte » disparaît donc toute seule quand la commune n'a pas la fonction. */

/* Photo d'en-tête proposée d'office. Sans photo : un fond aux couleurs de la commune. */
export const PHOTOS = { albon: "communication/photo-albon.jpg" };

const lignes = l => l.filter(Boolean).join("\n\n");
const mots = n => "#" + n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean).map(m => m[0].toUpperCase() + m.slice(1)).join("");

export const MODELES = [
  {
    id: "appli", nom: "L’appli pour tous", pour: "annoncer l’appli de la mairie à tous les habitants",
    possible: d => d.portail ? "" : "Cette commune n’a pas encore l’appli de la mairie.",
    lien: d => d.adresse,
    image: d => ({
      type: "telephone", titre: `La mairie ${d.de} dans votre poche`,
      fonctions: [
        d.a("alertes") && ["alerte", "Alertes de la commune"],
        d.a("actualites") && ["actualites", d.a("agenda") ? "Actualités et agenda" : "Actualités"],
        d.a("signaler") && ["signaler", "Signaler un problème"],
        d.a("salles") && ["salles", "Réserver une salle"],
        d.a("question") && ["question", "Poser une question"],
        d.a("meteo") && ["meteo", d.nomMeteo],
      ].filter(Boolean),
      pied: "Scannez avec votre téléphone", note: "Gratuit, sans compte, sans publicité",
    }),
    textes: d => [
      ["Facebook", lignes([
        `La mairie ${d.de} dans votre poche 📱`,
        "La commune a son appli. Elle est gratuite, sans compte et sans publicité.",
        d.a("alertes") && "⚠️ Voir les alertes de la commune : intempéries, route fermée, travaux. Elles s’affichent en haut de l’appli.",
        d.a("actualites") && (d.a("agenda") ? "📰 Lire les actualités et les prochains événements." : "📰 Lire les actualités de la commune."),
        d.a("signaler") && "📷 Signaler un problème : un dépôt sauvage, un lampadaire en panne, un trou dans la route. Une photo suffit, et vous suivez la réponse de la mairie dans l’appli.",
        d.a("salles") && "📅 Demander la réservation d’une salle communale.",
        d.a("question") && (d.a("assistant") ? "💬 Poser une question : l’assistant de la mairie répond jour et nuit." : "💬 Poser une question à la mairie."),
        d.a("meteo") && "♻️ Voir l’état des points de tri avant de vous déplacer.",
        `👉 Pour l’ouvrir : ${d.lien}`,
        "Vous lisez ce message sur un ordinateur ? Scannez le QR code de l’image avec votre téléphone.",
        "Partagez avec vos voisins !",
        d.a("signaler") && "En cas d’urgence, appelez le 112, pas l’appli.",
      ])],
      ["Premier commentaire Facebook", `Pour garder l’appli sur votre téléphone, ouvrez ${d.lien} puis touchez « Installer » en haut de la page. Sur iPhone, ouvrez la page dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».`],
      ["Instagram", lignes([
        `La mairie ${d.de} dans votre poche 📱`,
        [d.a("alertes") && "alertes", d.a("actualites") && "actualités", d.a("agenda") && "agenda", d.a("signaler") && "signalement d’un problème avec une photo", d.a("salles") && "demande de salle", d.a("question") && "questions à la mairie", d.a("meteo") && "état des points de tri"]
          .filter(Boolean).join(", ").replace(/^./, c => c.toUpperCase()) + " : tout est dans l’appli de la commune. Gratuite, sans compte, sans publicité.",
        `👉 Lien dans la bio : ${d.court}`, mots(d.nom),
      ])],
    ],
    rappels: d => [`Instagram : mettre ${d.lien} dans la bio, car un lien dans le texte n’y est pas cliquable.`],
  },
  {
    id: "referents", nom: "Appel aux référents de quartier", pour: "recruter des référents, environ une semaine après l’annonce de l’appli",
    possible: d => !d.portail ? "Cette commune n’a pas encore l’appli de la mairie." : d.a("referents") ? "" : "Les référents de quartier ne sont pas ouverts dans cette commune (onglet Appli mairie, Signalements).",
    lien: d => d.adresse + "?ouvrir=referent",
    image: d => ({
      type: "etapes", titre: "Devenez référent\nde votre quartier", embleme: "repere",
      etapes: [["signaler", "Signalez\nles incidents"], d.a("meteo") && ["meteo", "Photographiez\nles poubelles"], ["question", "Écrivez\nà la mairie"]].filter(Boolean),
      bas: d.a("podium") ? { type: "podium", titre: "Le challenge du mois", texte: "Chaque photo de poubelles rapporte des points.", note: "Exemple de podium" }
        : { type: "phrase", titre: "Vous connaissez votre quartier mieux que personne", texte: "Aidez la mairie à en prendre soin, quand vous voulez." },
      pied: "Scannez pour participer", note: "Un prénom suffit, l’accès est immédiat",
    }),
    textes: d => [
      ["Facebook", lignes([
        "Devenez référent de votre quartier 🙋",
        "Vous connaissez votre quartier mieux que personne. Aidez la mairie à en prendre soin, avec l’appli de la commune.",
        "📷 Signalez les incidents du quartier : route abîmée, lampadaire en panne, dépôt sauvage. Vous voyez aussi ceux déjà signalés près de chez vous, et vous dites s’ils sont toujours là ou réglés.",
        d.a("meteo") && "♻️ Photographiez les poubelles quand vous passez devant un point de tri : vos voisins savent si les bacs sont pleins, et la mairie voit où agir.",
        "💬 Écrivez directement à la mairie, dans une messagerie privée. Vous pouvez y joindre une photo.",
        `Pour commencer :\n1️⃣ Ouvrez ${d.lien}\n2️⃣ Donnez votre prénom et touchez « Devenir référent ». Votre accès s’ouvre tout de suite.\n3️⃣ Retrouvez vos boutons dans « Mes outils », en haut de l’appli.`,
        d.a("podium") && "🏆 Chaque photo de poubelles rapporte des points au challenge du mois, sous un pseudo et sa mascotte. Renard, castor ou loup : qui montera sur le podium ? Il repart à zéro chaque mois.",
        "Pas d’obligation ni d’horaire, et vous arrêtez quand vous voulez. Sur vos photos, évitez les personnes et les plaques d’immatriculation.",
        "Qui se lance dans votre quartier ?",
      ])],
      ["Premier commentaire Facebook", "Pensez à garder l’appli sur votre téléphone. Sur iPhone, copiez d’abord le code affiché après votre inscription : l’appli vous le demandera une seule fois."],
      ["Instagram", lignes([
        "Devenez référent de votre quartier 🙋",
        `Signalez les incidents du quartier${d.a("meteo") ? ", photographiez les poubelles quand vous passez devant un point de tri," : ""} et écrivez directement à la mairie dans une messagerie privée.${d.a("podium") ? " Chaque photo de poubelles rapporte des points au challenge du mois 🏆" : ""}`,
        "Un prénom suffit. 👉 Lien dans la bio.", mots(d.nom),
      ])],
    ],
    rappels: d => [
      d.modeTest && "Décocher « Mode test » des référents avant de publier (onglet Appli mairie, Signalements).",
      `Instagram : remplacer le lien de la bio par ${d.lien}`,
    ],
  },
  {
    id: "meteo", nom: "Météo des points de tri", pour: "annoncer la page publique des points de tri",
    possible: d => d.portail ? "Cette commune a l’appli de la mairie : c’est elle qu’il faut annoncer, la météo y est déjà."
      : !d.a("meteo") ? "La météo de cette commune n’a pas encore de point de tri vérifié." : "",
    lien: d => d.adresseMeteo,
    image: d => ({
      type: "etapes", titre: "Vos points de tri\nsont-ils pleins ?", embleme: "meteo",
      etapes: [["meteo", "Regardez avant\nde sortir"], ["repere", "Trouvez\nle bon point"], ["actualites", "Suivez l’état\ndes points"]],
      bas: { type: "lettres", titre: "Une note\nde A à E", texte: "De A, impeccable, à E, point noir." },
      pied: "Scannez avec votre téléphone", note: "Gratuit, sans compte, sans publicité",
    }),
    textes: d => [
      ["Facebook", lignes([
        `Les points de tri ${d.de} ont leur météo ♻️`,
        "Avant de sortir verre, papiers et emballages, regardez l’état du point de tri le plus proche.",
        "🅰️ Chaque point reçoit une note de A, impeccable, à E, point noir.",
        "📍 La page montre l’état de chaque point, d’après les photos prises sur place.",
        `👉 Pour la voir : ${d.lien}`,
        "C’est gratuit, sans compte et sans publicité. Partagez avec vos voisins !",
      ])],
      ["Instagram", lignes([
        `Les points de tri ${d.de} ont leur météo ♻️`,
        "Une note de A à E pour chaque point, d’après les photos prises sur place. Gratuit, sans compte, sans publicité.",
        "👉 Lien dans la bio.", mots(d.nom),
      ])],
    ],
    rappels: d => [
      !d.releves && "Aucun relevé publié dans cette commune : la page serait vide. Attendre les premières photos avant d’annoncer.",
      `Instagram : mettre ${d.lien} dans la bio.`,
    ],
  },
];

/* Rappel commun aux stories. */
export const RAPPEL_STORY = "Story : ajouter l’autocollant « Lien » dans la zone vide, en bas de l’image.";
