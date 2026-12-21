/* Profil client Educ'Assure : champs demandés selon le type de projet (études, bourse, travail).
   Utilisé par l'espace client (formulaire) et l'espace agence (lecture). */
(function(){
  var NIV = ["Aucun", "Débutant", "Intermédiaire", "Courant"];
  var DIPL = ["BEPC", "Baccalauréat", "BTS / DUT / BTS d'État", "Licence", "Master", "Doctorat", "CAP / BEP", "Autre"];

  var PERSO = { t: "Informations personnelles", f: [
    { k: "date_naissance", l: "Date de naissance", type: "date", req: 1 },
    { k: "sexe", l: "Sexe", type: "select", o: ["Femme", "Homme"], req: 1 },
    { k: "nationalite", l: "Nationalité", req: 1, ph: "Ex. : burkinabè" },
    { k: "ville", l: "Ville et pays de résidence", req: 1, ph: "Ex. : Ouagadougou, Burkina Faso" },
    { k: "situation", l: "Situation actuelle", type: "select", o: ["Élève", "Étudiant(e)", "Salarié(e)", "Indépendant(e)", "Sans emploi"], req: 1 }
  ]};
  var PASS = { t: "Passeport", f: [
    { k: "passeport", l: "Avez-vous un passeport ?", type: "select", o: ["Oui, valide", "Oui, mais expiré ou bientôt expiré", "Demande en cours", "Non"], req: 1 },
    { k: "passeport_exp", l: "Date d'expiration du passeport", type: "date", h: "Si vous en avez un." }
  ]};
  var URG = { t: "Personne à contacter", f: [
    { k: "contact_nom", l: "Nom et prénom", req: 1, ph: "Parent, tuteur ou proche" },
    { k: "contact_lien", l: "Lien avec vous", type: "select", o: ["Père", "Mère", "Tuteur / tutrice", "Conjoint(e)", "Frère / sœur", "Autre"], req: 1 },
    { k: "contact_tel", l: "Téléphone", type: "tel", req: 1, ph: "Ex. : +226 70 00 00 00" }
  ]};
  var ECOLE = { t: "Parcours scolaire", f: [
    { k: "diplome", l: "Dernier diplôme obtenu", type: "select", o: DIPL, req: 1 },
    { k: "serie", l: "Série ou filière", req: 1, ph: "Ex. : Bac D, Licence en gestion" },
    { k: "annee_diplome", l: "Année d'obtention", type: "number", req: 1, ph: "Ex. : 2025" },
    { k: "moyenne", l: "Moyenne ou mention", ph: "Ex. : 13,5/20 ou Assez bien" },
    { k: "etablissement", l: "Établissement fréquenté", ph: "Lycée ou université" }
  ]};
  function projet(bourse){ return { t: bourse ? "Projet de bourse" : "Projet d'études", f: [
    { k: "niveau_vise", l: "Niveau visé", type: "select", o: ["Licence (Bachelor)", "Master", "Doctorat", "Année de langue / préparatoire", "Formation professionnelle"], req: 1 },
    { k: "domaine", l: "Domaine d'études souhaité", req: 1, ph: "Ex. : informatique, médecine, gestion" },
    { k: "rentree", l: "Rentrée souhaitée", req: 1, ph: "Ex. : septembre " + (new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear()) },
    { k: "anglais", l: "Niveau d'anglais", type: "select", o: NIV.concat(["Test passé (IELTS, TOEFL, Duolingo…)"]), req: 1 }
  ].concat(bourse ? [
    { k: "bourses", l: "Bourses qui vous intéressent", ph: "Ex. : Türkiye Burslari, CSC (Chine)…" },
    { k: "sejour_avant", l: "Avez-vous déjà étudié à l'étranger ?", type: "select", o: ["Non", "Oui"] }
  ] : [
    { k: "budget", l: "Budget annuel envisagé (scolarité + vie)", type: "select", o: ["Moins de 2 millions FCFA", "2 à 4 millions FCFA", "4 à 7 millions FCFA", "Plus de 7 millions FCFA", "Je ne sais pas encore"], req: 1 },
    { k: "financement", l: "Qui finance les études ?", type: "select", o: ["Mes parents", "Moi-même", "Un tuteur / un proche", "Une bourse", "Autre"], req: 1 }
  ])}; }
  var PRO = { t: "Parcours professionnel", f: [
    { k: "diplome", l: "Diplôme le plus élevé", type: "select", o: DIPL, req: 1 },
    { k: "serie", l: "Spécialité du diplôme", req: 1, ph: "Ex. : BTS génie civil, diplôme d'infirmier" },
    { k: "secteur", l: "Secteur visé", type: "select", o: ["Santé", "BTP", "Hôtellerie et restauration", "Transport et logistique", "Technique et ingénierie", "Autre"], req: 1 },
    { k: "metier", l: "Métier exercé ou visé", req: 1, ph: "Ex. : aide-soignant, maçon, chauffeur poids lourd" },
    { k: "experience", l: "Expérience dans ce métier", type: "select", o: ["Aucune (jeune diplômé)", "Moins d'un an", "1 à 2 ans", "3 à 5 ans", "Plus de 5 ans"], req: 1 },
    { k: "emploi_actuel", l: "Emploi actuel", ph: "Poste et employeur, si vous travaillez" },
    { k: "permis", l: "Permis de conduire", type: "select", o: ["Non", "Oui, catégorie B", "Oui, poids lourd (C, D ou E)"] }
  ]};
  var LANG = { t: "Langues", f: [
    { k: "francais", l: "Français", type: "select", o: NIV, req: 1 },
    { k: "anglais", l: "Anglais", type: "select", o: NIV, req: 1 },
    { k: "allemand", l: "Allemand", type: "select", o: NIV.concat(["Certificat (Goethe, TELC, ÖSD…)"]), h: "Important pour l'Allemagne." }
  ]};
  var DISPO = { t: "Disponibilité", f: [
    { k: "dispo", l: "Quand pouvez-vous partir ?", type: "select", o: ["Dès que possible", "Dans 3 à 6 mois", "Dans 6 à 12 mois", "Plus tard"], req: 1 }
  ]};
  var FIN = { t: "Pour finir", f: [
    { k: "source", l: "Comment avez-vous connu Educ'Assure ?", type: "select", o: ["Facebook", "TikTok", "Instagram", "WhatsApp", "Lycée ou établissement partenaire", "Bouche-à-oreille", "Passage devant l'agence", "Autre"] },
    { k: "remarques", l: "Autre chose à nous dire ?", type: "textarea", ph: "Précisions sur votre projet, contraintes, questions…" }
  ]};

  var VOYAGE = { t: "Projet de voyage", f: [
    { k: "type_visa", l: "Type de visa", type: "select", o: ["Visite familiale ou privée", "Tourisme", "Affaires", "Conférence ou événement", "Soins médicaux", "Transit", "Autre"], req: 1 },
    { k: "pays_voyage", l: "Pays à visiter", req: 1, ph: "Ex. : France, Canada, Émirats arabes unis" },
    { k: "motif", l: "Motif du voyage", req: 1, ph: "Ex. : mariage d'un proche, salon professionnel" },
    { k: "date_depart", l: "Date de départ prévue", type: "date", req: 1 },
    { k: "duree", l: "Durée du séjour", type: "select", o: ["Moins d'une semaine", "1 à 2 semaines", "2 à 4 semaines", "1 à 3 mois", "Plus de 3 mois"], req: 1 },
    { k: "hebergement", l: "Hébergement sur place", type: "select", o: ["Chez un proche (invitation)", "Hôtel", "Pris en charge par l'organisateur", "Je ne sais pas encore"], req: 1 }
  ]};
  var SITU = { t: "Situation et financement", f: [
    { k: "activite", l: "Profession ou activité", req: 1, ph: "Ex. : commerçant, enseignant, étudiant" },
    { k: "employeur", l: "Employeur ou entreprise", ph: "Si vous travaillez" },
    { k: "financement", l: "Qui finance le voyage ?", type: "select", o: ["Moi-même", "La personne qui m'invite", "Mon employeur", "Un proche", "Autre"], req: 1 },
    { k: "voyages", l: "Avez-vous déjà voyagé hors d'Afrique de l'Ouest ?", type: "select", o: ["Non", "Oui, avec un visa", "Oui, sans visa"], req: 1 },
    { k: "refus", l: "Avez-vous déjà eu un refus de visa ?", type: "select", o: ["Non", "Oui"], req: 1, h: "Ce n'est pas bloquant : cela nous aide à mieux préparer le dossier." }
  ]};

  function sections(type){
    if (type === "visa") return [PERSO, PASS, VOYAGE, SITU, URG, FIN];
    if (type === "travail") return [PERSO, PASS, PRO, LANG, DISPO, URG, FIN];
    return [PERSO, PASS, ECOLE, projet(type === "bourse"), URG, FIN];
  }
  function completion(details, type){
    details = details || {};
    var req = [], miss = [];
    sections(type).forEach(function(s){ s.f.forEach(function(x){ if (x.req) { req.push(x); if (!String(details[x.k] || "").trim()) miss.push(x.l); } }); });
    return { pct: req.length ? Math.round((req.length - miss.length) / req.length * 100) : 100, missing: miss, done: !miss.length };
  }
  function e(t){ return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }
  // Champ de formulaire (partagé espace client / espace agence)
  function field(x, val, pre){
    var id = (pre || "pf_") + x.k, v = e(val || ""), req = x.req ? " required" : "";
    var lab = '<span>'+e(x.l)+(x.req ? '' : ' <small>facultatif</small>')+'</span>'+(x.h ? '<small>'+e(x.h)+'</small>' : '');
    var inp;
    if (x.type === "select") inp = '<select id="'+id+'" name="'+x.k+'"'+req+'><option value="">Choisir…</option>'+x.o.map(function(o){ return '<option'+(o===val?' selected':'')+'>'+e(o)+'</option>'; }).join("")+'</select>';
    else if (x.type === "textarea") inp = '<textarea id="'+id+'" name="'+x.k+'" rows="3" maxlength="1000" placeholder="'+e(x.ph||"")+'">'+v+'</textarea>';
    else inp = '<input id="'+id+'" name="'+x.k+'" type="'+(x.type==="number"?"text":(x.type||"text"))+'"'+(x.type==="number"?' inputmode="numeric" maxlength="4"':' maxlength="160"')+' value="'+v+'" placeholder="'+e(x.ph||"")+'"'+req+'>';
    return '<label for="'+id+'"'+(x.type==="textarea"?' class="cs-wide"':'')+'>'+lab+inp+'</label>';
  }
  // Validité du passeport : la plupart des ambassades exigent un passeport valable pendant tout le séjour (souvent + 6 mois)
  function passeport(det){
    det = det || {};
    var v = String(det.passeport || ""), raw = det.passeport_exp, d = raw ? new Date(raw + "T12:00:00") : null;
    if (/^Non$|Demande en cours/.test(v)) return null;
    if (d && !isNaN(d)) {
      var now = new Date(), lim = new Date(); lim.setMonth(lim.getMonth() + 12);
      if (d < now) return { k: "expire", d: d };
      if (d < lim) return { k: "bientot", d: d };
      return null;
    }
    if (/expiré/.test(v)) return { k: "bientot", d: null };
    return null;
  }
  window.EA_PROFIL = { sections: sections, completion: completion, field: field, passeport: passeport };
})();

