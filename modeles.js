/* Messages types de l'espace agence.
   Chaque modèle : g = groupe affiché, l = libellé, t = types de dossier concernés (absent = tous),
   s = étape à sélectionner (nombre, ou { visa: x, autre: y }), m = message envoyé au client.
   {prenom} est remplacé par le prénom du client. Le message reste modifiable avant l'envoi. */
(function(){
  var E = ["etudes"], B = ["bourse"], T = ["travail"], V = ["visa"], EBT = ["etudes", "bourse", "travail"];
  var WA = "+226 51 63 44 44";
  window.EA_MODELES = [
    // Étude du dossier (tous)
    { g: "Étude du dossier", l: "Dossier complet, étude en cours", s: 3, m: "Votre dossier est complet. Notre équipe l'étudie et revient vers vous très vite avec la suite." },
    { g: "Étude du dossier", l: "Documents manquants ou à refaire", s: 3, m: "Pour avancer, il nous manque des pièces. Consultez l'onglet Documents de votre espace (les documents à refaire y sont indiqués), puis déposez-les." },
    { g: "Étude du dossier", l: "Rendez-vous à l'agence", s: 3, m: "Nous souhaitons faire le point avec vous à l'agence (Kalgondé). Écrivez-nous sur WhatsApp au " + WA + " pour fixer un rendez-vous." },

    // Études
    { g: "Candidature et admission", t: E, l: "Candidature envoyée", s: 4, m: "Votre candidature a été envoyée à l'établissement. La réponse prend en général quelques semaines : nous vous prévenons dès qu'elle arrive." },
    { g: "Candidature et admission", t: E, l: "L'établissement demande une pièce", s: 4, m: "L'établissement demande une pièce complémentaire. Nous vous contactons pour la préparer ensemble." },
    { g: "Candidature et admission", t: E, l: "Admission acceptée", s: 5, m: "Félicitations {prenom} ! Votre admission est acceptée. Prochaine étape : l'inscription auprès de l'établissement, puis les démarches de visa." },
    { g: "Candidature et admission", t: E, l: "Admission sur liste d'attente", s: 4, m: "Votre candidature est sur liste d'attente. Nous suivons la situation de près et vous prévenons dès qu'une place se libère." },
    { g: "Candidature et admission", t: E, l: "Admission reportée (rentrée suivante)", s: 5, m: "Votre admission est acceptée pour une rentrée ultérieure. Nous faisons le point avec vous sur le calendrier et la suite des démarches." },
    { g: "Candidature et admission", t: E, l: "Admission refusée (autre établissement)", s: 4, m: "Votre candidature n'a pas été retenue par cet établissement. Ce n'est pas la fin du projet : nous vous proposons d'autres établissements adaptés à votre profil. Écrivez-nous pour en parler." },
    { g: "Candidature et admission", t: E, l: "Inscription confirmée", s: 23, m: "Votre inscription est confirmée auprès de l'établissement. Nous préparons maintenant votre demande de visa." },

    // Bourses
    { g: "Bourse", t: B, l: "Programmes choisis", s: 14, m: "Nous avons retenu avec vous les programmes de bourse qui correspondent le mieux à votre profil. L'accompagnement pour les candidatures peut commencer." },
    { g: "Bourse", t: B, l: "Candidatures en préparation", s: 15, m: "Nous préparons vos candidatures (lettres de motivation, CV, traductions). Restez joignable : nous aurons besoin de vous pour certaines informations." },
    { g: "Bourse", t: B, l: "Candidatures déposées", s: 4, m: "Vos candidatures de bourse sont déposées. Les résultats de présélection prennent souvent plusieurs semaines, parfois quelques mois : nous vous tenons informé(e)." },
    { g: "Bourse", t: B, l: "Présélection obtenue", s: 18, m: "Bonne nouvelle {prenom} : vous êtes présélectionné(e) ! Nous vous préparons maintenant pour la suite (entretien et/ou épreuves écrites)." },
    { g: "Bourse", t: B, l: "Non présélectionné (autres candidatures en cours)", s: 4, m: "Votre candidature n'a pas été présélectionnée pour ce programme. Vos autres candidatures restent en cours : nous vous informons dès que nous avons des nouvelles." },
    { g: "Bourse", t: B, l: "Convocation à l'entretien ou aux épreuves", s: 19, m: "Vous êtes convoqué(e) pour l'entretien et/ou les épreuves. Nous organisons des séances de préparation : écrivez-nous pour fixer les dates." },
    { g: "Bourse", t: B, l: "Liste de réserve", s: 19, m: "Vous êtes sur la liste de réserve. Nous suivons les résultats définitifs et vous informons dès qu'ils sont publiés." },
    { g: "Bourse", t: B, l: "Bourse obtenue", s: 21, m: "Félicitations {prenom}, la bourse vous est attribuée ! Nous vous accompagnons maintenant pour l'inscription et le visa." },
    { g: "Bourse", t: B, l: "Bourse non obtenue (clôture)", s: 13, m: "La bourse n'a pas été attribuée cette fois. Merci pour votre confiance et votre travail. Nous restons disponibles pour préparer une nouvelle candidature ou étudier d'autres options." },

    // Travail
    { g: "Contrat de travail", t: T, l: "Profil en préparation", s: 16, m: "Nous préparons votre profil : CV au format du pays, traductions et, si nécessaire, reconnaissance de vos diplômes." },
    { g: "Contrat de travail", t: T, l: "Candidature transmise aux employeurs", s: 4, m: "Votre candidature a été transmise à des employeurs. Nous vous prévenons dès qu'un employeur souhaite vous rencontrer." },
    { g: "Contrat de travail", t: T, l: "Entretien prévu", s: 20, m: "Un employeur souhaite vous rencontrer en entretien. Nous vous contactons pour la date et pour vous y préparer." },
    { g: "Contrat de travail", t: T, l: "Candidature non retenue par l'employeur", s: 4, m: "Cet employeur n'a pas retenu votre candidature. Votre profil reste proposé à d'autres employeurs : nous continuons les démarches." },
    { g: "Contrat de travail", t: T, l: "Contrat proposé", s: 9, m: "Félicitations {prenom} ! Un employeur vous propose un contrat de travail. Nous vous accompagnons pour la signature et les démarches." },
    { g: "Contrat de travail", t: T, l: "Autorisation de travail demandée", s: 22, m: "L'employeur a lancé la demande d'autorisation de travail. Les délais varient selon le pays : nous suivons le dossier pour vous." },
    { g: "Contrat de travail", t: T, l: "Autorisation de travail accordée", s: 6, m: "L'autorisation de travail est accordée. Nous préparons maintenant votre demande de visa." },
    { g: "Contrat de travail", t: T, l: "Autorisation de travail refusée", s: 22, m: "L'autorisation de travail n'a pas été accordée. Nous faisons le point avec l'employeur pour voir les possibilités et revenons vers vous." },

    // Visa (tous les types)
    { g: "Visa", l: "Demande de visa en préparation", s: { visa: 10, autre: 6 }, m: "Nous préparons votre demande de visa : formulaire et pièces justificatives. Nous vous indiquerons les documents à compléter si besoin." },
    { g: "Visa", l: "Rendez-vous fixé", s: { visa: 11, autre: 6 }, m: "Votre rendez-vous pour le dépôt de la demande de visa est fixé. Nous vous envoyons la date, le lieu et la liste des documents à apporter." },
    { g: "Visa", l: "Demande déposée, en attente de réponse", s: { visa: 12, autre: 6 }, m: "Votre demande de visa est déposée. Le délai de réponse dépend de l'ambassade : nous vous prévenons dès qu'elle arrive." },
    { g: "Visa", l: "Pièces complémentaires demandées", s: { visa: 12, autre: 6 }, m: "L'ambassade demande des pièces complémentaires. Nous vous contactons pour les préparer rapidement." },
    { g: "Visa", l: "Réponse retardée", s: { visa: 12, autre: 6 }, m: "La réponse de l'ambassade prend plus de temps que prévu. Nous suivons la situation et vous prévenons dès qu'elle arrive." },
    { g: "Visa", l: "Visa accordé", s: 7, m: "Félicitations {prenom}, votre visa est accordé ! Nous préparons ensemble votre départ : billet, logement et conseils pour l'arrivée." },
    { g: "Visa", l: "Visa refusé (clôture)", s: 13, m: "Votre demande de visa a été refusée et vous avez choisi de ne pas poursuivre. Nous clôturons votre dossier ; nous restons disponibles pour une nouvelle demande plus tard." },
    { g: "Visa", l: "Visa refusé (recours ou nouvelle demande)", s: { visa: 12, autre: 6 }, m: "Votre demande de visa a été refusée. Nous étudions avec vous la lettre de refus pour voir s'il est possible de faire un recours ou de déposer une nouvelle demande." },

    // Départ et clôture
    { g: "Départ et clôture", l: "Prêt pour le départ", s: 7, m: "Tout est prêt pour votre départ ! Nous vous souhaitons un excellent voyage. Pensez à nous donner des nouvelles à votre arrivée." },
    { g: "Départ et clôture", l: "Accompagnement terminé", s: 13, m: "Votre dossier est clôturé : notre accompagnement est terminé. Merci pour votre confiance et bonne réussite, {prenom} !" },
    { g: "Départ et clôture", l: "Clôturé à la demande du client", s: 13, m: "À votre demande, votre dossier est clôturé. Vous pouvez revenir vers nous à tout moment pour un nouveau projet." },
    { g: "Départ et clôture", l: "Clôturé sans nouvelles du client", s: 13, m: "Faute de nouvelles de votre part, nous clôturons votre dossier. Pour le reprendre, écrivez-nous sur WhatsApp au " + WA + "." }
  ];
})();
