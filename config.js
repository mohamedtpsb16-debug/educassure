/* =====================================================================
   RÉGLAGES DU SITE EDUC'ASSURE
   ---------------------------------------------------------------------
   C'est le SEUL fichier à modifier pour mettre le site à jour.
   - Modifiez uniquement le texte entre guillemets "..." ou les true/false.
   - Gardez les virgules et les crochets à leur place.
   - Enregistrez : le site se met à jour automatiquement en 1 à 2 minutes.
   ===================================================================== */

window.EA_CONFIG = {

  /* ---------- 1. BANDEAU D'ANNONCE (tout en haut du site) ----------
     actif : true pour l'afficher, false pour le cacher.            */
  annonce: {
    actif: true,
    texte: "Langues, session de janvier 2027 : frais d'inscription offerts jusqu'au 31 décembre",
    lienTexte: "Je m'inscris",
    lien: "formations.html",
    // Le bandeau disparaît automatiquement après cette date (AAAA-MM-JJ). Laisser "" pour le garder.
    jusquau: "2026-12-31"
  },

  /* ---------- 2. SESSION DE LANGUES EN COURS D'INSCRIPTION ---------- */
  session: {
    nom: "janvier 2027",                 // affiché : « Session de janvier 2027 »
    rythme: "3 séances de 2 h par semaine",
    duree: "Session de 3 mois",
    // Fin des frais d'inscription offerts (format AAAA-MM-JJ). Laisser "" s'il n'y en a pas.
    inscriptionGratuiteJusquau: "2026-12-31",
    inscriptionGratuiteTexte: "jusqu'au 31 décembre"
  },

  /* ---------- 3. LANGUES OUVERTES ----------
     Pour ajouter une langue : copiez une ligne { ... }, collez-la
     en dessous et changez le texte. Pour en retirer une : supprimez sa ligne. */
  langues: [
    { nom: "Anglais",  code: "EN",     debut: "lundi 11 janvier 2027" },
    { nom: "Japonais", code: "日本語", debut: "mardi 12 janvier 2027" }
  ],

  // Afficher la carte « Bientôt, d'autres langues » : true ou false
  autresLanguesBientot: true,

  /* ---------- 4. DESTINATIONS PAR CONTINENT ----------
     [ code à 2 lettres, nom du pays, « étudier ... » ]
     La France reste toujours en dernier.                                  */
  destinations: {
    asie:     [["CN","Chine","en Chine"],["JP","Japon","au Japon"],["MY","Malaisie","en Malaisie"],["SG","Singapour","à Singapour"],["IN","Inde","en Inde"],["TR","Turquie","en Turquie"],["AE","Dubaï","à Dubaï"],["KR","Corée du Sud","en Corée du Sud"]],
    europe:   [["DE","Allemagne","en Allemagne"],["ES","Espagne","en Espagne"],["CH","Suisse","en Suisse"],["BE","Belgique","en Belgique"],["HU","Hongrie","en Hongrie"],["LU","Luxembourg","au Luxembourg"],["CY","Chypre","à Chypre"],["IT","Italie","en Italie"],["LT","Lituanie","en Lituanie"],["MT","Malte","à Malte"],["NL","Pays-Bas","aux Pays-Bas"],["FR","France","en France"]],
    amerique: [["CA","Canada","au Canada"]],
    afrique:  [["MA","Maroc","au Maroc"],["GH","Ghana","au Ghana"],["SN","Sénégal","au Sénégal"]]
  },

  /* ---------- 5. ESPACE ÉTUDIANT ----------
     Documents demandés aux candidats (ajouter / retirer des lignes).
     Les documents obligatoires doivent être déposés avant de pouvoir soumettre le dossier. */
  documentsObligatoires: [
    "Passeport",
    "CNIB (carte nationale d'identité)",
    "Acte de naissance",
    "Photo d'identité",
    "Diplômes et attestations",
    "Relevés de notes"
  ],
  // Documents à fournir ensuite : pas nécessaires pour soumettre le dossier, mais demandés pour la suite
  documentsFacultatifs: [
    "CV",
    "Lettre de motivation",
    "Lettres de recommandation",
    "Score d'anglais (IELTS, TOEFL, Duolingo…)",
    "Preuve de capacité financière (compte bloqué, relevé bancaire, attestation de prise en charge…)",
    "Autre document"
  ],
  // Assistance visa (visiteur, affaires…) : documents demandés
  documentsVisaObligatoires: [
    "Passeport",
    "CNIB (carte nationale d'identité)",
    "Photo d'identité"
  ],
  documentsVisaFacultatifs: [
    "Lettre d'invitation",
    "Relevés bancaires (3 à 6 derniers mois)",
    "Attestation de travail, de scolarité ou registre de commerce",
    "Réservations (billet d'avion, hôtel)",
    "Assurance voyage",
    "Ancien visa ou passeport",
    "Autre document"
  ],
  // Connexion à la base (ne pas modifier)
  supabaseUrl: "https://yxppsjymplvexqukhhac.supabase.co",
  supabaseKey: "sb_publishable_eNNNBBjJmIDlaIrzMaW3jw_fSu8W9lm",

  /* ---------- 6. RÉSEAUX SOCIAUX (laisser "" pour masquer un réseau) ---------- */
  reseaux: {
    facebook: "https://www.facebook.com/share/1FQstgabbT/",
    tiktok: "https://www.tiktok.com/@campuseducassure"
  },

  /* ---------- 7. CONTACTS ---------- */
  whatsapp: "22651634444",   // numéro WhatsApp, sans + ni espaces

  /* ---------- 8. MESURE D'AUDIENCE ---------- */
  // Mesure d'audience (Cloudflare Web Analytics, gratuite) ----
  // Coller ici le « token » donné par Cloudflare. Vide = pas de mesure.
  analyticsCloudflare: ""
};
