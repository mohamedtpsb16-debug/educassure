/* Espace agence Educ'Assure : gestion des dossiers */
window.addEventListener("DOMContentLoaded", function(){
  var root = document.getElementById("admin");
  if (!root) return;
  var CFG = window.EA_CONFIG || {};
  var sb = window.EA_SB || supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
  var REDIRECT = location.href.split("#")[0].split("?")[0];

  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function svg(n,s){ return '<svg width="'+(s||18)+'" height="'+(s||18)+'"><use href="#i-'+n+'"/></svg>'; }
  function fdate(d, time){ try { var o = {day:"numeric",month:"short",year:"numeric"}; if (time){ o.hour="2-digit"; o.minute="2-digit"; } return new Date(d).toLocaleDateString("fr-FR",o); } catch(e){ return ""; } }
  function fsize(b){ return b > 1048576 ? (b/1048576).toFixed(1)+" Mo" : Math.max(1,Math.round(b/1024))+" Ko"; }
  function alertBox(type, msg){ return '<div class="p-alert '+type+'">'+svg(type==="ok"?"check":"info",18)+'<span>'+msg+'</span></div>'; }
  function errFr(e){ var m = (e && e.message) || String(e); if (/Invalid login/i.test(m)) return "E-mail ou mot de passe incorrect."; if (/Failed to fetch|network/i.test(m)) return "Connexion impossible. Vérifiez votre connexion internet."; if (/[éèàç]|Renseignez|Réservé/.test(m)) return m; return "Erreur : " + m; }
  function waNum(p){ var d = String(p||"").replace(/\D/g,""); if (d.length === 8) d = "226" + d; if (d.indexOf("00") === 0) d = d.slice(2); return d; }
  var ST = { recu:["wait","À vérifier"], valide:["ok","Validé"], a_refaire:["redo","À refaire"] };

  /* ---------- Connexion ---------- */
  function loginView(notice){
    root.innerHTML = '<div class="p-card p-narrow"><span class="eyebrow">Espace agence</span><h2 style="margin:8px 0 6px">Connexion de l\'équipe</h2><p class="p-muted" style="margin-bottom:18px">Accès réservé aux membres d\'Educ\'Assure.</p><div id="lMsg">'+(notice||"")+'</div>' +
      '<form id="fL" class="p-form"><label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label><button class="btn btn-t" type="submit">Se connecter</button>' +
      '<button type="button" class="p-link" id="fg">Mot de passe oublié ?</button></form></div>';
    var f = document.getElementById("fL");
    f.addEventListener("submit", function(e){
      e.preventDefault();
      sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }).then(function(r){
        if (r.error) document.getElementById("lMsg").innerHTML = alertBox("err", errFr(r.error)); else start();
      });
    });
    document.getElementById("fg").onclick = function(){
      var em = f.email.value.trim(); if (!em) { document.getElementById("lMsg").innerHTML = alertBox("info","Saisissez d'abord votre e-mail ci-dessous."); return; }
      sb.auth.resetPasswordForEmail(em, { redirectTo: REDIRECT.replace(/agence\.html$/,"mon-espace.html") }).then(function(){ document.getElementById("lMsg").innerHTML = alertBox("ok","Si ce compte existe, un lien de réinitialisation a été envoyé."); });
    };
  }

  /* ---------- Données ---------- */
  var S = { steps:[], dossiers:[], docs:[], agents:[], relances:[], me:null, filter:{ q:"", step:"", todo:false, pay:false, mine:false }, tab:"dossiers" };
  function loadAll(){
    return Promise.all([
      sb.from("steps").select("*").order("position"),
      sb.from("dossiers").select("*, profiles!dossiers_student_id_fkey!inner(full_name,phone,email,role,partner_code,created_at,details,details_updated_at,details_updated_by)").eq("profiles.role","etudiant").order("updated_at",{ascending:false}),
      sb.from("documents").select("id,dossier_id,status,doc_type,file_name,source,size_bytes,archived_at"),
      sb.from("paiements").select("id,dossier_id,status,montant,created_at,confirmed_at").neq("status","annule"),
      sb.from("settings").select("frais_montant,frais_bourse_etude,frais_bourse_accomp,frais_visa,derniere_sauvegarde").single(),
      sb.from("profiles").select("id,full_name,email").eq("role","agence").order("full_name"),
      sb.from("relances").select("dossier_id,kind,sent_at").order("sent_at",{ascending:false}),
      sb.from("dossier_events").select("dossier_id,step_id,created_at").order("created_at"),
      sb.auth.getUser(),
      sb.from("notifications").select("id", { count: "exact", head: true }).eq("status","error").gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString())
    ]).then(function(r){
      for (var i=0;i<r.length;i++) if (r[i].error) throw r[i].error;
      S.steps = r[0].data; S.dossiers = r[1].data; S.docs = r[2].data; S.pays = r[3].data; S.fees = r[4].data || {};
      S.agents = r[5].data || []; S.relances = r[6].data || []; S.events = r[7].data || []; S.me = r[8].data && r[8].data.user ? r[8].data.user.id : null; S.mailErr = r[9].count || 0;
    });
  }
  // Numéro de l'étape dans le parcours du type de dossier (1, 2, 3…)
  function stepPos(id, tp){ tp = tp || "etudes"; var l = S.steps.filter(function(x){ return !x.types || x.types.indexOf(tp) > -1 || x.id === id; }); for (var i = 0; i < l.length; i++) if (l[i].id === id) return i + 1; return ""; }
  function agentNom(id){ var a = S.agents.filter(function(x){ return x.id === id; })[0]; return a ? (a.full_name || a.email || "Agent") : ""; }
  function prenomAgent(id){ var n = agentNom(id); return n ? n.split(/\s+/).slice(-1)[0] : ""; }
  function par(id){ var n = agentNom(id); return n ? ' <span class="a-by">par '+esc(n)+'</span>' : ""; }
  function fcfa(n){ return String(n||0).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  var PAY = { en_attente:["wait","En attente"], declare:["redo","Déclaré"], confirme:["ok","Payé"], annule:["none","Annulé"] };
  function payState(did){ var l = S.pays.filter(function(x){ return x.dossier_id === did; });
    if (l.some(function(x){ return x.status === "declare"; })) return ["redo","Paiement déclaré"];
    if (l.some(function(x){ return x.status === "en_attente"; })) return ["wait","Paiement en attente"];
    return null; }
  function stepLabel(id){ var s = S.steps.filter(function(x){ return x.id === id; })[0]; return s ? s.label : ""; }
  function todoCount(did){ return S.docs.filter(function(d){ return d.dossier_id === did && d.status === "recu"; }).length; }

  /* ---------- Tableau de bord ---------- */
  function shell(){
    root.innerHTML =
      '<div class="p-top"><div><span class="eyebrow">Espace agence</span><h1>Suivi des dossiers</h1></div><div class="p-top-act">' +
      '<div class="a-tabs"><button data-tab="dossiers">Dossiers</button><button data-tab="stats">Tableau de bord</button><button data-tab="annonces">Annonces</button><button data-tab="formations">Formations</button><button data-tab="reglages">Réglages</button><button data-tab="equipe">Équipe</button></div>' +
      '<button class="btn btn-line" id="out">Se déconnecter</button></div></div><div id="aBody"></div>';
    root.querySelectorAll(".a-tabs button").forEach(function(b){ b.onclick = function(){ S.tab = b.dataset.tab; render(); }; });
    document.getElementById("out").onclick = function(){ sb.auth.signOut().then(function(){ loginView(); }); };
  }
  // Sauvegarde : tous les dossiers (et le profil des clients) dans un fichier lisible par Excel
  function exportDossiers(btn){
    var old = btn.innerHTML; btn.disabled = true; btn.textContent = "Préparation…";
    sb.from("paiements").select("dossier_id,libelle,montant,status").neq("status","annule").then(function(r){
      btn.disabled = false; btn.innerHTML = old;
      if (r.error) return alert("Export impossible : " + r.error.message);
      var pays = r.data || [], P = window.EA_PROFIL;
      var TYPES = { etudes: "Études", bourse: "Bourse", travail: "Travail", visa: "Visa" };
      var fields = [], seen = {};
      ["etudes","bourse","travail","visa"].forEach(function(t){ if (P) P.sections(t).forEach(function(sec){ sec.f.forEach(function(x){ if (!seen[x.k]) { seen[x.k] = 1; fields.push(x); } }); }); });
      var head = ["N° dossier","Nom","E-mail","Téléphone","Type","Destination","Programme","Étape","Créé le","Soumis le","Payé (FCFA)","En attente (FCFA)","Détail des paiements","Documents déposés","Liste des documents","Code partenaire"].concat(fields.map(function(x){ return x.l; }));
      var rows = S.dossiers.map(function(d){
        var p = d.profiles || {}, det = p.details || {}, st = S.steps.filter(function(x){ return x.id === d.step_id; })[0];
        var mine = pays.filter(function(x){ return x.dossier_id === d.id; });
        var paid = mine.filter(function(x){ return x.status === "confirme"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
        var due = mine.filter(function(x){ return x.status !== "confirme"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
        var dd = S.docs.filter(function(x){ return x.dossier_id === d.id; });
        var detail = mine.map(function(x){ return x.libelle + " : " + x.montant + " (" + (PAY[x.status] ? PAY[x.status][1] : x.status) + ")"; }).join(" | ");
        return [d.numero, p.full_name, p.email, p.phone, TYPES[d.type_projet] || "", d.destination, d.programme, st ? st.label : "", (d.created_at||"").slice(0,10), (d.submitted_at||"").slice(0,10), paid, due, detail, dd.length, dd.map(function(x){ return x.doc_type + " (" + (x.source === "agence" ? "envoyé par l'agence" : (DOC_ST[x.status] || x.status)) + ")"; }).join(" | "), p.partner_code || ""]
          .concat(fields.map(function(x){ return det[x.k] || ""; }));
      });
      var csv = "\ufeff" + [head].concat(rows).map(function(r){ return r.map(function(v){ v = String(v == null ? "" : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n");
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      a.download = "educassure-dossiers-" + new Date().toISOString().slice(0,10) + ".csv";
      var now = new Date().toISOString(); if (S.fees) S.fees.derniere_sauvegarde = now;
      sb.from("settings").update({ derniere_sauvegarde: now }).eq("id", 1).then(function(){});
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
  }

  /* ---------- Export des documents en ZIP (un dossier par étudiant + liste récapitulative) ---------- */
  function loadZip(){
    if (window.JSZip) return Promise.resolve(window.JSZip);
    return new Promise(function(res, rej){
      var sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
      sc.onload = function(){ res(window.JSZip); }; sc.onerror = function(){ rej(new Error("zip")); }; document.head.appendChild(sc);
    });
  }
  function propre(t){ return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "sans-nom"; }
  var DOC_ST = { recu: "À vérifier", valide: "Validé", a_refaire: "À refaire" };
  function zipDocs(btn, rows, cb){
    var old = btn.innerHTML; btn.disabled = true; btn.textContent = "Préparation…";
    function fin(msg, ok){ btn.disabled = false; btn.innerHTML = old; if (msg) document.getElementById("aBody").insertAdjacentHTML("afterbegin", alertBox(ok ? "ok" : "err", msg)); if (cb) cb(!!ok); }
    var ids = rows.map(function(d){ return d.id; }), byId = {}; rows.forEach(function(d){ byId[d.id] = d; });
    Promise.all([loadZip(), sb.from("documents").select("dossier_id,doc_type,file_path,file_name,size_bytes,status,uploaded_at,source").in("dossier_id", ids).is("archived_at", null)]).then(function(r){
      var JSZip = r[0], res = r[1];
      if (res.error) throw res.error;
      var docs = (res.data || []).sort(function(a, b){ return (a.uploaded_at || "") < (b.uploaded_at || "") ? -1 : 1; });
      if (!docs.length) return fin("Aucun document à télécharger dans ces dossiers (déjà archivés ou aucun dépôt).", false);
      var zip = new JSZip(), lignes = [["N° dossier","Étudiant","Document","Fichier","Statut","Déposé le","Taille (Ko)","Téléchargé"]], i = 0, faits = 0, echecs = 0, used = {};
      function suivant(){
        if (i >= docs.length) return Promise.resolve();
        var x = docs[i++], d = byId[x.dossier_id] || {}, p = d.profiles || {};
        var dir = propre((d.numero || "") + " - " + (p.full_name || "")) + (x.source === "agence" ? "/Envoyés par l'agence" : ""), ext = (String(x.file_name || x.file_path).match(/\.[a-z0-9]{2,5}$/i) || [""])[0];
        var nom = propre(x.doc_type) + " - " + propre(String(x.file_name || "document").replace(/\.[a-z0-9]{2,5}$/i, "")) + ext, k = dir + "/" + nom, n = 2;
        while (used[k]) { k = dir + "/" + nom.replace(ext, "") + " (" + (n++) + ")" + ext; } used[k] = 1;
        return sb.storage.from("documents").download(x.file_path).then(function(dl){
          var ok = !dl.error && dl.data;
          if (ok) zip.file(k, dl.data); else echecs++;
          lignes.push([d.numero, p.full_name, x.doc_type, k, x.source === "agence" ? "Envoyé par l'agence" : (DOC_ST[x.status] || x.status), (x.uploaded_at || "").slice(0, 10), Math.round((x.size_bytes || 0) / 1024), ok ? "oui" : "non (fichier introuvable)"]);
        }, function(){ echecs++; }).then(function(){ faits++; btn.textContent = "Documents " + faits + "/" + docs.length + "…"; return suivant(); });
      }
      return Promise.all([suivant(), suivant(), suivant(), suivant()]).then(function(){
        var csv = "\ufeff" + lignes.map(function(l){ return l.map(function(v){ v = String(v == null ? "" : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n");
        zip.file("Liste des documents.csv", csv);
        btn.textContent = "Création du fichier…";
        return zip.generateAsync({ type: "blob", compression: "STORE" });
      }).then(function(blob){
        var a = document.createElement("a"), nomZip = rows.length === 1 ? "documents-" + propre(rows[0].numero + " " + ((rows[0].profiles || {}).full_name || "")).replace(/ /g, "-") : "educassure-documents-" + new Date().toISOString().slice(0, 10);
        a.href = URL.createObjectURL(blob); a.download = nomZip + ".zip";
        document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
        fin((docs.length - echecs) + " document" + (docs.length - echecs > 1 ? "s" : "") + " téléchargé" + (docs.length - echecs > 1 ? "s" : "") + "." + (echecs ? " " + echecs + " fichier(s) introuvable(s) : voir la liste dans le ZIP." : ""), true);
      });
    }).catch(function(e){ fin(e && e.message === "zip" ? "Le module de compression n'a pas pu se charger. Vérifiez la connexion internet et réessayez." : errFr(e), false); });
  }

  /* ---------- Documents envoyés à l'étudiant et reçus de paiement ---------- */
  // Types de documents proposés selon le type de dossier (on peut toujours écrire un autre type)
  var AG_TYPES = {
    etudes: { ex: "Lettre d'admission", msg: "Félicitations ! Voici votre lettre d'admission.", t: ["Lettre d'admission", "Lettre de pré-admission", "Attestation d'inscription", "Lettre de refus de l'établissement", "Liste des pièces à fournir", "Convocation / rendez-vous", "Visa", "Reçu de paiement", "Autre document"] },
    bourse: { ex: "Lettre de présélection", msg: "Félicitations ! Vous êtes présélectionné(e). Voici le courrier officiel.", t: ["Liste des programmes de bourse retenus", "Lettre de présélection", "Convocation à l'entretien ou aux épreuves", "Lettre d'attribution de bourse", "Lettre d'admission", "Lettre de refus", "Liste des pièces à fournir", "Visa", "Reçu de paiement", "Autre document"] },
    travail: { ex: "Contrat de travail", msg: "Bonne nouvelle ! Voici votre contrat de travail à signer.", t: ["Offre d'emploi", "Convocation à l'entretien", "Promesse d'embauche", "Contrat de travail", "Autorisation de travail", "Liste des pièces à fournir", "Visa", "Reçu de paiement", "Autre document"] },
    visa: { ex: "Confirmation de rendez-vous", msg: "Votre rendez-vous est confirmé. Voici la convocation.", t: ["Formulaire de demande de visa rempli", "Confirmation de rendez-vous", "Liste des pièces à fournir", "Réponse de l'ambassade", "Visa", "Reçu de paiement", "Autre document"] }
  };
  function envoyerDoc(d, type, blob, nom, msg, payId){
    var safe = String(nom || "document").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
    var path = d.student_id + "/agence/" + Date.now() + "-" + safe;
    return sb.storage.from("documents").upload(path, blob, { contentType: blob.type || undefined, upsert: false }).then(function(r){
      if (r.error) throw r.error;
      return sb.from("documents").insert({ dossier_id: d.id, student_id: d.student_id, doc_type: type || "Document", file_path: path, file_name: nom, size_bytes: blob.size || 0, status: "valide", source: "agence", message: msg || "", paiement_id: payId || null }).then(function(r2){
        if (r2.error) { sb.storage.from("documents").remove([path]); throw r2.error; }
      });
    });
  }
  function loadScript(src, test){
    if (test()) return Promise.resolve();
    return new Promise(function(res, rej){ var sc = document.createElement("script"); sc.src = src; sc.onload = function(){ res(); }; sc.onerror = function(){ rej(new Error("Le module PDF n'a pas pu se charger. Vérifiez la connexion internet.")); }; document.head.appendChild(sc); });
  }
  function enLettres(n){
    var U = ["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"];
    var D = ["","","vingt","trente","quarante","cinquante","soixante","soixante","quatre-vingt","quatre-vingt"];
    function c(n){ // 0..99
      if (n < 20) return U[n];
      var d = Math.floor(n / 10), u = n % 10;
      if (d === 7 || d === 9) return D[d] + (d === 7 && u === 1 ? "-et-" : "-") + U[10 + u];
      if (u === 0) return D[d] + (d === 8 ? "s" : "");
      return D[d] + (u === 1 && d !== 8 ? "-et-" : "-") + U[u];
    }
    function m(n){ // 0..999
      var h = Math.floor(n / 100), r = n % 100, t = "";
      if (h) t = (h > 1 ? U[h] + " cent" + (r ? "" : "s") : "cent");
      if (r) t += (t ? " " : "") + c(r);
      return t;
    }
    if (!n) return "zéro";
    var out = [], mil = Math.floor(n / 1e9), mio = Math.floor(n % 1e9 / 1e6), k = Math.floor(n % 1e6 / 1e3), r = n % 1e3;
    if (mil) out.push(m(mil) + " milliard" + (mil > 1 ? "s" : ""));
    if (mio) out.push(m(mio) + " million" + (mio > 1 ? "s" : ""));
    if (k) out.push(k === 1 ? "mille" : m(k).replace(/cents$/, "cent").replace(/vingts$/, "vingt") + " mille");
    if (r) out.push(m(r));
    return out.join(" ");
  }
  function montant(n){ return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  function dCourte(v){ var x = v ? new Date(v) : new Date(); return ("0" + x.getDate()).slice(-2) + "/" + ("0" + (x.getMonth() + 1)).slice(-2) + "/" + x.getFullYear(); }
  function logoData(){
    return new Promise(function(res){
      var img = new Image(); img.onload = function(){ try { var k = Math.min(1, 160 / img.naturalHeight), c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); res({ d: c.toDataURL("image/jpeg", 0.9), w: c.width, h: c.height }); } catch(e) { res(null); } };
      img.onerror = function(){ res(null); }; img.src = "logo.png";
    });
  }
  // Image du site en data URL (papier à en-tête, cachet) ; null si indisponible
  function fileData(src){
    return fetch(src).then(function(r){ if (!r.ok) throw new Error(src); return r.blob(); }).then(function(b){
      return new Promise(function(res){ var f = new FileReader(); f.onload = function(){ res(f.result); }; f.onerror = function(){ res(null); }; f.readAsDataURL(b); });
    }).catch(function(){ return null; });
  }
  // Cachet et signature : fichier privé (lisible par l'agence seulement, jamais publié sur le site)
  var CACHET = "_interne/cachet-signature.png";
  function cachetData(){
    return sb.storage.from("documents").download(CACHET).then(function(r){
      if (r.error || !r.data) return null;
      return new Promise(function(res){ var f = new FileReader(); f.onload = function(){ var im = new Image(); im.onload = function(){ res({ d: f.result, w: im.naturalWidth, h: im.naturalHeight }); }; im.onerror = function(){ res(null); }; im.src = f.result; }; f.onerror = function(){ res(null); }; f.readAsDataURL(r.data); });
    }).catch(function(){ return null; });
  }
  // Prépare l'image du cachet : fond blanc rendu transparent, recadrée, 700 px maximum
  function prepCachet(file){
    return new Promise(function(res, rej){
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function(){
        try {
          var k = Math.min(1, 700 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
          var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h);
          var data = g.getImageData(0, 0, w, h), px = data.data, x0 = w, y0 = h, x1 = 0, y1 = 0;
          for (var i = 0; i < px.length; i += 4) {
            var l = (px[i] + px[i + 1] + px[i + 2]) / 3, a = Math.max(0, Math.min(1, (238 - l) / 150));
            px[i + 3] = Math.round(a * (px[i + 3] / 255) * 255);
            if (px[i + 3] > 30) { var pxi = (i / 4) % w, pyi = Math.floor(i / 4 / w); if (pxi < x0) x0 = pxi; if (pxi > x1) x1 = pxi; if (pyi < y0) y0 = pyi; if (pyi > y1) y1 = pyi; }
          }
          if (x1 <= x0 || y1 <= y0) return rej(new Error("Image vide : choisissez une photo nette du cachet et de la signature sur fond blanc."));
          g.putImageData(data, 0, 0);
          var o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
          o.toBlob(function(b){ URL.revokeObjectURL(url); b ? res(b) : rej(new Error("Conversion impossible.")); }, "image/png");
        } catch(e) { rej(e); }
      };
      im.onerror = function(){ rej(new Error("Ce fichier n'est pas une image lisible (PNG ou JPG).")); };
      im.src = url;
    });
  }
  function cachetView(){
    var box = document.getElementById("cachBox"); if (!box) return;
    cachetData().then(function(c){
      box.innerHTML = '<section class="p-card"><h3 class="ad-h">Cachet et signature des reçus</h3>' +
        '<p class="p-muted" style="font-size:.88rem;margin:-4px 0 12px">Les reçus de paiement sont établis sur le papier à en-tête d\'Educ\'Assure, avec ce cachet et cette signature en bas à droite. L\'image est conservée en privé : seule l\'équipe de l\'agence y a accès, elle n\'est jamais publiée sur le site.</p>' +
        (c ? '<div class="ad-cachet"><img src="'+c.d+'" alt="Cachet et signature actuels"></div>' : '<div class="p-alert err">'+svg("info",18)+'<span>Aucun cachet enregistré : les reçus partent sans cachet ni signature.</span></div>') +
        '<form id="fCach" class="p-form" style="margin-top:14px"><label>'+(c ? 'Remplacer par une nouvelle image' : 'Ajouter le cachet et la signature')+'<small>Photo ou scan sur fond blanc (PNG ou JPG). Le fond blanc est retiré automatiquement.</small><input type="file" name="f" accept="image/png,image/jpeg" required></label>' +
        '<button class="btn btn-t" type="submit">Enregistrer</button></form><div id="cachMsg"></div></section>';
      var f = document.getElementById("fCach");
      f.onsubmit = function(e){
        e.preventDefault(); var file = f.f.files[0], b = f.querySelector("[type=submit]"); if (!file) return;
        b.disabled = true; b.textContent = "Enregistrement…";
        prepCachet(file).then(function(blob){
          return sb.storage.from("documents").upload(CACHET, blob, { contentType: "image/png", upsert: true });
        }).then(function(r){ if (r && r.error) throw r.error; cachetView(); }).catch(function(err){
          b.disabled = false; b.textContent = "Enregistrer";
          document.getElementById("cachMsg").innerHTML = alertBox("err", errFr(err));
        });
      };
    });
  }
  // Établit le reçu PDF d'un paiement confirmé (papier à en-tête, cachet et signature) et le dépose dans l'espace de l'étudiant
  function recu(pay, d){
    var p = d.profiles || {}, num;
    return sb.rpc("attribuer_recu", { p_id: pay.id }).then(function(r){
      if (r.error) throw r.error; num = r.data;
      return Promise.all([loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", function(){ return window.jspdf && window.jspdf.jsPDF; }), fileData("entete-a4.jpg"), cachetData(), logoData(),
        sb.from("paiements").select("recu_code").eq("id", pay.id).single().then(function(q){ return q.data && q.data.recu_code; }, function(){ return null; }),
        loadScript("qrcode.js", function(){ return !!window.qrcode; }).then(function(){ return true; }, function(){ return false; })]);
    }).then(function(x){
      var fond = x[1], cachet = x[2], logo = x[3], code = x[4], qrOk = x[5] && window.qrcode;
      var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true }), T = [12, 124, 144], O = [238, 132, 52], G = [90, 108, 113], K = [24, 52, 59];
      doc.setProperties({ title: "Reçu " + num + " - Educ'Assure" });
      var y0 = 0;
      if (fond) { doc.addImage(fond, "JPEG", 0, 0, 210, 297, "fond", "FAST"); y0 = 26; }
      else if (logo) { var lh = 18, lw = lh * logo.w / logo.h; doc.addImage(logo.d, "JPEG", 18, 16, lw, lh); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(K[0], K[1], K[2]);
      if (fond) doc.text("REÇU DE PAIEMENT", 18, 24 + y0); else doc.text("REÇU DE PAIEMENT", 192, 24, { align: "right" });
      doc.setFontSize(11); doc.setTextColor(O[0], O[1], O[2]); doc.text("N° " + num, 192, (fond ? 18 : 31) + y0, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.setTextColor(G[0], G[1], G[2]); doc.text("Date : " + dCourte(pay.confirmed_at), 192, (fond ? 24 : 37) + y0, { align: "right" });
      doc.setDrawColor(T[0], T[1], T[2]); doc.setLineWidth(0.8); doc.line(18, (fond ? 30 : 44) + y0, 192, (fond ? 30 : 44) + y0);
      var y = (fond ? 41 : 56) + y0;
      function ligne(l, v){ doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(G[0], G[1], G[2]); doc.text(l, 18, y); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(K[0], K[1], K[2]); doc.text(String(v || "-"), 70, y); y += 8; }
      ligne("Reçu de", p.full_name); ligne("N° de dossier", d.numero); if (p.phone) ligne("Téléphone", p.phone);
      y += 4;
      doc.setFillColor(238, 247, 248); doc.rect(18, y, 174, 10, "F"); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(T[0], T[1], T[2]);
      doc.text("Objet du paiement", 22, y + 6.5); doc.text("Montant", 188, y + 6.5, { align: "right" }); y += 10;
      doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(K[0], K[1], K[2]);
      var lib = doc.splitTextToSize(pay.libelle || "", 120).slice(0, 6); doc.text(lib, 22, y + 8); doc.setFont("helvetica", "bold"); doc.text(montant(pay.montant), 188, y + 8, { align: "right" });
      y += 6 + lib.length * 5.5 + 4; doc.setDrawColor(227, 236, 237); doc.setLineWidth(0.3); doc.line(18, y, 192, y); y += 8;
      doc.setFontSize(12); doc.text("Total payé", 22, y); doc.setTextColor(O[0], O[1], O[2]); doc.text(montant(pay.montant), 188, y, { align: "right" }); y += 12;
      doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(K[0], K[1], K[2]);
      var lettres = doc.splitTextToSize("Arrêté le présent reçu à la somme de " + enLettres(pay.montant || 0) + " francs CFA.", 174); doc.text(lettres, 18, y); y += lettres.length * 5 + 6;
      doc.setTextColor(G[0], G[1], G[2]);
      var refl = doc.splitTextToSize("Référence du paiement : " + (pay.ref || "paiement à l'agence"), 174).slice(0, 2); doc.text(refl, 18, y); y += refl.length * 5 + 1;
      doc.text("Paiement confirmé le " + dCourte(pay.confirmed_at) + " par Educ'Assure.", 18, y);
      if (fond) {
        // Cachet et signature de la Direction, en bas à droite (au-dessus du pied de page du papier à en-tête)
        var sy = Math.min(Math.max(y + 14, 178), 206);
        doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(K[0], K[1], K[2]);
        doc.text("Ouagadougou, le " + dCourte(pay.confirmed_at), 192, sy, { align: "right" });
        doc.setFont("helvetica", "bold"); doc.text("Pour Educ'Assure, la Direction", 192, sy + 6, { align: "right" });
        // QR code de vérification (page publique verifier.html : numéro + code secret)
        if (code && qrOk) {
          var base = location.href.split("#")[0].split("?")[0].replace(/[^\/]*$/, "");
          var url = base + "verifier.html?n=" + encodeURIComponent(num) + "&c=" + encodeURIComponent(code);
          try {
            var qr = window.qrcode(0, "M"); qr.addData(url); qr.make();
            var nm = qr.getModuleCount(), qs = 26, cell = qs / nm, qx = 18, qy = sy + 9;
            doc.setFillColor(255, 255, 255); doc.rect(qx - 1.5, qy - 1.5, qs + 3, qs + 3, "F");
            doc.setFillColor(24, 52, 59);
            for (var rr = 0; rr < nm; rr++) for (var cc = 0; cc < nm; cc++) if (qr.isDark(rr, cc)) doc.rect(qx + cc * cell, qy + rr * cell, cell + 0.02, cell + 0.02, "F");
            doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(K[0], K[1], K[2]);
            doc.text("Vérifier ce reçu", qx + qs + 4, qy + 5);
            doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(G[0], G[1], G[2]);
            doc.text(doc.splitTextToSize("Scannez le QR code ou rendez-vous sur la page « Vérifier un reçu » du site d'Educ'Assure.", 46), qx + qs + 4, qy + 10);
            doc.setFont("helvetica", "bold"); doc.setTextColor(K[0], K[1], K[2]); doc.text("Code : " + code, qx + qs + 4, qy + 24);
          } catch(e) {}
        }
        if (cachet) { var cw = 66, ch = cw * cachet.h / cachet.w; if (ch > 46) { ch = 46; cw = ch * cachet.w / cachet.h; } doc.addImage(cachet.d, "PNG", 192 - cw, sy + 9, cw, ch, "cachet", "FAST"); }
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(G[0], G[1], G[2]);
        doc.text("Reçu établi électroniquement par Educ'Assure.", 18, 255);
      } else {
        doc.setDrawColor(T[0], T[1], T[2]); doc.setLineWidth(0.4); doc.line(18, 268, 192, 268);
        doc.setFontSize(8.5); doc.setTextColor(G[0], G[1], G[2]);
        doc.text("Educ'Assure - Centre de formation et d'orientation · Kalgondé, Ouagadougou", 105, 274, { align: "center" });
        doc.text("WhatsApp +226 51 63 44 44 · Appels 54 44 00 44 · 68 53 53 94 · assureeduc@gmail.com", 105, 279, { align: "center" });
        doc.text("Reçu établi électroniquement par Educ'Assure.", 105, 284, { align: "center" });
      }
      var blob = doc.output("blob");
      return envoyerDoc(d, "Reçu de paiement", new Blob([blob], { type: "application/pdf" }), "Recu-" + num + ".pdf", "Reçu n° " + num + " : " + (pay.libelle || "") + " (" + montant(pay.montant) + ")", pay.id).then(function(){ return num; });
    });
  }

  /* ---------- Stockage : jauge et archivage des dossiers clôturés ---------- */
  var QUOTA = 1024 * 1024 * 1024; // 1 Go (offre gratuite Supabase)
  function mo(b){ return (b / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: b < 10485760 ? 1 : 0 }) + " Mo"; }
  function usedBytes(){ return S.docs.filter(function(x){ return !x.archived_at; }).reduce(function(a, x){ return a + (x.size_bytes || 0); }, 0); }
  function stockageView(notice){
    var box = document.getElementById("stoBox"); if (!box) return;
    var used = usedBytes(), pct = Math.min(100, Math.round(used / QUOTA * 100));
    var nDos = {}; S.docs.forEach(function(x){ if (!x.archived_at) nDos[x.dossier_id] = (nDos[x.dossier_id] || 0) + (x.size_bytes || 0); });
    // Moyenne réelle dès 10 dossiers ; avant, 2 Mo par dossier (≈ 8 pièces allégées), pour ne pas extrapoler des fichiers de test
    var nbD = Object.keys(nDos).length, avg = nbD >= 10 ? used / nbD : 2 * 1048576;
    var place = Math.max(0, Math.floor((QUOTA * 0.95 - used) / Math.max(avg, 1048576)));
    var lastStep = S.steps.length ? S.steps[S.steps.length - 1].id : null;
    var clos = S.dossiers.filter(function(d){ return d.step_id === lastStep && nDos[d.id]; });
    var closBytes = clos.reduce(function(a, d){ return a + nDos[d.id]; }, 0);
    box.innerHTML = (notice || "") + '<section class="p-card"><h3 class="ad-h">Espace de stockage des documents</h3>' +
      '<div class="ad-gauge'+(pct >= 85 ? ' r' : pct >= 70 ? ' o' : '')+'"><i style="width:'+Math.max(pct, 1)+'%"></i></div>' +
      '<p class="ad-gtxt"><b>'+mo(used)+'</b> utilisés sur 1 024 Mo ('+pct+' %) · '+Object.keys(nDos).length+' dossier(s) avec documents · place pour environ <b>'+place+'</b> dossier(s) en cours de plus</p>' +
      '<p class="p-muted" style="font-size:.85rem">Estimation sur la base de '+(avg / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 1 })+' Mo par dossier'+(nbD >= 10 ? ' (moyenne de vos dossiers)' : ' (valeur type, remplacée par votre moyenne réelle dès 10 dossiers)')+'. Seuls les dossiers en cours comptent : en archivant les dossiers clôturés, l\'espace se libère et sert pour de nouveaux dossiers, sans limite dans le temps. Les photos et les PDF lourds sont allégés automatiquement à l\'envoi.</p></section>' +
      '<section class="p-card"><h3 class="ad-h">Archiver les dossiers clôturés</h3>' +
      (clos.length ?
        '<p>'+clos.length+' dossier(s) clôturé(s) occupent <b>'+mo(closBytes)+'</b>.</p>' +
        '<ol class="ad-steps"><li>Téléchargez leurs documents (fichier ZIP rangé par étudiant) et enregistrez-le sur l\'ordinateur de l\'agence ou sur Google Drive.</li><li>Libérez l\'espace : les fichiers sont retirés du site. La liste des documents et l\'historique restent visibles.</li></ol>' +
        '<div class="ad-act"><button class="btn btn-t" id="arcZip">'+svg("doc",16)+'1. Télécharger le ZIP</button><button class="btn btn-o" id="arcGo" disabled>2. Libérer l\'espace</button></div>' +
        '<p class="p-muted" style="font-size:.82rem" id="arcNote">Le bouton 2 s\'active une fois le ZIP téléchargé.</p>'
        : '<p class="p-muted">Aucun dossier clôturé avec des documents à archiver pour l\'instant.</p>') + '</section>';
    var z = document.getElementById("arcZip"), g = document.getElementById("arcGo");
    if (!z) return;
    z.onclick = function(){ zipDocs(z, clos, function(ok){ if (ok) { g.disabled = false; document.getElementById("arcNote").textContent = "ZIP téléchargé. Vérifiez qu'il s'ouvre bien, puis libérez l'espace."; } }); };
    g.onclick = function(){
      ASK({ titre: "Libérer l'espace de " + clos.length + " dossier(s) clôturé(s) ?", texte: "Avez-vous bien enregistré le fichier ZIP ? Les fichiers seront supprimés du site (" + mo(closBytes) + " libérés). Les étudiants verront « Archivé » à la place du téléchargement.", ok: "Libérer l'espace", danger: true }).then(function(a){
        if (!a.ok) return;
        g.disabled = true; g.textContent = "Libération…";
        var ids = clos.map(function(d){ return d.id; });
        sb.from("documents").select("id,file_path").in("dossier_id", ids).is("archived_at", null).then(function(r){
          if (r.error) throw r.error;
          var docs = r.data || [], paths = docs.map(function(x){ return x.file_path; }), lots = [];
          for (var i = 0; i < paths.length; i += 100) lots.push(paths.slice(i, i + 100));
          return lots.reduce(function(pr, lot){ return pr.then(function(){ return sb.storage.from("documents").remove(lot); }); }, Promise.resolve()).then(function(){
            return sb.from("documents").update({ archived_at: new Date().toISOString() }).in("id", docs.map(function(x){ return x.id; }));
          }).then(function(u){ if (u && u.error) throw u.error; return docs.length; });
        }).then(function(n){
          return loadAll().then(function(){ stockageView(alertBox("ok", n + " fichier(s) archivé(s). Espace libéré : " + mo(closBytes) + ".")); });
        }).catch(function(e){ g.disabled = false; g.textContent = "2. Libérer l'espace"; box.insertAdjacentHTML("afterbegin", alertBox("err", errFr(e))); });
      });
    };
  }

  /* ---------- Tableau de bord chiffré ---------- */
  var MOIS_C = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
  function barres(items, total, cls){
    var max = Math.max.apply(null, items.map(function(x){ return x[1]; }).concat([1]));
    return '<div class="st-bars '+(cls || '')+'">' + items.map(function(x){
      return '<div class="st-bar"'+(x[2] ? ' data-st-open="'+x[2]+'"' : '')+'><span class="st-l">'+esc(x[0])+'</span><span class="st-t"><i style="width:'+Math.max(2, Math.round(x[1] / max * 100))+'%"></i></span><b>'+(x[3] != null ? x[3] : x[1])+'</b></div>';
    }).join("") + '</div>';
  }
  // Alerte passeport (dossiers en cours uniquement)
  function ppAlerte(d){
    var lastStep = S.steps.length ? S.steps[S.steps.length - 1].id : null;
    if (!d || d.step_id === lastStep || !window.EA_PROFIL || !EA_PROFIL.passeport) return null;
    return EA_PROFIL.passeport((d.profiles || {}).details);
  }
  function ppTexte(a){ return a.k === "expire" ? "Passeport expiré" + (a.d ? " depuis le " + fdate(a.d) : "") : "Passeport valable moins d'un an" + (a.d ? " (jusqu'au " + fdate(a.d) + ")" : ""); }
  function statsView(){
    var body = document.getElementById("aBody"), now = new Date(), y = now.getFullYear(), m = now.getMonth();
    var lastStep = S.steps.length ? S.steps[S.steps.length - 1].id : null;
    var ouverts = S.dossiers.filter(function(d){ return d.step_id !== lastStep; });
    function ceMois(v){ if (!v) return false; var x = new Date(v); return x.getFullYear() === y && x.getMonth() === m; }
    var nouveaux = S.dossiers.filter(function(d){ return ceMois(d.created_at); }).length;
    var soumis = S.dossiers.filter(function(d){ return ceMois(d.submitted_at); }).length;
    var encMois = S.pays.filter(function(x){ return x.status === "confirme" && ceMois(x.confirmed_at); }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
    var attente = S.pays.filter(function(x){ return x.status === "en_attente" || x.status === "declare"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
    var aConf = S.pays.filter(function(x){ return x.status === "declare"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
    // Encaissements des 6 derniers mois
    var mois = []; for (var i = 5; i >= 0; i--) { var dd = new Date(y, m - i, 1); mois.push([dd.getFullYear(), dd.getMonth()]); }
    var enc = mois.map(function(k){ return S.pays.filter(function(x){ if (x.status !== "confirme" || !x.confirmed_at) return false; var c = new Date(x.confirmed_at); return c.getFullYear() === k[0] && c.getMonth() === k[1]; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0); });
    var maxE = Math.max.apply(null, enc.concat([1]));
    var chart = '<div class="st-cols">' + enc.map(function(v, i){
      return '<div class="st-col" title="'+fcfa(v)+'"><span class="st-v">'+(v ? (v >= 1e6 ? (v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " M" : Math.round(v / 1000) + " k") : "")+'</span><span class="st-cb"><i style="height:'+(v ? Math.max(4, Math.round(v / maxE * 100)) : 0)+'%"></i></span><span class="st-m">'+MOIS_C[mois[i][1]]+'</span></div>';
    }).join("") + '</div>';
    // Répartitions (dossiers en cours)
    var TN = { etudes: "Études", bourse: "Bourse", travail: "Contrat de travail", visa: "Assistance visa" };
    var parType = ["etudes","bourse","travail","visa"].map(function(t){ return [TN[t], ouverts.filter(function(d){ return (d.type_projet || "etudes") === t; }).length]; }).filter(function(x){ return x[1]; });
    var dest = {}; ouverts.forEach(function(d){ var k = (d.destination || "Non précisée").trim(); dest[k] = (dest[k] || 0) + 1; });
    var parDest = Object.keys(dest).map(function(k){ return [k, dest[k]]; }).sort(function(a, b){ return b[1] - a[1]; }).slice(0, 8);
    var parEtape = S.steps.filter(function(st){ return st.id !== lastStep; }).map(function(st){ return [st.label, ouverts.filter(function(d){ return d.step_id === st.id; }).length]; }).filter(function(x){ return x[1]; });
    var parAgent = S.agents.map(function(a){ return [a.full_name || a.email, ouverts.filter(function(d){ return d.agent_id === a.id; }).length]; }).filter(function(x){ return x[1]; });
    var sans = ouverts.filter(function(d){ return !d.agent_id; }).length; if (sans) parAgent.push(["Sans agent", sans]);
    var src = {}; S.dossiers.forEach(function(d){ var det = (d.profiles || {}).details || {}; var k = det.source || ((d.profiles || {}).partner_code ? "Lycée ou établissement partenaire" : ""); if (k) src[k] = (src[k] || 0) + 1; });
    var parSource = Object.keys(src).map(function(k){ return [k, src[k]]; }).sort(function(a, b){ return b[1] - a[1]; });
    var pps = ouverts.filter(function(d){ return ppAlerte(d); });
    // Dossiers qui n'avancent plus
    var lastAct = {}; (S.events || []).forEach(function(e){ lastAct[e.dossier_id] = e.created_at; });
    var stagn = ouverts.map(function(d){ var t = lastAct[d.id] || d.created_at; return [d, Math.floor((now - new Date(t)) / 864e5)]; })
      .filter(function(x){ return x[1] >= 14; }).sort(function(a, b){ return b[1] - a[1]; });
    function kpi(v, l, c){ return '<div class="st-k'+(c ? ' '+c : '')+'"><b>'+v+'</b><span>'+l+'</span></div>'; }
    body.innerHTML =
      '<div class="st-kpis">' + kpi(ouverts.length, "Dossiers en cours") + kpi(nouveaux, "Nouveaux inscrits ce mois") + kpi(soumis, "Dossiers soumis ce mois") +
        kpi(fcfa(encMois), "Encaissé en "+["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][m]+" "+y, "ok") + kpi(fcfa(aConf), "Déclaré, à confirmer", aConf ? "warn" : "") + kpi(fcfa(attente), "En attente de paiement") + '</div>' +
      '<div class="st-grid">' +
        '<section class="p-card"><h3 class="ad-h">Encaissements des 6 derniers mois</h3>' + chart + '<p class="p-muted st-note">Total : '+fcfa(enc.reduce(function(a, v){ return a + v; }, 0))+' (paiements confirmés)</p></section>' +
        '<section class="p-card"><h3 class="ad-h">Dossiers qui n\'avancent plus <small class="p-muted">(14 jours et plus sans activité)</small></h3>' +
          (stagn.length ? '<div class="st-list">' + (function(rows){ return rows.slice(0, 6).join("") + (rows.length > 6 ? '<details class="st-more"><summary>Voir les '+(rows.length - 6)+' autres dossiers</summary>'+rows.slice(6).join("")+'</details>' : ''); })(stagn.map(function(x){ var d = x[0], p = d.profiles || {};
            return '<button class="st-row" data-st-open="'+d.id+'"><span><b>'+esc(p.full_name || d.numero)+'</b><small>'+esc(d.numero)+' · '+esc(stepLabel(d.step_id))+(d.agent_id ? ' · '+esc(prenomAgent(d.agent_id)) : ' · sans agent')+'</small></span><em>'+x[1]+' j</em></button>'; })) + '</div>'
            : '<p class="p-muted">Aucun : tous les dossiers en cours ont bougé ces deux dernières semaines.</p>') + '</section>' +
        '<section class="p-card"><h3 class="ad-h">Où en sont les dossiers en cours</h3>' + (parEtape.length ? barres(parEtape) : '<p class="p-muted">Aucun dossier en cours.</p>') + '</section>' +
        '<section class="p-card"><h3 class="ad-h">Par type de dossier</h3>' + (parType.length ? barres(parType) : '<p class="p-muted">—</p>') +
          '<h3 class="ad-h st-h2">Destinations les plus demandées</h3>' + (parDest.length ? barres(parDest) : '<p class="p-muted">—</p>') + '</section>' +
        '<section class="p-card"><h3 class="ad-h">Dossiers en cours par agent</h3>' + (parAgent.length ? barres(parAgent) : '<p class="p-muted">—</p>') + '</section>' +
        '<section class="p-card"><h3 class="ad-h">Comment les clients nous ont connus <small class="p-muted">(tous les dossiers)</small></h3>' + (parSource.length ? barres(parSource) : '<p class="p-muted">Pas encore de réponse : la question est posée à la fin du profil de l\'étudiant.</p>') + '</section>' +
        '<section class="p-card"><h3 class="ad-h">Passeports à renouveler <small class="p-muted">(expirés ou valables moins d\'un an)</small></h3>' +
          (pps.length ? '<div class="st-list">' + pps.map(function(d){ var a = ppAlerte(d), p = d.profiles || {}; return '<button class="st-row" data-st-open="'+d.id+'"><span><b>'+esc(p.full_name || d.numero)+'</b><small>'+esc(d.numero)+' · '+esc(ppTexte(a))+'</small></span><em class="ad-alert-pp">'+(a.k === "expire" ? "Expiré" : "À renouveler")+'</em></button>'; }).join("") + '</div>' : '<p class="p-muted">Aucun pour l\'instant.</p>') + '</section>' +
      '</div><p class="p-muted st-note">Chiffres calculés à partir des dossiers et des paiements enregistrés dans l\'espace agence. Les dossiers clôturés ne sont pas comptés dans « en cours ».</p>';
    body.querySelectorAll("button[data-st-open]").forEach(function(b){ b.onclick = function(){ S.tab = "dossiers"; root.querySelectorAll(".a-tabs button").forEach(function(t){ t.classList.toggle("on", t.dataset.tab === "dossiers"); }); detail(b.dataset.stOpen); }; });
  }
  function render(){
    root.querySelectorAll(".a-tabs button").forEach(function(b){ b.classList.toggle("on", b.dataset.tab === S.tab); });
    if (S.tab === "equipe") return teamView();
    if (S.tab === "reglages") return settingsView();
    if (S.tab === "annonces") return annoncesView();
    if (S.tab === "formations") return formationsView();
    if (S.tab === "stats") return statsView();
    var body = document.getElementById("aBody");
    var totalTodo = S.docs.filter(function(d){ return d.status === "recu" && d.source !== "agence"; }).length;
    var stoPct = Math.round(usedBytes() / QUOTA * 100);
    var totalPay = S.pays.filter(function(x){ return x.status === "declare"; }).length;
    var counts = S.steps.filter(function(s){ return String(S.filter.step) === String(s.id) || S.dossiers.some(function(d){ return d.step_id === s.id; }); }).map(function(s){ return '<button class="a-stat'+(String(S.filter.step)===String(s.id)?' on':'')+'" data-step="'+s.id+'"><b>'+S.dossiers.filter(function(d){ return d.step_id === s.id; }).length+'</b><span>'+esc(s.label)+'</span></button>'; }).join("");
    var sav = S.fees && S.fees.derniere_sauvegarde ? Math.floor((Date.now() - new Date(S.fees.derniere_sauvegarde)) / 864e5) : null;
    var alertes = (S.mailErr ? '<div class="p-alert err">'+svg("mail",18)+'<span><b>'+S.mailErr+' e-mail'+(S.mailErr > 1 ? 's' : '')+' n\''+(S.mailErr > 1 ? 'ont' : 'a')+' pas pu partir</b> ces 7 derniers jours. Les étudiants ne sont peut-être plus prévenus (mot de passe Gmail changé ?). <button class="p-link" id="goMail">Voir les e-mails envoyés</button></span></div>' : '') +
      (S.dossiers.length >= 3 && (sav === null || sav > 30) ? '<div class="p-alert info">'+svg("info",18)+'<span>'+(sav === null ? 'Aucune sauvegarde des dossiers enregistrée.' : 'Dernière sauvegarde il y a '+sav+' jours.')+' Pensez à faire « Exporter (Excel) » une fois par mois et à garder le fichier sur l\'ordinateur de l\'agence ou sur Google Drive.</span></div>' : '');
    body.innerHTML = alertes + (stoPct >= 70 ? '<div class="p-alert '+(stoPct >= 85 ? 'err' : 'info')+'">'+svg("info",18)+'<span>Stockage des documents utilisé à <b>'+stoPct+' %</b>. Pensez à archiver les dossiers clôturés. <button class="p-link" id="goSto">Ouvrir Réglages › Stockage</button></span></div>' : '') +
      '<div class="a-stats"><button class="a-stat'+(S.filter.step===""&&!S.filter.todo&&!S.filter.pay?' on':'')+'" data-step=""><b>'+S.dossiers.length+'</b><span>Tous les dossiers</span></button>' +
      '<button class="a-stat mine'+(S.filter.mine?' on':'')+'" data-mine="1"><b>'+S.dossiers.filter(function(d){ return d.agent_id === S.me; }).length+'</b><span>Mes dossiers</span></button>' +
      '<button class="a-stat warn'+(S.filter.todo?' on':'')+'" data-todo="1"><b>'+totalTodo+'</b><span>Documents à vérifier</span></button>' +
      '<button class="a-stat warn'+(S.filter.pay?' on':'')+'" data-pay="1"><b>'+totalPay+'</b><span>Paiements à confirmer</span></button>' + counts + '</div>' +
      '<div class="a-bar"><input id="q" type="search" placeholder="Rechercher : nom, n° de dossier, téléphone, e-mail…" value="'+esc(S.filter.q)+'"><button class="btn btn-line" id="reload">'+svg("arrow",16)+'Actualiser</button><button class="btn btn-line" id="export" title="Sauvegarde de tous les dossiers dans un fichier Excel">'+svg("doc",16)+'Exporter (Excel)</button><button class="btn btn-line" id="zipAll" title="Télécharge les documents des dossiers affichés, rangés par étudiant">'+svg("doc",16)+'Documents (ZIP)</button></div>' +
      '<div class="a-list" id="list"></div>';
    body.querySelectorAll("[data-step]").forEach(function(b){ b.onclick = function(){ S.filter.step = b.dataset.step; S.filter.todo = false; S.filter.pay = false; render(); }; });
    body.querySelector("[data-todo]").onclick = function(){ S.filter.todo = !S.filter.todo; S.filter.pay = false; S.filter.step = ""; render(); };
    body.querySelector("[data-mine]").onclick = function(){ S.filter.mine = !S.filter.mine; render(); };
    body.querySelector("[data-pay]").onclick = function(){ S.filter.pay = !S.filter.pay; S.filter.todo = false; S.filter.step = ""; render(); };
    var q = document.getElementById("q"); q.oninput = function(){ S.filter.q = q.value; list(); };
    document.getElementById("reload").onclick = function(){ loadAll().then(render); };
    document.getElementById("export").onclick = function(){ exportDossiers(this); };
    var gm = document.getElementById("goMail"); if (gm) gm.onclick = function(){ SET_TAB = "journal"; S.tab = "reglages"; render(); };
    var gs = document.getElementById("goSto"); if (gs) gs.onclick = function(){ SET_TAB = "stockage"; S.tab = "reglages"; render(); };
    document.getElementById("zipAll").onclick = function(){
      var rows = visibleRows(), btn = this;
      if (!rows.length) return;
      var filtre = rows.length < S.dossiers.length;
      ASK({ titre: "Télécharger les documents ?", texte: "Les documents de " + rows.length + " dossier" + (rows.length > 1 ? "s" : "") + (filtre ? " (ceux affichés avec votre recherche ou votre filtre)" : "") + " seront rangés dans un fichier ZIP, avec un dossier par étudiant et une liste récapitulative. Cela peut prendre quelques minutes si les documents sont nombreux.", ok: "Télécharger" }).then(function(a){ if (a.ok) zipDocs(btn, rows); });
    };
    list();
  }
  function visibleRows(){
    var q = S.filter.q.trim().toLowerCase();
    return S.dossiers.filter(function(d){
      if (S.filter.step !== "" && String(d.step_id) !== String(S.filter.step)) return false;
      if (S.filter.todo && !todoCount(d.id)) return false;
      if (S.filter.pay && !S.pays.some(function(x){ return x.dossier_id === d.id && x.status === "declare"; })) return false;
      if (S.filter.mine && d.agent_id !== S.me) return false;
      if (!q) return true;
      var p = d.profiles;
      return [d.numero, p.full_name, p.phone, p.email, d.destination, p.partner_code].join(" ").toLowerCase().indexOf(q) > -1;
    });
  }
  function list(){
    var rows = visibleRows();
    var el = document.getElementById("list");
    if (!rows.length) { el.innerHTML = '<div class="p-empty">Aucun dossier ne correspond.</div>'; return; }
    el.innerHTML = rows.map(function(d){
      var p = d.profiles, t = todoCount(d.id);
      return '<button class="a-row" data-id="'+d.id+'"><div class="a-who"><b>'+esc(p.full_name || "(sans nom)")+'</b><small>'+esc(d.numero)+' · '+esc(p.phone)+(p.partner_code?' · Partenaire '+esc(p.partner_code):'')+'</small></div>' +
        '<span class="a-dest">'+esc(d.destination || "—")+'</span><span class="a-step">'+stepPos(d.step_id, d.type_projet)+'. '+esc(stepLabel(d.step_id))+'</span>' +
        '<span class="a-badges">' + (d.submitted_at ? '<span class="p-badge ok">Soumis</span>' : '<span class="p-badge none">Non soumis</span>') +
        ('<span class="p-badge none">'+({ bourse: "Bourse", travail: "Travail", visa: "Visa" }[d.type_projet] || "Études")+'</span>') +
        (payState(d.id) ? '<span class="p-badge '+payState(d.id)[0]+'">'+payState(d.id)[1]+'</span>' : '') +
        (t ? '<span class="p-badge wait">'+t+' à vérifier</span>' : '') + (ppAlerte(d) ? '<span class="p-badge redo" title="'+esc(ppTexte(ppAlerte(d)))+'">'+(ppAlerte(d).k === "expire" ? 'Passeport expiré' : 'Passeport à renouveler')+'</span>' : '') + (d.agent_id ? '<span class="p-badge agent" title="Agent en charge">'+svg("user",12)+esc(prenomAgent(d.agent_id))+'</span>' : '<span class="p-badge none">Sans agent</span>') + '</span>' + '<small class="a-date">'+fdate(d.updated_at)+'</small></button>';
    }).join("");
    el.querySelectorAll(".a-row").forEach(function(b){ b.onclick = function(){ detail(b.dataset.id); }; });
  }

  /* ---------- Fiche dossier ---------- */
  // « TAPSOBA Mohamed » → Mohamed ; « Awa Ouédraogo » → Awa
  function prenomDe(n){
    var w = String(n || "").trim().split(/\s+/).filter(Boolean);
    if (w.length > 1 && w[0] === w[0].toUpperCase() && /[A-Z]/.test(w[0])) return w.slice(1).join(" ");
    return w[0] || "";
  }
  function tplSelect(d){
    var M = window.EA_MODELES || [], tp = d.type_projet || "etudes";
    var steps = S.steps.filter(function(s){ return !s.types || s.types.indexOf(tp) > -1; });
    var idx = {}; steps.forEach(function(s, i){ idx[s.id] = i; });
    var ci = idx[d.step_id] != null ? idx[d.step_id] : 0;
    var sugg = [], groups = {}, order = [];
    M.forEach(function(m, i){
      if (m.t && m.t.indexOf(tp) < 0) return;
      var st = typeof m.s === "object" ? (tp === "visa" ? m.s.visa : m.s.autre) : m.s;
      if (!st || idx[st] == null) return;
      var o = '<option value="'+i+'">'+esc(m.l)+'</option>';
      // Suggestions : messages de l'étape actuelle et des 2 suivantes (hors clôture)
      if (idx[st] >= ci && idx[st] <= ci + 2 && st !== 13) sugg.push(o);
      else { if (!groups[m.g]) { groups[m.g] = []; order.push(m.g); } groups[m.g].push(o); }
    });
    if (!sugg.length && !order.length) return "";
    return '<label>Message type <small>suggestions adaptées à l\'étape actuelle ; l\'étape et le message se remplissent, modifiables avant d\'enregistrer</small><select id="tplSel"><option value="">Choisir un message type…</option>' +
      (sugg.length ? '<optgroup label="Suggérés pour la suite du dossier">'+sugg.join("")+'</optgroup>' : '') +
      order.map(function(g){ return '<optgroup label="Autres : '+esc(g)+'">'+groups[g].join("")+'</optgroup>'; }).join("") + '</select></label>';
  }
  function profilCard(p, d){
    var P = window.EA_PROFIL; if (!P) return "";
    var det = p.details || {}, c = P.completion(det, d.type_projet);
    var any = Object.keys(det).some(function(k){ return String(det[k] || "").trim(); });
    var tables = P.sections(d.type_projet).map(function(sec){
      return '<section class="p-card ad-pt"><h3 class="ad-h">'+esc(sec.t)+'</h3><table class="ad-table"><tbody>' + sec.f.map(function(x){
        var v = String(det[x.k] || "").trim();
        if (v && x.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = v.split("-").reverse().join("/");
        return '<tr><th scope="row">'+esc(x.l)+'</th><td>'+(v ? esc(v) : '<span class="ad-empty">'+(x.req ? 'À compléter' : '—')+'</span>')+'</td></tr>';
      }).join("") + '</tbody></table></section>';
    }).join("");
    return '<div class="ad-kpis ad-kpis2"><div><small>Profil</small><b>'+(c.done ? 'Complet' : 'Complété à '+c.pct+' %')+'</b></div><div><small>Dernière mise à jour</small><b>'+(p.details_updated_at ? fdate(p.details_updated_at) : '—')+'</b></div></div>' +
      (any ? '<div class="ad-ptables">'+tables+'</div>' : '<section class="p-card"><p class="p-muted" style="margin:0">Le client n\'a pas encore rempli son profil.</p></section>');
  }
  // Liste longue : les N premiers éléments, le reste replié
  function moreList(items, n, label, cls){
    if (items.length <= n) return items.join("");
    return items.slice(0, n).join("") + '<li class="ad-more-li"><details><summary>'+label+' ('+(items.length - n)+' de plus)</summary><ul class="'+(cls || "p-hist")+'">'+items.slice(n).join("")+'</ul></details></li>';
  }
  var DT = { id: null, tab: "suivi" };
  var TYPE_NOM = { etudes: "Études à l'étranger", bourse: "Bourse gouvernementale", travail: "Contrat de travail", visa: "Assistance visa" };
  var ASK = function(o){ return window.EA_ASK ? window.EA_ASK(o) : Promise.resolve({ ok: confirm(o.titre), valeur: "" }); };
  function initials(n){ return String(n || "?").trim().split(/\s+/).map(function(w){ return w.charAt(0); }).join("").slice(0, 2).toUpperCase(); }

  function detail(id, notice){
    var d = S.dossiers.filter(function(x){ return x.id === id; })[0]; if (!d) return;
    if (DT.id !== id) { DT.id = id; DT.tab = "suivi"; DT.pedit = false; DT.dep = false; }
    var p = d.profiles, body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement du dossier…</div>';
    Promise.all([
      sb.from("documents").select("*").eq("dossier_id", id).order("uploaded_at",{ascending:false}),
      sb.from("dossier_events").select("*").eq("dossier_id", id).order("created_at",{ascending:false}),
      sb.from("notes_internes").select("*").eq("dossier_id", id).order("created_at",{ascending:false}),
      sb.from("paiements").select("*").eq("dossier_id", id).order("created_at")
    ]).then(function(r){
      for (var i=0;i<r.length;i++) if (r[i].error) throw r[i].error;
      var docs = r[0].data.filter(function(x){ return x.source !== "agence"; }), agDocs = r[0].data.filter(function(x){ return x.source === "agence"; }), evs = r[1].data, notes = r[2].data, pays = r[3].data;
      var tp = d.type_projet || "etudes", bourse = tp === "bourse", AGT = AG_TYPES[tp] || AG_TYPES.etudes;
      var presets = bourse ? [["Frais d'accompagnement (3 programmes)", S.fees.frais_bourse_accomp || 200000]] :
        [["Frais de procédure – 1re tranche",""],["Frais de procédure – 2e tranche",""],["Frais de procédure – 3e tranche",""],["Frais de procédure – solde",""]];
      var wa = waNum(p.phone);
      var steps = S.steps.filter(function(s){ return !s.types || s.types.indexOf(tp) > -1 || s.id === d.step_id; });
      var ci = 0; steps.forEach(function(s, i){ if (s.id === d.step_id) ci = i; });
      var last = ci === steps.length - 1, next = steps[ci + 1];
      var nTodo = docs.filter(function(x){ return x.status === "recu"; }).length;
      var nRedo = docs.filter(function(x){ return x.status === "a_refaire"; }).length;
      var pDecl = pays.filter(function(x){ return x.status === "declare"; }).length;
      var pWait = pays.filter(function(x){ return x.status === "en_attente"; }).length;
      var paid = pays.filter(function(x){ return x.status === "confirme"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
      var due = pays.filter(function(x){ return x.status === "en_attente" || x.status === "declare"; }).reduce(function(a, x){ return a + (x.montant || 0); }, 0);
      var pc = window.EA_PROFIL ? window.EA_PROFIL.completion(p.details, tp) : { pct: 0, done: false };

      // En-tête du dossier
      var head = '<section class="ad-head">' +
        '<div class="ad-id"><span class="ad-av">'+esc(initials(p.full_name))+'</span><div><h2>'+esc(p.full_name)+'</h2>' +
          '<p>'+esc(d.numero)+' · '+esc(TYPE_NOM[tp])+(d.destination ? ' · '+esc(d.destination) : '')+(d.programme ? ' · '+esc(d.programme) : '')+'</p></div></div>' +
        '<div class="ad-contact">' +
          (p.phone ? '<a href="tel:'+esc(String(p.phone).replace(/\s/g,""))+'">'+svg("phone",16)+esc(p.phone)+'</a>' : '') +
          (wa ? '<a target="_blank" rel="noopener" href="https://wa.me/'+wa+'">'+svg("wa",16)+'WhatsApp</a>' : '') +
          (p.email ? '<a href="mailto:'+esc(p.email)+'">'+svg("mail",16)+esc(p.email)+'</a>' : '') +
        '</div>' +
        '<div class="ad-agent">'+svg("user",16)+'<label>Agent en charge<select id="agSel"><option value="">— Personne —</option>' +
          S.agents.map(function(a){ return '<option value="'+a.id+'"'+(a.id === d.agent_id ? ' selected' : '')+'>'+esc(a.full_name || a.email)+(a.id === S.me ? ' (moi)' : '')+'</option>'; }).join("") + '</select></label>' +
          (d.agent_id !== S.me ? '<button class="btn btn-line sm" id="agMe">Je m\'en charge</button>' : '') + '</div>' +
        '<div class="ad-flags">' +
          (d.submitted_at ? '<span class="p-badge ok">Soumis le '+fdate(d.submitted_at)+'</span>' : '<span class="p-badge none">Non soumis</span>') +
          (nTodo ? '<span class="p-badge wait">'+nTodo+' document'+(nTodo>1?'s':'')+' à vérifier</span>' : '') +
          (pDecl ? '<span class="p-badge redo">Paiement à confirmer</span>' : '') +
          (ppAlerte(d) ? '<span class="p-badge redo">'+esc(ppTexte(ppAlerte(d)))+'</span>' : '') +
          '<span class="p-badge none">Inscrit le '+fdate(p.created_at)+'</span>' +
          (p.partner_code ? '<span class="p-badge none">Partenaire '+esc(p.partner_code)+'</span>' : '') +
        '</div>' +
        '<div class="ad-prog"><div class="cs-segs" style="grid-template-columns:repeat('+steps.length+',minmax(0,1fr))">' +
          steps.map(function(s, i){ return '<i class="'+(i < ci || last ? "d" : i === ci ? "c" : "")+'" title="'+esc(s.label)+'"></i>'; }).join("") + '</div>' +
          '<p>Étape <b>'+(ci+1)+'</b> sur '+steps.length+' · <b>'+esc(steps[ci] ? steps[ci].label : "")+'</b>'+(next ? '<span> · ensuite : '+esc(next.label)+'</span>' : '')+'</p></div>' +
      '</section>';

      var TABS = [["suivi","Suivi",0],["docs","Documents",nTodo],["pay","Paiements",pDecl],["profil","Profil",pc.done ? 0 : pc.pct+" %"],["notes","Notes",notes.length]];
      var tabs = '<nav class="ad-tabs" aria-label="Dossier">' + TABS.map(function(t){ return '<button data-dt="'+t[0]+'" class="'+(DT.tab===t[0]?'on':'')+'">'+t[1]+(t[2] ? '<i>'+t[2]+'</i>' : '')+'</button>'; }).join("") + '</nav>';

      // Onglet Suivi : mise à jour + historique
      var vSuivi = '<div class="ad-grid"><section class="p-card"><h3 class="ad-h">Mettre à jour le dossier</h3>' +
          '<form id="fD" class="p-form">' + tplSelect(d) +
            '<label>Étape du dossier<select name="step">'+steps.map(function(s, i){ return '<option value="'+s.id+'"'+(s.id===d.step_id?' selected':'')+'>'+(i+1)+'. '+esc(s.label)+'</option>'; }).join("")+'</select></label>' +
            '<label>Message au client <small>visible dans son espace et envoyé par e-mail</small><textarea name="message" rows="4" placeholder="Choisissez un message type ou écrivez le vôtre."></textarea></label>' +
            '<details class="ad-more"><summary>Modifier le projet (type, destination, programme)</summary>' +
              '<label>Type de projet<select name="type">'+["etudes","bourse","travail","visa"].map(function(k){ return '<option value="'+k+'"'+(tp===k?' selected':'')+'>'+TYPE_NOM[k]+'</option>'; }).join("")+'</select></label>' +
              '<div class="a-2"><label>Destination<input name="destination" value="'+esc(d.destination)+'"></label><label>Programme / établissement<input name="programme" value="'+esc(d.programme)+'"></label></div>' +
            '</details>' +
            '<button class="btn btn-t" type="submit">Enregistrer et prévenir le client</button></form></section>' +
        '<section class="p-card"><h3 class="ad-h">Historique visible par le client</h3>' + (function(){
            var rl = S.relances.filter(function(x){ return x.dossier_id === d.id; });
            if (!rl.length) return '';
            var K = { documents: "dossier non soumis", paiement: "paiement en attente", a_refaire: "document à renvoyer" };
            return '<p class="ad-rel">'+svg("mail",15)+rl.length+' relance'+(rl.length > 1 ? 's' : '')+' automatique'+(rl.length > 1 ? 's' : '')+' envoyée'+(rl.length > 1 ? 's' : '')+' · dernière le '+fdate(rl[0].sent_at)+' ('+K[rl[0].kind]+')</p>';
          })() +
          (evs.length ? '<ul class="p-hist">'+moreList(evs.map(function(e){ return '<li><span class="hd"></span><div><small>'+fdate(e.created_at,true)+par(e.created_by)+'</small><b>'+esc(stepLabel(e.step_id) || "Mise à jour")+'</b>'+(e.message?'<p>'+esc(e.message)+'</p>':'')+'</div></li>'; }), 5, "Voir l'historique plus ancien")+'</ul>' : '<p class="p-muted">Aucun message pour l\'instant.</p>') +
        '</section></div>';

      // Onglet Documents
      var vDocs = '<section class="p-card"><div class="ad-h2"><h3 class="ad-h">'+docs.length+' document'+(docs.length>1?'s':'')+'</h3>' +
          (docs.some(function(x){ return !x.archived_at; }) || agDocs.some(function(x){ return !x.archived_at; }) ? '<button class="btn btn-line sm" id="zipOne">'+svg("doc",16)+'Tout télécharger (ZIP)</button>' : '') +
          '<span class="p-muted">'+(nTodo ? nTodo+' à vérifier · ' : '')+(nRedo ? nRedo+' à refaire chez le client' : 'Aucun en attente chez le client')+'</span></div>' +
        (docs.length ? docs.map(function(x){
          return '<div class="ad-doc"><span class="fi">'+svg("doc",18)+'</span>' +
            '<div class="ad-doc-t"><b>'+esc(x.doc_type)+'</b> <span class="p-badge '+ST[x.status][0]+'">'+ST[x.status][1]+'</span>' + (x.created_by && x.created_by !== d.student_id && agentNom(x.created_by) ? ' <span class="p-badge agent">'+svg("user",12)+'Déposé par '+esc(agentNom(x.created_by))+'</span>' : '') +
              '<small>'+esc(x.file_name)+' · '+fsize(x.size_bytes)+' · '+fdate(x.uploaded_at, true)+(x.reviewed_by && x.status !== "recu" ? ' · '+(x.status === "valide" ? 'validé' : 'à refaire')+' par '+esc(agentNom(x.reviewed_by)) : '')+'</small>' +
              (x.commentaire && x.status === "a_refaire" ? '<em class="p-com">'+svg("info",14)+esc(x.commentaire)+'</em>' : '') + '</div>' +
            '<div class="ad-doc-a">' + (x.archived_at ? '<span class="p-badge none">Archivé le '+fdate(x.archived_at)+'</span>' : '<button class="btn btn-line sm" data-open="'+esc(x.file_path)+'">Ouvrir</button>') +
              (x.archived_at ? '' : (x.status !== "valide" ? '<button class="btn btn-t sm" data-ok="'+x.id+'">Valider</button>' : '') +
              (x.status !== "a_refaire" ? '<button class="btn btn-o sm" data-redo="'+x.id+'" data-type="'+esc(x.doc_type)+'">À refaire</button>' : '')) +
              '<button class="p-ic del" data-rm="'+x.id+'" data-path="'+esc(x.file_path)+'" data-type="'+esc(x.doc_type)+'" title="Supprimer" aria-label="Supprimer le document">'+svg("x",16)+'</button></div></div>';
        }).join("") : '<p class="p-muted">Aucun document déposé pour l\'instant.</p>') + '</section>' +
        (function(){
          var V = tp === "visa", REQd = (V ? CFG.documentsVisaObligatoires : CFG.documentsObligatoires) || [], OPTd = (V ? CFG.documentsVisaFacultatifs : CFG.documentsFacultatifs) || ["Autre document"];
          function etat(t){
            var mine = docs.filter(function(x){ return x.doc_type === t; });
            if (mine.some(function(x){ return x.status === "valide"; })) return ["ok", "Validé"];
            if (mine.some(function(x){ return x.status === "recu"; })) return ["wait", "À vérifier"];
            if (mine.some(function(x){ return x.status === "a_refaire"; })) return ["redo", "À refaire"];
            return ["none", "Manquant"];
          }
          function chip(t){ var e = etat(t); return '<li><span>'+esc(t)+'</span><span class="p-badge '+e[0]+'">'+e[1]+'</span></li>'; }
          function opt(t){ var e = etat(t); return '<option value="'+esc(t)+'">'+esc(t)+' — '+e[1].toLowerCase()+'</option>'; }
          return '<section class="p-card"><h3 class="ad-h">Pièces du dossier</h3>' +
            '<div class="ad-pieces"><div><h4 class="ad-sub">À fournir maintenant</h4><ul class="ad-plist">'+REQd.map(chip).join("")+'</ul></div>' +
            '<div><h4 class="ad-sub">À fournir ensuite</h4><ul class="ad-plist">'+OPTd.map(chip).join("")+'</ul></div></div>' +
            '<details class="ad-more ad-dep"'+(DT.dep ? ' open' : '')+'><summary>'+svg("plus",16)+'Déposer un document pour l\'étudiant</summary>' +
            '<p class="p-muted" style="font-size:.86rem">Pour un client qui vous apporte ses papiers ou préfère que vous le fassiez. Le document compte dans ses pièces et l\'étudiant le voit dans son espace. Les photos et les PDF lourds sont allégés automatiquement.</p>' +
            '<form id="fDep" class="p-form"><div class="ad-fgrid"><label>Pièce<select name="piece" required><option value="">Choisir…</option><optgroup label="À fournir maintenant">'+REQd.map(opt).join("")+'</optgroup><optgroup label="À fournir ensuite">'+OPTd.map(opt).join("")+'</optgroup></select></label>' +
            '<label>Fichier <small>PDF, JPG ou PNG · photo possible depuis le téléphone</small><input type="file" name="f" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*" required></label></div>' +
            '<label class="ad-check"><input type="checkbox" name="ok" checked> Marquer directement comme validé <small>(document vérifié à l\'agence)</small></label>' +
            '<div id="depMsg"></div><button class="btn btn-t" type="submit">'+svg("doc",16)+'Déposer pour l\'étudiant</button></form></details></section>';
        })() +
        '<section class="p-card"><h3 class="ad-h">Envoyer un document à l\'étudiant</h3>' +
          '<form id="fSend" class="p-form"><div class="ad-fgrid"><div class="ad-typ"><label>Type de document <small>suggestions pour un dossier '+esc((TYPE_NOM[tp] || "").toLowerCase())+'</small><select name="sel" required><option value="">Choisir…</option>' +
            AGT.t.filter(function(t){ return t !== "Autre document"; }).map(function(t){ return '<option>'+esc(t)+'</option>'; }).join("") + '<option value="__autre">Autre… (écrire le type)</option></select></label>' +
            '<label class="ad-autre" hidden>Préciser le type<input name="type" maxlength="80" placeholder="Ex. : Attestation de logement"></label></div>' +
            '<label>Fichier <small>PDF, JPG ou PNG · 3 Mo maximum</small><input type="file" name="f" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required></label></div>' +
            '<label>Message à l\'étudiant <small>facultatif, joint à l\'e-mail de notification</small><textarea name="msg" rows="2" maxlength="500" placeholder="Ex. : '+esc(AGT.msg)+'"></textarea></label>' +
            '<button class="btn btn-t" type="submit">'+svg("mail",16)+'Envoyer à l\'étudiant</button></form>' +
          '<p class="p-muted" style="font-size:.85rem">L\'étudiant le retrouve dans son espace, rubrique Documents, et reçoit un e-mail. Il peut le télécharger mais pas le supprimer.</p>' +
          (agDocs.length ? '<h4 class="ad-sub">Déjà envoyés</h4>' + agDocs.map(function(x){
            return '<div class="ad-doc"><span class="fi">'+svg("mail",18)+'</span><div class="ad-doc-t"><b>'+esc(x.doc_type)+'</b> <span class="p-badge '+(x.vu_at ? 'ok">Vu le '+fdate(x.vu_at) : 'none">Pas encore ouvert')+'</span>' +
              '<small>'+esc(x.file_name)+' · '+fsize(x.size_bytes)+' · envoyé le '+fdate(x.uploaded_at, true)+(x.created_by ? ' par '+esc(agentNom(x.created_by)) : '')+'</small>' + (x.message ? '<em class="ad-agmsg">'+esc(x.message)+'</em>' : '') + '</div>' +
              '<div class="ad-doc-a">' + (x.archived_at ? '<span class="p-badge none">Archivé</span>' : '<button class="btn btn-line sm" data-open="'+esc(x.file_path)+'">Ouvrir</button>') + '<button class="p-ic del" data-agrm="'+x.id+'" data-path="'+esc(x.file_path)+'" title="Retirer" aria-label="Retirer ce document">'+svg("x",16)+'</button></div></div>';
          }).join("") : '') + '</section>';

      // Onglet Paiements
      var vPay = '<div class="ad-kpis"><div><small>Payé</small><b>'+fcfa(paid)+'</b></div><div><small>En attente</small><b>'+fcfa(due)+'</b></div><div><small>Demandes</small><b>'+pays.filter(function(x){ return x.status !== "annule"; }).length+'</b></div></div>' +
        '<section class="p-card"><h3 class="ad-h">Paiements</h3>' +
        (pays.length ? pays.map(function(x){
          return '<div class="ad-pay"><div class="ad-pay-t"><b>'+esc(x.libelle)+'</b><span class="p-badge '+PAY[x.status][0]+'">'+PAY[x.status][1]+'</span>' +
            '<small>Demandé le '+fdate(x.created_at)+(x.ref?' · Réf. : '+esc(x.ref):'')+(x.confirmed_at?' · Confirmé le '+fdate(x.confirmed_at)+(x.confirmed_by ? ' par '+esc(agentNom(x.confirmed_by)) : ''):'')+'</small></div>' +
            '<b class="ad-pay-m">'+fcfa(x.montant)+'</b>' +
            (x.status === "confirme" ? (function(){ var rc = agDocs.filter(function(y){ return y.paiement_id === x.id; })[0];
              return '<div class="ad-pay-a">' + (rc ? '<button class="btn btn-line sm" data-open="'+esc(rc.file_path)+'">'+svg("doc",15)+'Reçu '+esc(x.recu_numero || "")+'</button>' : '<button class="btn btn-t sm" data-mkrc="'+x.id+'">'+svg("doc",15)+'Établir et envoyer le reçu</button>') + '</div>'; })() : '') +
            ((x.status === "en_attente" || x.status === "declare") ? '<div class="ad-pay-a"><button class="btn btn-t sm" data-payok="'+x.id+'">Confirmer reçu</button>' +
              (x.status === "en_attente" ? '<button class="btn btn-line sm" data-payre="'+x.id+'">Renvoyer les consignes</button>' : '') +
              '<button class="btn btn-line sm" data-paycx="'+x.id+'">Annuler</button></div>' : '') + '</div>';
        }).join("") : '<p class="p-muted">Aucun paiement pour l\'instant. La première demande part automatiquement à la soumission du dossier.</p>') +
        '</section><section class="p-card"><h3 class="ad-h">Demander un paiement</h3>' +
          '<form id="fPayReq" class="a-payreq"><input name="lib" list="payPresets" placeholder="Objet du paiement" required>' +
            '<datalist id="payPresets">'+presets.map(function(x){ return '<option value="'+esc(x[0])+'">'; }).join("")+'</datalist>' +
            '<input name="mt" type="number" min="500" step="500" placeholder="Montant (FCFA)" required><button class="btn btn-o sm" type="submit">Envoyer la demande</button></form>' +
          '<p class="p-muted" style="font-size:.85rem;margin:10px 0 0">Le client reçoit la demande et les consignes de paiement par e-mail.</p></section>';

      var vProfil = DT.pedit ? (function(){
          var P = window.EA_PROFIL, det = p.details || {};
          return '<form id="fAP" class="cs-pform" novalidate><section class="p-card"><h3 class="ad-h">Profil de '+esc(p.full_name || "l'étudiant")+'</h3>' +
            '<p class="p-muted" style="font-size:.86rem;margin:-4px 0 12px">Vous remplissez le profil à la place de l\'étudiant. Il le verra dans son espace, et l\'historique indiquera « Profil complété par l\'agence ».</p>' +
            '<div class="cs-fgrid"><label><span>Nom et prénom</span><input name="__nom" maxlength="120" value="'+esc(p.full_name || "")+'"></label><label><span>Téléphone</span><input name="__tel" type="tel" maxlength="40" value="'+esc(p.phone || "")+'"></label></div></section>' +
            P.sections(tp).map(function(sec){ return '<section class="p-card"><h3 class="ad-h">'+esc(sec.t)+'</h3><div class="cs-fgrid">'+sec.f.map(function(x){ return P.field(x, det[x.k], "ap_"); }).join("")+'</div></section>'; }).join("") +
            '<div id="apMsg"></div><div class="cs-save"><button class="btn btn-o" type="submit">Enregistrer le profil</button><button class="btn btn-line" type="button" id="apCancel">Annuler</button></div></form>';
        })() : '<div class="ad-pact"><button class="btn btn-line sm" id="apEdit">'+svg("doc",16)+((p.details && Object.keys(p.details).length) ? 'Modifier son profil' : 'Remplir son profil à sa place')+'</button>' + (p.details_updated_by && agentNom(p.details_updated_by) ? '<small class="p-muted">Dernière modification par '+esc(agentNom(p.details_updated_by))+'</small>' : '') + '</div>' + profilCard(p, d);
      var vNotes = '<section class="p-card"><h3 class="ad-h">Notes internes</h3><p class="p-muted" style="font-size:.85rem;margin:-4px 0 12px">Visibles par l\'équipe uniquement : le client ne les voit pas.</p>' +
        '<form id="fN" class="a-note-f"><input name="n" placeholder="Ajouter une note (appel, rendez-vous, relance…)" required><button class="btn btn-t sm" type="submit">Ajouter</button></form>' +
        (notes.length ? '<ul class="a-notes">'+moreList(notes.map(function(n){ return '<li><small>'+fdate(n.created_at,true)+par(n.created_by)+'</small>'+esc(n.content)+'</li>'; }), 6, "Notes plus anciennes", "a-notes")+'</ul>' : '') + '</section>';

      var V = { suivi: vSuivi, docs: vDocs, pay: vPay, profil: vProfil, notes: vNotes };
      body.innerHTML = (notice||"") + '<button class="p-link" id="back" style="margin-bottom:12px">← Retour à la liste</button>' + head + tabs + '<div class="ad-body">' + (V[DT.tab] || vSuivi) + '</div>';

      document.getElementById("back").onclick = function(){ DT.id = null; loadAll().then(render); };
      body.querySelectorAll("[data-dt]").forEach(function(b){ b.onclick = function(){ DT.tab = b.dataset.dt; detail(id); }; });

      var f = document.getElementById("fD");
      if (f) {
        var tsel = document.getElementById("tplSel");
        if (tsel) tsel.addEventListener("change", function(){
          var m = (window.EA_MODELES || [])[+tsel.value]; if (!m) return;
          var st = typeof m.s === "object" ? (tp === "visa" ? m.s.visa : m.s.autre) : m.s;
          if (f.step.querySelector('option[value="'+st+'"]')) f.step.value = st;
          f.message.value = m.m.replace(/\{prenom\}/g, prenomDe(p.full_name)).replace(/ ,/g, ",").replace(/\s+!/g, " !");
          f.message.focus();
        });
        f.addEventListener("submit", function(e){
          e.preventDefault();
          var upd = { step_id: +f.step.value, type_projet: f.type.value, destination: f.destination.value.trim(), programme: f.programme.value.trim(), message: f.message.value.trim() };
          sb.from("dossiers").update(upd).eq("id", id).then(function(r){
            if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
            Object.assign(d, upd);
            detail(id, alertBox("ok", upd.message ? "Dossier mis à jour. Le client a été prévenu par e-mail." : "Dossier mis à jour."));
          });
        });
      }
      var zo = body.querySelector("#zipOne"); if (zo) zo.onclick = function(){ zipDocs(zo, [d]); };
      body.querySelectorAll("[data-open]").forEach(function(b){ b.onclick = function(){ sb.storage.from("documents").createSignedUrl(b.dataset.open, 300).then(function(r){ if (!r.error) window.open(r.data.signedUrl, "_blank", "noopener"); }); }; });
      body.querySelectorAll("[data-ok]").forEach(function(b){ b.onclick = function(){ setDoc(b.dataset.ok, "valide", "", id); }; });
      body.querySelectorAll("[data-redo]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Document à refaire : " + b.dataset.type, texte: "Le client reçoit ce message par e-mail et le voit sous le document dans son espace.",
          champ: { aide: "Ce qu'il doit corriger", valeur: "", suggestions: ["Document illisible : merci de le scanner à nouveau.", "Document incomplet : il manque des pages.", "Document expiré : merci d'envoyer une version valide.", "Ce n'est pas le bon document."] },
          ok: "Envoyer au client" }).then(function(a){ if (a.ok) setDoc(b.dataset.redo, "a_refaire", a.valeur || "Merci de renvoyer ce document.", id); });
      }; });
      body.querySelectorAll("[data-rm]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Supprimer ce document ?", texte: "Il sera effacé définitivement du site (pensez à le télécharger avant si besoin). Si vous écrivez un message, le client est prévenu par e-mail ; sinon, rien ne lui est envoyé.",
          champ: { aide: "Message au client (facultatif)", valeur: "" }, ok: "Supprimer", danger: true }).then(function(a){
          if (!a.ok) return;
          sb.from("documents").delete().eq("id", b.dataset.rm).then(function(){ return sb.storage.from("documents").remove([b.dataset.path]); }).then(function(){
            if (!a.valeur) return;
            return sb.from("dossiers").update({ message: "Document supprimé (" + b.dataset.type + ") : " + a.valeur }).eq("id", id);
          }).then(function(){ loadAll().then(function(){ detail(id, alertBox("ok", a.valeur ? "Document supprimé. Le client a été prévenu par e-mail." : "Document supprimé.")); }); });
        });
      }; });
      function payCall(fn, args, ok){ return sb.rpc(fn, args).then(function(r){
        if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
        loadAll().then(function(){ detail(id, alertBox("ok", ok)); }); }); }
      body.querySelectorAll("[data-payok]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Confirmer la réception du paiement ?", texte: "Le client est prévenu par e-mail.", ok: "Confirmer reçu" }).then(function(a){
          if (!a.ok) return;
          sb.rpc("confirm_paiement", { p_id: b.dataset.payok }).then(function(r){
            if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
            var x = pays.filter(function(y){ return y.id === b.dataset.payok; })[0];
            b.disabled = true; b.textContent = "Reçu en cours…";
            recu(x, d).then(function(n){ loadAll().then(function(){ DT.tab = "pay"; detail(id, alertBox("ok", "Paiement confirmé. Le reçu n° " + n + " a été envoyé dans l'espace de l'étudiant, qui est prévenu par e-mail.")); }); },
              function(e){ loadAll().then(function(){ DT.tab = "pay"; detail(id, alertBox("err", "Paiement confirmé et client prévenu, mais le reçu n'a pas pu être établi (" + errFr(e) + "). Utilisez « Établir et envoyer le reçu ».")); }); });
          }); }); }; });
      body.querySelectorAll("[data-mkrc]").forEach(function(b){ b.onclick = function(){
        var x = pays.filter(function(y){ return y.id === b.dataset.mkrc; })[0]; b.disabled = true; b.textContent = "Reçu en cours…";
        recu(x, d).then(function(n){ loadAll().then(function(){ DT.tab = "pay"; detail(id, alertBox("ok", "Reçu n° " + n + " envoyé dans l'espace de l'étudiant, qui est prévenu par e-mail.")); }); },
          function(e){ b.disabled = false; body.insertAdjacentHTML("afterbegin", alertBox("err", "Le reçu n'a pas pu être établi : " + errFr(e))); });
      }; });
      function setAgent(aid, msg){
        sb.from("dossiers").update({ agent_id: aid || null }).eq("id", d.id).then(function(r){
          if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
          loadAll().then(function(){ detail(id, alertBox("ok", msg)); });
        });
      }
      var agSel = document.getElementById("agSel");
      if (agSel) agSel.onchange = function(){ setAgent(agSel.value, agSel.value ? "Dossier confié à " + agentNom(agSel.value) + "." : "Plus aucun agent en charge de ce dossier."); };
      var agMe = document.getElementById("agMe");
      if (agMe) agMe.onclick = function(){ setAgent(S.me, "Vous êtes maintenant en charge de ce dossier."); };
      var ape = document.getElementById("apEdit"); if (ape) ape.onclick = function(){ DT.pedit = true; DT.tab = "profil"; detail(id); };
      var apc = document.getElementById("apCancel"); if (apc) apc.onclick = function(){ DT.pedit = false; detail(id); };
      var fap = document.getElementById("fAP");
      if (fap) fap.addEventListener("submit", function(e){
        e.preventDefault();
        var det = {}, nom = "", tel = "";
        Array.prototype.forEach.call(fap.elements, function(el){ if (!el.name) return; if (el.name === "__nom") nom = el.value.trim(); else if (el.name === "__tel") tel = el.value.trim(); else det[el.name] = el.value.trim(); });
        var b = fap.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Enregistrement…";
        sb.rpc("agence_maj_profil", { p_id: d.student_id, det: det, nom: nom, tel: tel }).then(function(r){
          if (r.error) { b.disabled = false; b.textContent = "Enregistrer le profil"; document.getElementById("apMsg").innerHTML = alertBox("err", errFr(r.error)); return; }
          var c = window.EA_PROFIL.completion(det, tp);
          DT.pedit = false; DT.tab = "profil";
          loadAll().then(function(){ detail(id, alertBox(c.done ? "ok" : "info", c.done ? "Profil enregistré et complet." : "Profil enregistré. Il reste : " + c.missing.join(", ") + ".")); });
        });
      });
      var fdp = document.getElementById("fDep");
      if (fdp) fdp.addEventListener("submit", function(e){
        e.preventDefault();
        var t = fdp.piece.value, f0 = fdp.f.files[0], btn = fdp.querySelector("[type=submit]"), m = document.getElementById("depMsg");
        if (!t || !f0) return;
        if (f0.size > 15 * 1024 * 1024) { m.innerHTML = alertBox("err", "Fichier trop lourd (plus de 15 Mo)."); return; }
        btn.disabled = true; btn.textContent = "Préparation…";
        var comp = window.EA_COMPRESS || function(x){ return Promise.resolve(x); };
        comp(f0, function(i, n){ btn.textContent = "Optimisation (page " + i + "/" + n + ")…"; }).then(function(f){
          if (f.size > 3 * 1024 * 1024) throw new Error("Ce fichier dépasse 3 Mo même après allègement. Scannez-le en qualité standard puis réessayez.");
          btn.textContent = "Envoi…";
          var safe = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80);
          var path = d.student_id + "/" + Date.now() + "-" + safe, ok = fdp.ok.checked;
          return sb.storage.from("documents").upload(path, f, { contentType: f.type || undefined, upsert: false }).then(function(r){
            if (r.error) throw r.error;
            var row = { dossier_id: d.id, student_id: d.student_id, doc_type: t, file_path: path, file_name: f.name, size_bytes: f.size, status: ok ? "valide" : "recu", source: "etudiant" };
            if (ok) { row.reviewed_by = S.me; row.reviewed_at = new Date().toISOString(); }
            return sb.from("documents").insert(row).then(function(r2){
              if (r2.error) { sb.storage.from("documents").remove([path]); throw r2.error; }
              var old = docs.filter(function(x){ return x.doc_type === t && x.status === "a_refaire"; });
              if (!old.length) return;
              return sb.from("documents").delete().in("id", old.map(function(x){ return x.id; })).then(function(){ return sb.storage.from("documents").remove(old.map(function(x){ return x.file_path; })); });
            });
          });
        }).then(function(){
          DT.dep = true; DT.tab = "docs";
          loadAll().then(function(){ detail(id, alertBox("ok", "« " + t + " » déposé dans le dossier de l'étudiant" + (fdp.ok.checked ? " et validé." : "."))); });
        }).catch(function(e2){ btn.disabled = false; btn.textContent = "Déposer pour l'étudiant"; m.innerHTML = alertBox("err", errFr(e2)); });
      });
      var fs = document.getElementById("fSend");
      if (fs) fs.sel.addEventListener("change", function(){
        var autre = fs.sel.value === "__autre", box = fs.querySelector(".ad-autre");
        box.hidden = !autre; fs.type.required = autre; if (autre) fs.type.focus();
      });
      if (fs) fs.addEventListener("submit", function(e){
        e.preventDefault();
        var typeDoc = fs.sel.value === "__autre" ? fs.type.value.trim() : fs.sel.value;
        if (!typeDoc) return;
        var f = fs.f.files[0], btn = fs.querySelector("[type=submit]");
        if (!f) return;
        if (f.size > 3 * 1024 * 1024) return body.insertAdjacentHTML("afterbegin", alertBox("err", "Ce fichier dépasse 3 Mo. Réduisez-le (par exemple en PDF compressé) puis réessayez."));
        btn.disabled = true; btn.textContent = "Envoi…";
        envoyerDoc(d, typeDoc, f, f.name, fs.msg.value.trim(), null).then(function(){
          loadAll().then(function(){ DT.tab = "docs"; detail(id, alertBox("ok", "Document envoyé. L'étudiant le retrouve dans son espace et a été prévenu par e-mail.")); });
        }, function(e2){ btn.disabled = false; btn.textContent = "Envoyer à l'étudiant"; body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(e2))); });
      });
      body.querySelectorAll("[data-agrm]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Retirer ce document de l'espace de l'étudiant ?", texte: "Il ne pourra plus le télécharger.", ok: "Retirer", danger: true }).then(function(a){
          if (!a.ok) return;
          sb.from("documents").delete().eq("id", b.dataset.agrm).then(function(){ return sb.storage.from("documents").remove([b.dataset.path]); })
            .then(function(){ loadAll().then(function(){ DT.tab = "docs"; detail(id, alertBox("ok", "Document retiré.")); }); });
        });
      }; });
      body.querySelectorAll("[data-payre]").forEach(function(b){ b.onclick = function(){
        payCall("resend_paiement", { p_id: b.dataset.payre }, "Consignes renvoyées par e-mail."); }; });
      body.querySelectorAll("[data-paycx]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Annuler cette demande de paiement ?", ok: "Annuler la demande", danger: true }).then(function(a){
          if (a.ok) payCall("cancel_paiement", { p_id: b.dataset.paycx }, "Demande de paiement annulée."); }); }; });
      var fpr = document.getElementById("fPayReq");
      if (fpr) {
        fpr.lib.addEventListener("change", function(){ presets.forEach(function(x){ if (x[0] === fpr.lib.value && x[1] && !fpr.mt.value) fpr.mt.value = x[1]; }); });
        fpr.addEventListener("submit", function(e){
          e.preventDefault();
          ASK({ titre: "Envoyer cette demande de paiement ?", texte: "« " + fpr.lib.value.trim() + " » : " + fcfa(+fpr.mt.value) + ". Le client la reçoit par e-mail avec les consignes.", ok: "Envoyer" }).then(function(a){
            if (a.ok) payCall("request_paiement", { d_id: id, lib: fpr.lib.value.trim(), mt: +fpr.mt.value }, "Demande de paiement envoyée par e-mail."); });
        });
      }
      var fn = document.getElementById("fN");
      if (fn) fn.addEventListener("submit", function(e){
        e.preventDefault();
        sb.from("notes_internes").insert({ dossier_id: id, content: fn.n.value.trim() }).then(function(r){ if (!r.error) detail(id); });
      });
    }).catch(function(e){ body.innerHTML = alertBox("err", errFr(e)); });
  }
  function setDoc(docId, status, com, did){
    sb.from("documents").update({ status: status, commentaire: com, reviewed_at: new Date().toISOString() }).eq("id", docId).then(function(r){
      if (r.error) return alert(errFr(r.error));
      loadAll().then(function(){ detail(did); });
    });
  }

  /* ---------- Réglages + journal des e-mails ---------- */
  var KIND = { relance:"Relance automatique", document_agence:"Document envoyé à l'étudiant", maj:"Mise à jour du dossier", doc_a_refaire:"Document à refaire", soumission:"Confirmation de soumission", paiement_demande:"Demande de paiement", paiement_confirme:"Paiement confirmé", agence_soumission:"Agence : dossier soumis", agence_paiement:"Agence : paiement déclaré", agence_alerte:"Agence : alerte", agence_document:"Agence : document renvoyé" };
  /* ---------- Annonces (bandeau, accueil, page Actualités) ---------- */
  var ACAT = { nouveaute:"Nouveauté", candidatures:"Candidatures ouvertes", rentree:"Rentrée", bourse:"Bourse", recrutement:"Recrutement", evenement:"Événement", formation:"Formation" };
  var AEDIT = null;
  function annoncesView(notice){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement…</div>';
    sb.from("annonces").select("*").order("created_at", { ascending: false }).then(function(r){
      if (r.error) throw r.error;
      var list = r.data || [], today = new Date().toISOString().slice(0, 10);
      var a = AEDIT ? list.filter(function(x){ return x.id === AEDIT; })[0] || {} : {};
      function stat(x){
        if (!x.publie) return ["none","Masquée"];
        if (x.fin && x.fin < today) return ["none","Expirée"];
        return x.en_avant ? ["redo","En ligne · mise en avant"] : ["ok","En ligne"];
      }
      var LIENS = [["mon-espace.html?projet=etudes","Ouvrir un dossier études"],["mon-espace.html?projet=bourse","Ouvrir un dossier bourse"],["mon-espace.html?projet=travail","Ouvrir un dossier travail"],["mon-espace.html?projet=visa","Ouvrir un dossier visa"],["formations.html","Page Formations"],["bourses.html","Page Bourses"],["travail.html","Page Travail à l'étranger"],["etudes.html","Page Études"],["contact.html","Page Contact"],["https://wa.me/22651634444","WhatsApp de l'agence"]];
      var form = '<section class="p-card"><h3 class="ad-h">'+(AEDIT ? 'Modifier l\'annonce' : 'Nouvelle annonce')+'</h3>' +
        '<form id="fA" class="p-form">' +
          '<div class="ad-fgrid"><label>Titre <small>court et clair, 140 caractères max.</small><input name="titre" maxlength="140" required value="'+esc(a.titre || "")+'" placeholder="Ex. : Bourses Türkiye 2027 : candidatures ouvertes"></label>' +
          '<label>Catégorie<select name="categorie">'+Object.keys(ACAT).map(function(k){ return '<option value="'+k+'"'+(a.categorie===k?' selected':'')+'>'+ACAT[k]+'</option>'; }).join("")+'</select></label></div>' +
          '<label>Texte <small>quelques lignes ; 1 200 caractères max.</small><textarea name="texte" rows="4" maxlength="1200" placeholder="Qui peut postuler, jusqu\'à quand, comment nous contacter…">'+esc(a.texte || "")+'</textarea></label>' +
          '<div class="ad-fgrid"><label>Lien <small>facultatif : une page du site ou une adresse internet</small><input name="lien" list="annLiens" maxlength="500" value="'+esc(a.lien || "")+'" placeholder="Choisir ou coller un lien"><datalist id="annLiens">'+LIENS.map(function(l){ return '<option value="'+esc(l[0])+'">'+esc(l[1])+'</option>'; }).join("")+'</datalist></label>' +
          '<label>Texte du bouton <small>facultatif, ex. « Je postule »</small><input name="lien_label" maxlength="60" value="'+esc(a.lien_label || "")+'" placeholder="En savoir plus"></label></div>' +
          '<div class="ad-fgrid"><label>Date de fin <small>l\'annonce disparaît du site après cette date</small><input type="date" name="fin" value="'+esc(a.fin || "")+'"></label>' +
          '<div class="ad-checks"><label class="ad-check"><input type="checkbox" name="en_avant"'+(a.en_avant?' checked':'')+'> Mettre en avant <small>affichée dans le bandeau en haut de toutes les pages</small></label>' +
          '<label class="ad-check"><input type="checkbox" name="publie"'+(a.publie===false?'':' checked')+'> Publiée <small>décochez pour la préparer sans l\'afficher</small></label></div></div>' +
          '<details class="ad-more"'+(a.titre_en?' open':'')+'><summary>Version anglaise (remplie automatiquement si vide)</summary><label>Titre en anglais<input name="titre_en" maxlength="140" value="'+esc(a.titre_en || "")+'"></label><label>Texte en anglais<textarea name="texte_en" rows="3" maxlength="1200">'+esc(a.texte_en || "")+'</textarea></label></details>' +
          '<div class="ad-act"><button class="btn btn-t" type="submit">'+(AEDIT ? 'Enregistrer les modifications' : 'Publier l\'annonce')+'</button>'+(AEDIT ? '<button class="btn btn-line" type="button" id="aCancel">Annuler</button>' : '')+'</div>' +
        '</form></section>';
      var items = list.length ? list.map(function(x){
        var st = stat(x);
        return '<div class="ad-ann"><div class="ad-ann-t"><b>'+esc(x.titre)+'</b><div class="ad-flags"><span class="p-badge '+st[0]+'">'+st[1]+'</span><span class="p-badge none">'+esc(ACAT[x.categorie] || "")+'</span>'+(x.fin ? '<span class="p-badge none">Jusqu\'au '+fdate(x.fin)+'</span>' : '')+'</div><small>Créée le '+fdate(x.created_at)+'</small></div>' +
          '<div class="ad-doc-a"><button class="btn btn-line sm" data-aed="'+x.id+'">Modifier</button><button class="btn btn-line sm" data-apub="'+x.id+'" data-v="'+(x.publie?'0':'1')+'">'+(x.publie ? 'Masquer' : 'Publier')+'</button><button class="p-ic del" data-adel="'+x.id+'" aria-label="Supprimer l\'annonce" title="Supprimer">'+svg("x",16)+'</button></div></div>';
      }).join("") : '<p class="p-muted">Aucune annonce pour l\'instant. Votre première annonce apparaîtra sur l\'accueil et sur la page Actualités.</p>';
      body.innerHTML = (notice || "") + '<div class="ad-grid">' + form + '<section class="p-card"><div class="ad-h2"><h3 class="ad-h">Vos annonces</h3><a class="p-link" href="actualites.html" target="_blank" rel="noopener">Voir la page Actualités →</a></div>' + items + '</section></div>';
      function done(msg){ try { sessionStorage.removeItem("ea_ann"); } catch(e) {} AEDIT = null; annoncesView(alertBox("ok", msg)); }
      var f = document.getElementById("fA");
      f.addEventListener("submit", function(e){
        e.preventDefault();
        var row = { titre: f.titre.value.trim(), categorie: f.categorie.value, texte: f.texte.value.trim(), lien: f.lien.value.trim(), lien_label: f.lien_label.value.trim(), fin: f.fin.value || null, en_avant: f.en_avant.checked, publie: f.publie.checked, titre_en: f.titre_en.value.trim(), texte_en: f.texte_en.value.trim(), updated_at: new Date().toISOString() };
        var prev = AEDIT ? list.filter(function(x){ return x.id === AEDIT; })[0] || {} : {};
        // Version anglaise : faite automatiquement si elle est vide, ou si le français a changé sans que l'anglais ait été retouché
        function besoin(fr, en){ return row[fr] && (!row[en] || (prev[fr] && row[fr] !== prev[fr] && row[en] === (prev[en] || ""))); }
        var sbtn = f.querySelector('[type="submit"]'), sTxt = sbtn.textContent; sbtn.disabled = true; sbtn.textContent = "Traduction en anglais…";
        var echec = false;
        Promise.all([["titre","titre_en"],["texte","texte_en"]].map(function(c){
          if (!besoin(c[0], c[1])) return null;
          return traduire(row[c[0]]).then(function(e){ row[c[1]] = e; }, function(){ echec = true; });
        })).then(function(){
        sbtn.disabled = false; sbtn.textContent = sTxt;
        var q = AEDIT ? sb.from("annonces").update(row).eq("id", AEDIT) : sb.from("annonces").insert(row);
        q.then(function(r){ if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error))); done((AEDIT ? "Annonce modifiée." : (row.publie ? "Annonce publiée sur le site." : "Annonce enregistrée (masquée).")) + (echec ? " La version anglaise n'a pas pu être faite automatiquement : l'annonce reste en français sur le site anglais. Vous pouvez la remplir dans « Version anglaise »." : "")); });
        });
      });
      var ca = document.getElementById("aCancel"); if (ca) ca.onclick = function(){ AEDIT = null; annoncesView(); };
      body.querySelectorAll("[data-aed]").forEach(function(b){ b.onclick = function(){ AEDIT = b.dataset.aed; annoncesView(); window.scrollTo(0, 0); }; });
      body.querySelectorAll("[data-apub]").forEach(function(b){ b.onclick = function(){
        sb.from("annonces").update({ publie: b.dataset.v === "1", updated_at: new Date().toISOString() }).eq("id", b.dataset.apub).then(function(){ done(b.dataset.v === "1" ? "Annonce publiée." : "Annonce masquée."); });
      }; });
      body.querySelectorAll("[data-adel]").forEach(function(b){ b.onclick = function(){
        ASK({ titre: "Supprimer cette annonce ?", texte: "Elle disparaît définitivement du site.", ok: "Supprimer", danger: true }).then(function(r){
          if (r.ok) sb.from("annonces").delete().eq("id", b.dataset.adel).then(function(){ done("Annonce supprimée."); });
        });
      }; });
    }).catch(function(e){ body.innerHTML = alertBox("err", errFr(e)); });
  }


  /* ---------- Traduction automatique français → anglais (seulement les textes ajoutés par l'agence) ---------- */
  function decodeHtml(t){ var x = document.createElement("textarea"); x.innerHTML = t; return x.value; }
  function morceaux(t){ // MyMemory accepte environ 500 octets par demande : on découpe par phrases
    var out = [], cur = "";
    String(t).split(/(?<=[.!?;:])\s+|\n+/).forEach(function(p){
      if (!p) return;
      if (new Blob([cur + " " + p]).size > 450 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + " " + p : p;
    });
    if (cur) out.push(cur);
    return out;
  }
  function traduireUn(t){
    return fetch("https://api.mymemory.translated.net/get?langpair=fr|en&q=" + encodeURIComponent(t))
      .then(function(r){ return r.json(); })
      .then(function(j){
        var x = j && j.responseData && j.responseData.translatedText;
        if (!x || j.quotaFinished || +j.responseStatus !== 200 || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(x)) throw new Error("traduction");
        return decodeHtml(x);
      });
  }
  function traduire(t){
    t = String(t || "").trim(); if (!t) return Promise.resolve("");
    if (!/[a-zà-ÿ]{2}/i.test(t)) return Promise.resolve(t); // ex. « EN », « 日本語 »
    return Promise.all(morceaux(t).map(traduireUn)).then(function(p){ return p.join(" "); });
  }
  // Traduit les textes qui n'ont pas encore de version anglaise ; renvoie { carte, echecs }
  function traduireListe(textes, carte){
    var res = {}, echecs = 0, todo = [];
    textes.forEach(function(t){ t = String(t || "").trim(); if (!t || res[t] != null) return; if (carte && carte[t]) res[t] = carte[t]; else { res[t] = ""; todo.push(t); } });
    return Promise.all(todo.map(function(t){ return traduire(t).then(function(e){ res[t] = e; }, function(){ echecs++; delete res[t]; }); }))
      .then(function(){ return { carte: res, echecs: echecs }; });
  }

  /* ---------- Formations : session, langues, formations techniques (site public mis à jour sans code) ---------- */
  var JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"], MOIS_FR = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  function dateLongue(iso){ var p = String(iso || "").split("-"); if (p.length < 3) return ""; var d = new Date(+p[0], +p[1]-1, +p[2]); return JOURS[d.getDay()] + " " + (+p[2] === 1 ? "1er" : +p[2]) + " " + MOIS_FR[+p[1]-1] + " " + p[0]; }
  function isoDe(txt){ var m = String(txt || "").toLowerCase().match(/(\d{1,2})(?:er)?\s+([a-zéû]+)\s+(\d{4})/); if (!m) return ""; var mo = MOIS_FR.indexOf(m[2]); if (mo < 0) return ""; return m[3] + "-" + ("0" + (mo + 1)).slice(-2) + "-" + ("0" + m[1]).slice(-2); }
  function formationsView(notice){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement…</div>';
    sb.from("contenus").select("valeur,updated_at").eq("cle", "formations").maybeSingle().then(function(r){
      if (r.error) throw r.error;
      var C = window.EA_CONFIG || {};
      var v = (r.data && r.data.valeur) || { session: C.session || {}, langues: C.langues || [], autresLanguesBientot: C.autresLanguesBientot !== false, techniques: [["Mécanique","Les bases et la pratique pour intervenir sur les systèmes mécaniques."],["Électricité","Installations électriques, sécurité et bonnes pratiques."],["Électronique","Composants, circuits et dépannage."],["Froid et climatisation","Installation et entretien des équipements de froid et de climatisation."]].map(function(x){ return { titre: x[0], texte: x[1], active: true }; }), techniquesInfo: "Dates et modalités des formations techniques : renseignez-vous auprès d'un conseiller." };
      var ses = v.session || {}, langs = (v.langues || []).slice(), techs = (v.techniques || []).slice();
      function langRow(l, i){
        return '<div class="ad-frow" data-li="'+i+'"><label>Langue<input name="l_nom" required maxlength="40" value="'+esc(l.nom || "")+'" placeholder="Ex. : Allemand"></label>' +
          '<label>Écriture <small>affichée sur la carte</small><input name="l_code" maxlength="12" value="'+esc(l.code || "")+'" placeholder="DE"></label>' +
          '<label>Début des cours<input type="date" name="l_date" value="'+esc(l.debutDate || isoDe(l.debut))+'"></label>' +
          '<label class="ad-check"><input type="checkbox" name="l_on"'+(l.active === false ? '' : ' checked')+'> Ouverte <small>décochez pour la retirer du site sans la supprimer</small></label>' +
          '<button type="button" class="p-ic del" data-ldel="'+i+'" aria-label="Supprimer cette langue">'+svg("x",16)+'</button></div>';
      }
      function techRow(t, i){
        return '<div class="ad-frow t" data-ti="'+i+'"><label>Formation<input name="t_titre" required maxlength="60" value="'+esc(t.titre || "")+'" placeholder="Ex. : Plomberie"></label>' +
          '<label>Description courte<input name="t_texte" maxlength="160" value="'+esc(t.texte || "")+'" placeholder="Ce que l\'on apprend, en une phrase"></label>' +
          '<label class="ad-check"><input type="checkbox" name="t_on"'+(t.active === false ? '' : ' checked')+'> Ouverte</label>' +
          '<button type="button" class="p-ic del" data-tdel="'+i+'" aria-label="Supprimer cette formation">'+svg("x",16)+'</button></div>';
      }
      var enMap = Object.assign({}, v.en || {});
      function textesFr(){ var t = [ses.nom, ses.rythme, ses.duree, v.techniquesInfo]; langs.forEach(function(l){ t.push(l.nom); }); techs.forEach(function(x){ t.push(x.titre, x.texte); }); return t.map(function(x){ return String(x || "").trim(); }).filter(function(x){ return x && /[a-zà-ÿ]{2}/i.test(x); }); }
      function enSection(){
        var keys = textesFr().filter(function(k, i, a){ return a.indexOf(k) === i && enMap[k]; });
        if (!keys.length) return "";
        return '<section class="p-card"><details class="ad-more"><summary>Version anglaise (traduite automatiquement, modifiable)</summary>' +
          keys.map(function(k){ return '<label class="ad-en"><small>' + esc(k) + '</small><input data-en="' + esc(k) + '" maxlength="300" value="' + esc(enMap[k]) + '"></label>'; }).join("") +
          '<p class="p-muted" style="font-size:.85rem">Si vous modifiez un texte en français, sa traduction est refaite à l\'enregistrement.</p></details></section>';
      }
      function draw(){
        body.innerHTML = (notice || "") + '<form id="fF" class="p-form ad-form-f">' +
          '<section class="p-card"><div class="ad-h2"><h3 class="ad-h">Session de langues</h3><a class="p-link" href="formations.html" target="_blank" rel="noopener">Voir la page Formations →</a></div>' +
            '<div class="ad-fgrid"><label>Nom de la session <small>affiché « Session de … »</small><input name="s_nom" maxlength="40" value="'+esc(ses.nom || "")+'" placeholder="janvier 2027"></label>' +
            '<label>Frais d\'inscription offerts jusqu\'au <small>laisser vide s\'il n\'y en a pas ; le compte à rebours suit cette date</small><input type="date" name="s_free" value="'+esc(ses.inscriptionGratuiteJusquau || "")+'"></label></div>' +
            '<div class="ad-fgrid"><label>Rythme<input name="s_rythme" maxlength="60" value="'+esc(ses.rythme || "")+'" placeholder="3 séances de 2 h par semaine"></label>' +
            '<label>Durée<input name="s_duree" maxlength="40" value="'+esc(ses.duree || "")+'" placeholder="Session de 3 mois"></label></div>' +
          '</section>' +
          '<section class="p-card"><h3 class="ad-h">Langues</h3><div id="lRows">' + langs.map(langRow).join("") + '</div>' +
            '<div class="ad-act"><button type="button" class="btn btn-line sm" id="lAdd">'+svg("plus",16)+'Ajouter une langue</button></div>' +
            '<label class="ad-check"><input type="checkbox" name="soon"'+(v.autresLanguesBientot === false ? '' : ' checked')+'> Afficher la carte « Bientôt, d\'autres langues »</label></section>' +
          '<section class="p-card"><h3 class="ad-h">Formations techniques</h3><div id="tRows">' + techs.map(techRow).join("") + '</div>' +
            '<div class="ad-act"><button type="button" class="btn btn-line sm" id="tAdd">'+svg("plus",16)+'Ajouter une formation</button></div>' +
            '<label>Phrase sous la liste <small>dates, modalités…</small><input name="t_info" maxlength="200" value="'+esc(v.techniquesInfo || "")+'" placeholder="Dates et modalités : renseignez-vous auprès d\'un conseiller."></label></section>' +
          enSection() +
          '<div class="ad-save"><button class="btn btn-t" type="submit">Enregistrer et mettre le site à jour</button>' +
          (r.data && r.data.updated_at ? '<small class="p-muted">Dernière mise à jour : ' + new Date(r.data.updated_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) + '</small>' : '') + '</div>' +
          '<p class="p-muted" style="font-size:.85rem">Le site affiche les changements en moins d\'une minute. Les nouveaux textes sont traduits automatiquement en anglais pour la version anglaise du site.</p>' +
        '</form>';
        var f = document.getElementById("fF");
        function collect(){
          langs = Array.prototype.map.call(f.querySelectorAll("[data-li]"), function(row){
            var d = row.querySelector('[name="l_date"]').value;
            return { nom: row.querySelector('[name="l_nom"]').value.trim(), code: row.querySelector('[name="l_code"]').value.trim(), debutDate: d, debut: d ? dateLongue(d) : "", active: row.querySelector('[name="l_on"]').checked };
          });
          techs = Array.prototype.map.call(f.querySelectorAll("[data-ti]"), function(row){
            return { titre: row.querySelector('[name="t_titre"]').value.trim(), texte: row.querySelector('[name="t_texte"]').value.trim(), active: row.querySelector('[name="t_on"]').checked };
          });
          ses = { nom: f.s_nom.value.trim(), rythme: f.s_rythme.value.trim(), duree: f.s_duree.value.trim(), inscriptionGratuiteJusquau: f.s_free.value || "" };
          f.querySelectorAll("[data-en]").forEach(function(i){ var val = i.value.trim(); if (val) enMap[i.dataset.en] = val; else delete enMap[i.dataset.en]; });
          v = { session: ses, langues: langs, autresLanguesBientot: f.soon.checked, techniques: techs, techniquesInfo: f.t_info.value.trim() };
        }
        document.getElementById("lAdd").onclick = function(){ collect(); langs.push({ nom: "", code: "", debut: "", active: true }); draw(); var x = body.querySelectorAll('[name="l_nom"]'); if (x.length) x[x.length-1].focus(); };
        document.getElementById("tAdd").onclick = function(){ collect(); techs.push({ titre: "", texte: "", active: true }); draw(); var x = body.querySelectorAll('[name="t_titre"]'); if (x.length) x[x.length-1].focus(); };
        body.querySelectorAll("[data-ldel],[data-tdel]").forEach(function(b){ b.onclick = function(){
          collect();
          var isL = b.hasAttribute("data-ldel"), i = +(isL ? b.dataset.ldel : b.dataset.tdel), nom = isL ? langs[i].nom : techs[i].titre;
          ASK({ titre: "Supprimer « " + (nom || "cette ligne") + " » ?", texte: "Pour la retirer seulement du site, décochez plutôt « Ouverte ». La suppression prend effet quand vous enregistrez.", ok: "Supprimer", danger: true }).then(function(x){
            if (!x.ok) return; (isL ? langs : techs).splice(i, 1); draw();
          });
        }; });
        f.addEventListener("submit", function(e){
          e.preventDefault(); collect();
          var open = langs.filter(function(l){ return l.active; });
          if (open.some(function(l){ return !l.debutDate; })) return body.insertAdjacentHTML("afterbegin", alertBox("err", "Indiquez la date de début de chaque langue ouverte."));
          var btn = f.querySelector('[type="submit"]'), btnTxt = btn.textContent; btn.disabled = true; btn.textContent = "Traduction en anglais…";
          traduireListe(textesFr(), enMap).then(function(t){
            v.en = t.carte; btn.textContent = "Enregistrement…";
            sb.from("contenus").upsert({ cle: "formations", valeur: v, updated_at: new Date().toISOString() }).then(function(x){
              btn.disabled = false; btn.textContent = btnTxt;
              if (x.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(x.error)));
              try { localStorage.removeItem("ea_form"); } catch(e2) {}
              formationsView(alertBox("ok", "Formations enregistrées : le site est à jour." + (t.echecs ? " La traduction anglaise n'a pas pu se faire pour " + t.echecs + " texte(s) : ils restent en français sur la version anglaise. Réessayez plus tard en enregistrant à nouveau." : "")));
            });
          });
        });
      }
      draw();
    }).catch(function(e){ body.innerHTML = alertBox("err", errFr(e)); });
  }
  var SET_TAB = "montants", LOG_N = 15;
  function settingsView(){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement…</div>';
    Promise.all([ sb.from("settings").select("*").single(), sb.from("notifications").select("*").order("created_at",{ascending:false}).limit(150) ]).then(function(r){
      if (r[0].error) throw r[0].error;
      var st = r[0].data, logs = r[1].data || [];
      var nErr = logs.filter(function(n){ return n.status !== "sent"; }).length;
      var TABS = [["montants","Montants"],["consignes","Consignes de paiement"],["contacts","E-mail et site"],["relances","Relances"],["cachet","Cachet des reçus"],["journal","E-mails envoyés"],["stockage","Stockage"]];
      function sec(id, html){ return '<div class="ad-set" data-set="'+id+'"'+(SET_TAB===id?'':' hidden')+'>'+html+'</div>'; }
      var shown = logs.slice(0, LOG_N);
      var journal = '<section class="p-card"><div class="ad-h2"><h3 class="ad-h">E-mails envoyés par le site</h3>' +
          (nErr ? '<button class="btn btn-line sm" id="retry">Renvoyer les e-mails non envoyés ('+nErr+')</button>' : '<span class="p-muted">Tous les e-mails sont partis</span>') + '</div>' +
        (logs.length ? '<ul class="ad-log">' + shown.map(function(n){
          var b = n.status === "sent" ? ["ok","Envoyé"] : n.status === "error" ? ["redo","Non envoyé"] : ["wait","En cours"];
          return '<li><div><b>'+esc(n.subject)+'</b><small>'+fdate(n.created_at,true)+' · '+esc(KIND[n.kind] || n.kind)+' · '+esc(n.to_email)+'</small>' + (n.status === "error" && n.error ? '<em class="p-com">'+svg("info",14)+esc(n.error)+'</em>' : '') + '</div><span class="p-badge '+b[0]+'">'+b[1]+'</span></li>';
        }).join("") + '</ul>' + (logs.length > LOG_N ? '<button class="btn btn-line sm" id="logMore" style="margin-top:12px">Afficher 15 de plus</button>' : '') +
        '<p class="p-muted" style="font-size:.82rem;margin:12px 0 0">Le journal garde les 150 derniers e-mails.</p>'
        : '<p class="p-muted">Aucun e-mail envoyé pour l\'instant.</p>') + '</section>';
      body.innerHTML = '<nav class="ad-tabs" aria-label="Réglages">' + TABS.map(function(t){ return '<button data-st="'+t[0]+'" class="'+(SET_TAB===t[0]?'on':'')+'">'+t[1]+(t[0]==="journal" && nErr ? '<i>'+nErr+'</i>' : '')+'</button>'; }).join("") + '</nav><div id="sMsg"></div>' +
        '<form id="fS" class="p-form">' +
          sec("montants", '<section class="p-card"><h3 class="ad-h">Montants demandés automatiquement</h3><div class="ad-fgrid">' +
            '<label>Ouverture et suivi – études et travail <small>FCFA, à la soumission</small><input type="number" name="frais" min="0" step="500" value="'+(st.frais_montant||0)+'" required></label>' +
            '<label>Ouverture et suivi – assistance visa <small>FCFA, à la soumission</small><input type="number" name="fvisa" min="0" step="500" value="'+(st.frais_visa||0)+'" required></label>' +
            '<label>Étude de dossier – bourses <small>FCFA, à la soumission</small><input type="number" name="fbe" min="0" step="500" value="'+(st.frais_bourse_etude||0)+'" required></label>' +
            '<label>Accompagnement – bourses <small>FCFA, proposé dans le dossier</small><input type="number" name="fba" min="0" step="500" value="'+(st.frais_bourse_accomp||0)+'" required></label>' +
          '</div></section>') +
          sec("consignes", '<section class="p-card"><h3 class="ad-h">Consignes de paiement</h3><p class="p-muted" style="font-size:.85rem;margin:-6px 0 12px">Envoyées par e-mail et affichées dans l\'espace du client. Numérotez chaque moyen (1. Orange Money, 2. Virement…) : le client choisit ensuite le sien dans son espace.</p>' +
            '<textarea name="instr" rows="14" style="width:100%">'+esc(st.paiement_instructions)+'</textarea></section>') +
          sec("contacts", '<section class="p-card"><h3 class="ad-h">E-mail et site</h3><div class="ad-fgrid">' +
            '<label>E-mail de l\'agence <small>reçoit les alertes (dossier soumis, paiement déclaré, document renvoyé)</small><input type="email" name="email" value="'+esc(st.agence_email)+'" required></label>' +
            '<label>Adresse du site <small>pour les liens dans les e-mails</small><input type="url" name="site" value="'+esc(st.site_url)+'" placeholder="https://…"></label>' +
          '</div></section>') +
          sec("relances", '<section class="p-card"><h3 class="ad-h">Relances automatiques des étudiants</h3>' +
            '<p class="p-muted" style="font-size:.88rem;margin:-4px 0 12px">Chaque matin, un e-mail de rappel part automatiquement aux étudiants dont le dossier n\'avance pas : dossier jamais soumis, paiement en attente, ou document à renvoyer. Les dossiers clôturés ne sont jamais relancés.</p>' +
            '<label class="ad-check"><input type="checkbox" name="rel_on"'+(st.relance_active === false ? '' : ' checked')+'> Activer les relances automatiques</label>' +
            '<div class="ad-fgrid"><label>Relancer après <small>jours sans avancée</small><input type="number" name="rel_j" min="2" max="60" value="'+(st.relance_jours || 7)+'" required></label>' +
            '<label>Nombre maximum de relances <small>par motif et par dossier</small><input type="number" name="rel_max" min="1" max="10" value="'+(st.relance_max || 3)+'" required></label></div>' +
            '<p class="p-muted" style="font-size:.85rem">Les relances envoyées apparaissent dans « E-mails envoyés » et dans l\'historique de chaque dossier.</p></section>') +
          '<div class="ad-save"'+(SET_TAB==="journal"||SET_TAB==="stockage"||SET_TAB==="cachet"?' hidden':'')+'><button class="btn btn-t" type="submit">Enregistrer les réglages</button></div>' +
        '</form>' + sec("cachet", '<div id="cachBox"><div class="p-loading"><span class="spin big"></span>Chargement…</div></div>') + sec("journal", journal) + sec("stockage", '<div id="stoBox"><div class="p-loading"><span class="spin big"></span>Calcul de l\'espace utilisé…</div></div>');
      stockageView(); cachetView();
      body.querySelectorAll("[data-st]").forEach(function(b){ b.onclick = function(){
        SET_TAB = b.dataset.st;
        body.querySelectorAll("[data-st]").forEach(function(x){ x.classList.toggle("on", x === b); });
        body.querySelectorAll("[data-set]").forEach(function(x){ x.hidden = x.dataset.set !== SET_TAB; });
        body.querySelector(".ad-save").hidden = SET_TAB === "journal" || SET_TAB === "stockage" || SET_TAB === "cachet";
      }; });
      var f = document.getElementById("fS");
      f.addEventListener("submit", function(e){
        e.preventDefault();
        sb.from("settings").update({ frais_montant: +f.frais.value, frais_bourse_etude: +f.fbe.value, frais_bourse_accomp: +f.fba.value, frais_visa: +f.fvisa.value, paiement_instructions: f.instr.value.trim(), agence_email: f.email.value.trim(), site_url: f.site.value.trim(), relance_active: f.rel_on.checked, relance_jours: Math.min(60, Math.max(2, +f.rel_j.value || 7)), relance_max: Math.min(10, Math.max(1, +f.rel_max.value || 3)), updated_at: new Date().toISOString() }).eq("id", 1).then(function(r){
          document.getElementById("sMsg").innerHTML = r.error ? alertBox("err", errFr(r.error)) : alertBox("ok", "Réglages enregistrés.");
        });
      });
      var lm = document.getElementById("logMore"); if (lm) lm.onclick = function(){ LOG_N += 15; settingsView(); };
      var rb = document.getElementById("retry");
      if (rb) rb.onclick = function(){ sb.rpc("retry_notifications").then(function(){ settingsView(); }); };
    }).catch(function(e){ body.innerHTML = alertBox("err", errFr(e)); });
  }

  /* ---------- Équipe ---------- */
  function teamView(){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="ad-team">' +
      '<section class="p-card" style="margin:0"><span class="eyebrow">Équipe</span><h2 style="margin:6px 0 4px">Membres de l\'équipe</h2><p class="p-muted" style="margin-bottom:14px">Les personnes qui ont accès à l\'espace agence.</p><div id="tList"><div class="p-loading"><span class="spin"></span>Chargement…</div></div></section>' +
      '<section class="p-card" style="margin:0"><h3 class="ad-h">Ajouter un membre</h3>' +
      '<p class="p-muted" style="margin-bottom:14px">La personne crée d\'abord un compte normal sur « Mon espace », puis vous saisissez son e-mail ici.</p><div id="tMsg"></div>' +
      '<form id="fT" class="p-form"><label>E-mail du membre de l\'équipe<input type="email" name="email" required></label>' +
      '<button class="btn btn-t" type="submit">Donner l\'accès</button></form></section></div>';
    var f = document.getElementById("fT");
    function msg(type, t){ document.getElementById("tMsg").innerHTML = alertBox(type, t); }
    function liste(){
      sb.from("profiles").select("id,full_name,email,phone,created_at").eq("role", "agence").order("full_name").then(function(r){
        var box = document.getElementById("tList"); if (!box) return;
        if (r.error) { box.innerHTML = alertBox("err", errFr(r.error)); return; }
        S.agents = (r.data || []).map(function(a){ return { id: a.id, full_name: a.full_name, email: a.email }; });
        var ouverts = S.dossiers.filter(function(d){ return d.step_id !== (S.steps.length ? S.steps[S.steps.length - 1].id : null); });
        box.innerHTML = '<ul class="ad-mem">' + (r.data || []).map(function(a){
          var n = ouverts.filter(function(d){ return d.agent_id === a.id; }).length, moi = a.id === S.me;
          return '<li><span class="ad-av">'+esc(((a.full_name || a.email || "?").trim()[0] || "?").toUpperCase())+'</span><div><b>'+esc(a.full_name || "Sans nom")+(moi ? ' <span class="p-badge ok">Vous</span>' : '')+'</b><small>'+esc(a.email || "")+(a.phone ? ' · '+esc(a.phone) : '')+'</small><small>'+n+' dossier(s) en charge</small></div>' +
            (moi ? '' : '<button class="btn btn-line sm" data-rm="'+esc(a.email || "")+'" data-nom="'+esc(a.full_name || a.email || "")+'">Retirer l\'accès</button>') + '</li>';
        }).join("") + '</ul>';
        box.querySelectorAll("[data-rm]").forEach(function(b){ b.onclick = function(){
          ASK({ titre: "Retirer l'accès de " + b.dataset.nom + " ?", texte: "Cette personne ne pourra plus ouvrir l'espace agence. Son compte reste actif comme compte client. Les dossiers qu'elle avait en charge restent visibles par l'équipe.", ok: "Retirer l'accès", danger: true }).then(function(x){
            if (!x.ok) return;
            sb.rpc("set_role_agence", { target_email: b.dataset.rm, make_agence: false }).then(function(r2){
              if (r2.error) msg("err", errFr(r2.error)); else { msg("ok", "Accès retiré à " + esc(b.dataset.nom) + "."); liste(); }
            });
          });
        }; });
      });
    }
    f.addEventListener("submit", function(e){
      e.preventDefault(); var em = f.email.value.trim(); if (!em) return;
      sb.rpc("set_role_agence", { target_email: em, make_agence: true }).then(function(r){
        if (r.error) msg("err", errFr(r.error));
        else if (r.data !== "OK") msg("err", "Aucun compte trouvé avec cet e-mail. La personne doit d'abord créer son compte sur « Mon espace ».");
        else { msg("ok", "Accès agence donné à " + esc(em) + "."); f.reset(); liste(); }
      });
    });
    liste();
  }

  /* ---------- Démarrage ---------- */
  function start(){
    root.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement…</div>';
    sb.auth.getSession().then(function(r){
      if (!r.data || !r.data.session) return loginView();
      return sb.rpc("is_agence").then(function(x){
        if (x.error) throw x.error;
        if (!x.data) { root.innerHTML = '<div class="p-card p-narrow"><h2>Accès réservé</h2><p class="p-muted" style="margin:8px 0 18px">Ce compte n\'a pas l\'accès agence. Demandez à un responsable de vous l\'ajouter dans l\'onglet « Équipe ».</p><a class="btn btn-t" href="mon-espace.html">Aller à mon espace</a> <button class="btn btn-line" id="o2">Se déconnecter</button></div>'; document.getElementById("o2").onclick = function(){ sb.auth.signOut().then(function(){ loginView(); }); }; return; }
        shell(); return loadAll().then(render);
      });
    }).catch(function(e){ root.innerHTML = '<div class="p-card p-narrow">'+alertBox("err", errFr(e))+'</div>'; });
  }
  start();
});