/* Fenêtre de confirmation intégrée au site (remplace confirm/prompt, bloqués par certains navigateurs).
   EA_ASK({ titre, texte, champ: { valeur, aide, suggestions:[…] }, ok, danger }) → Promise<{ ok, valeur }> */
(function(){
  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  window.EA_ASK = function(o){
    return new Promise(function(res){
      var w = document.createElement("div"); w.className = "ea-ask"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
      var f = o.champ;
      w.innerHTML = '<div class="ea-ask-box"><h3>' + esc(o.titre) + '</h3>' + (o.texte ? '<p>' + esc(o.texte) + '</p>' : '') +
        (f ? (f.suggestions ? '<div class="ea-ask-sug">' + f.suggestions.map(function(s){ return '<button type="button">' + esc(s) + '</button>'; }).join("") + '</div>' : '') +
          '<label>' + esc(f.aide || "") + '<textarea rows="3" maxlength="500">' + esc(f.valeur || "") + '</textarea></label>' : '') +
        '<div class="ea-ask-act"><button type="button" class="btn btn-line" data-no>Annuler</button><button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-t') + '" data-yes>' + esc(o.ok || "Confirmer") + '</button></div></div>';
      document.body.appendChild(w);
      var ta = w.querySelector("textarea");
      w.querySelectorAll(".ea-ask-sug button").forEach(function(b){ b.onclick = function(){ ta.value = b.textContent; ta.focus(); }; });
      function close(ok){ var v = ta ? ta.value.trim() : ""; w.remove(); document.removeEventListener("keydown", key); res({ ok: ok, valeur: v }); }
      function key(e){ if (e.key === "Escape") close(false); }
      document.addEventListener("keydown", key);
      w.querySelector("[data-no]").onclick = function(){ close(false); };
      w.querySelector("[data-yes]").onclick = function(){ close(true); };
      w.addEventListener("click", function(e){ if (e.target === w) close(false); });
      setTimeout(function(){ (ta || w.querySelector("[data-yes]")).focus(); }, 30);
    });
  };
})();
