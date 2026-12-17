/* Espace étudiant Educ'Assure */
window.addEventListener("DOMContentLoaded", function(){
  var root = document.getElementById("portal");
  if (!root) return;
  var CFG = window.EA_CONFIG || {};
  var EN = (document.documentElement.lang || "fr").indexOf("en") === 0, SUF = EN ? "-en" : "";
  var WA = CFG.whatsapp || "22651634444";
  var REQ0 = CFG.documentsObligatoires || CFG.documentsDemandes || [];
  var OPT0 = CFG.documentsFacultatifs || ["Autre document"];
  var REQ = REQ0, OPT = OPT0, DOCS = REQ.concat(OPT);
  // Documents demandés selon le type de dossier (l'assistance visa a sa propre liste)
  function docsFor(type){
    if (type === "visa") { REQ = CFG.documentsVisaObligatoires || ["Passeport", "Photo d'identité"]; OPT = CFG.documentsVisaFacultatifs || ["Autre document"]; }
    else { REQ = REQ0; OPT = OPT0; }
    DOCS = REQ.concat(OPT);
  }
  var sb = window.EA_SB || supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
  var REDIRECT = location.href.split("#")[0].split("?")[0];
  var MAX = 3 * 1024 * 1024;

  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function svg(n,s){ return '<svg width="'+(s||18)+'" height="'+(s||18)+'"><use href="#i-'+n+'"/></svg>'; }
  function fdate(d){ try { return new Date(d).toLocaleDateString(EN ? "en-GB" : "fr-FR",{day:"numeric",month:"long",year:"numeric"}); } catch(e){ return ""; } }
  function fsize(b){ return b > 1048576 ? (b/1048576).toFixed(1)+" Mo" : Math.max(1,Math.round(b/1024))+" Ko"; }
  function fcfa(n){ return String(n||0).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  function waLink(msg){ return "https://wa.me/"+WA+"?text="+encodeURIComponent(msg); }
  function errFr(e){
    var m = (e && (e.message || e.error_description)) || String(e);
    if (/Invalid login credentials/i.test(m)) return "E-mail ou mot de passe incorrect.";
    if (/Email not confirmed/i.test(m)) return "Votre adresse e-mail n'est pas encore confirmée. Ouvrez le lien reçu par e-mail.";
    if (/already registered|already been registered/i.test(m)) return "Un compte existe déjà avec cet e-mail. Connectez-vous ou utilisez « Mot de passe oublié ».";
    if (/Password should be at least/i.test(m)) return "Le mot de passe doit contenir au moins 8 caractères.";
    if (/rate limit|too many/i.test(m)) return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
    if (/Failed to fetch|NetworkError|network/i.test(m)) return "Connexion impossible. Vérifiez votre connexion internet et réessayez.";
    if (/not authorized/i.test(m)) return "L'envoi d'e-mails n'est pas encore activé. Contactez l'agence sur WhatsApp.";
    if (/[éèàç]|Déposez|Indiquez|Aucun/.test(m)) return m;
    return "Une erreur est survenue : " + m;
  }
  function alertBox(type, msg){ return '<div class="p-alert '+type+'">'+svg(type==="ok"?"check":"info",18)+'<span>'+msg+'</span></div>'; }
  function busy(btn, on, label){ if (!btn) return; btn.disabled = on; if (on){ btn.dataset.l = btn.innerHTML; btn.innerHTML = '<span class="spin"></span>' + (label || "Patientez…"); } else if (btn.dataset.l) btn.innerHTML = btn.dataset.l; }

  /* ---------------- Connexion / inscription ---------------- */
  var PAYS = (window.EA_PAYS || [["BF","Burkina Faso","226"]]).slice();
  if (EN) { try { var DN = new Intl.DisplayNames(["en"], {type:"region"}); PAYS = PAYS.map(function(p){ return [p[0], DN.of(p[0]) || p[1], p[2]]; }); PAYS.sort(function(a,b){ return a[1].localeCompare(b[1], "en"); }); } catch(e) {} }
  var _unused = NEAR = window.EA_PAYS_PROCHES || ["BF"], FL = window.EA_DRAPEAUX || {};
  function flagHtml(c){
    var i = FL[c]; if (i == null) return '<i class="fl fl-none"></i>';
    return '<i class="fl" style="background-position:-'+(i%16)*24+'px -'+Math.floor(i/16)*18+'px"></i>';
  }
  function paysItems(q){
    q = (q||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    var byC = {}; PAYS.forEach(function(p){ byC[p[0]] = p; });
    function li(p){ return '<li role="option" data-c="'+p[0]+'" data-d="'+p[2]+'">'+flagHtml(p[0])+'<span>'+esc(p[1])+'</span><em>+'+p[2]+'</em></li>'; }
    if (q) {
      var f = PAYS.filter(function(p){ return p[1].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").indexOf(q) > -1 || p[2].indexOf(q.replace(/\D/g,"") || "#") === 0; });
      function rank(p){ var n = p[1].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""); return n.indexOf(q) === 0 ? 0 : (n.indexOf(" " + q) > -1 ? 1 : 2); }
      f.sort(function(a,b){ return rank(a) - rank(b); });
      return f.length ? f.map(li).join("") : '<li class="cc-none">Aucun pays trouvé</li>';
    }
    return '<li class="cc-group">Pays les plus fréquents</li>' + NEAR.filter(function(c){ return byC[c]; }).map(function(c){ return li(byC[c]); }).join("") +
      '<li class="cc-group">Tous les pays</li>' + PAYS.map(li).join("");
  }
  function phonePicker(){
    return '<div class="p-phone"><div class="cc"><button type="button" class="cc-btn" aria-haspopup="listbox" aria-label="Choisir le pays">'+flagHtml("BF")+'<span class="cc-dial">+226</span><svg width="12" height="12" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3" d="m6 9 6 6 6-6"/></svg></button>' +
      '<div class="cc-pop" hidden><input class="cc-q" type="search" placeholder="Rechercher un pays ou un indicatif…" autocomplete="off"><ul class="cc-list" role="listbox"></ul></div></div>' +
      '<input type="hidden" name="cc" value="BF" data-dial="226"><input name="phone" required inputmode="tel" placeholder="70 00 00 00" autocomplete="tel-national"></div>';
  }
  function bindPicker(form){
    var wrap = form.querySelector(".cc"), btn = wrap.querySelector(".cc-btn"), pop = wrap.querySelector(".cc-pop"), q = wrap.querySelector(".cc-q"), list = wrap.querySelector(".cc-list"), hid = form.cc;
    function open(){ list.innerHTML = paysItems(""); q.value = ""; pop.hidden = false; setTimeout(function(){ q.focus(); }, 30); }
    function close(){ pop.hidden = true; }
    btn.addEventListener("click", function(e){ e.stopPropagation(); pop.hidden ? open() : close(); });
    q.addEventListener("input", function(){ list.innerHTML = paysItems(q.value); });
    q.addEventListener("keydown", function(e){ if (e.key === "Enter"){ e.preventDefault(); var f = list.querySelector("li[data-c]"); if (f) f.click(); } if (e.key === "Escape") close(); });
    list.addEventListener("click", function(e){
      var li = e.target.closest("li[data-c]"); if (!li) return;
      hid.value = li.dataset.c; hid.dataset.dial = li.dataset.d;
      btn.innerHTML = flagHtml(li.dataset.c) + '<span class="cc-dial">+'+li.dataset.d+'</span><svg width="12" height="12" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3" d="m6 9 6 6 6-6"/></svg>';
      close(); form.phone.focus();
    });
    document.addEventListener("click", function(e){ if (!wrap.contains(e.target)) close(); });
  }
  function destOptions(){
    var D = CFG.destinations || {}, o = '<option value="">Je ne sais pas encore</option>';
    var groups = {asie:"Asie et Moyen-Orient",europe:"Europe",amerique:"Amérique du Nord",afrique:"Afrique"};
    var NEN = { CN:"China", JP:"Japan", MY:"Malaysia", SG:"Singapore", IN:"India", TR:"Türkiye", AE:"Dubai", DE:"Germany", ES:"Spain", CH:"Switzerland", BE:"Belgium", HU:"Hungary", LU:"Luxembourg", FR:"France", CA:"Canada", MA:"Morocco", GH:"Ghana", KR:"South Korea", CY:"Cyprus", IT:"Italy", LT:"Lithuania", MT:"Malta", NL:"Netherlands", SN:"Senegal" };
    if (EN) groups = {asie:"Asia and the Middle East",europe:"Europe",amerique:"North America",afrique:"Africa"};
    Object.keys(groups).forEach(function(k){ if (D[k]) o += '<optgroup label="'+groups[k]+'">' + D[k].map(function(d){ return '<option value="'+esc(d[1])+'">'+esc(EN ? (NEN[d[0]] || d[1]) : d[1])+'</option>'; }).join("") + '</optgroup>'; });
    return o;
  }

  function authView(tab, notice){
    tab = tab || "login";
    root.innerHTML =
      '<div class="p-auth">' +
        '<div class="p-auth-side"><span class="eyebrow" style="color:#fff">Espace étudiant</span><h2>Suivez votre dossier, où que vous soyez.</h2>' +
        '<ul class="p-perks"><li>'+svg("doc",18)+'Déposez vos documents de candidature en ligne</li><li>'+svg("layers",18)+'Suivez chaque étape de votre dossier</li><li>'+svg("wa",18)+'Une question ? Un conseiller vous répond sur WhatsApp</li></ul></div>' +
        '<div class="p-auth-main">' +
          '<div class="p-tabs"><button data-t="login" class="'+(tab==="login"?"on":"")+'">Se connecter</button><button data-t="signup" class="'+(tab==="signup"?"on":"")+'">Créer un compte</button></div>' +
          '<div id="authMsg">'+(notice||"")+'</div>' +
          (tab === "login" ?
            '<form id="fLogin" class="p-form"><label>E-mail<input type="email" name="email" required autocomplete="email"></label>' +
            '<label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label>' +
            '<button class="btn btn-t" type="submit">Se connecter</button>' +
            '<button type="button" class="p-link" id="goForgot">Mot de passe oublié ?</button></form>'
          : tab === "signup" ?
            '<form id="fSignup" class="p-form"><label>Nom et prénom<input name="full_name" required autocomplete="name"></label>' +
            '<div class="p-lab">Numéro WhatsApp <small>choisissez votre pays, l\'indicatif s\'ajoute automatiquement</small>'+phonePicker()+'</div>' +
            '<label>E-mail<input type="email" name="email" required autocomplete="email"></label>' +
            '<label>Mot de passe <small>8 caractères minimum</small><input type="password" name="password" required minlength="8" autocomplete="new-password"></label>' +
            '<label>Mon projet<select name="type_projet"><option value="etudes">Études à l\'étranger</option><option value="bourse">Bourse gouvernementale</option><option value="travail">Contrat de travail</option><option value="visa">Assistance visa (visiteur, affaires…)</option></select></label>' +
            '<label>Destination souhaitée<select name="destination">'+destOptions()+'</select></label>' +
            '<label class="p-check"><input type="checkbox" required> <span>J\'accepte que mes informations soient utilisées pour le traitement de mon dossier (<a href="mentions-legales'+SUF+'.html" target="_blank">confidentialité</a>).</span></label>' +
            '<button class="btn btn-o" type="submit">Créer mon compte</button></form>'
          :
            '<form id="fForgot" class="p-form"><p class="p-muted">Saisissez votre e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.</p><label>E-mail<input type="email" name="email" required autocomplete="email"></label>' +
            '<button class="btn btn-t" type="submit">Recevoir le lien</button><button type="button" class="p-link" data-back>Retour à la connexion</button></form>'
          ) +
        '</div>' +
      '</div>';
    root.querySelectorAll(".p-tabs button").forEach(function(b){ b.addEventListener("click", function(){ authView(b.dataset.t); }); });
    var msg = document.getElementById("authMsg");
    var fL = document.getElementById("fLogin"), fS = document.getElementById("fSignup"), fF = document.getElementById("fForgot");
    var pj = (location.search.match(/[?&]projet=(etudes|bourse|travail|visa)/) || [])[1];
    if (fS && pj) fS.type_projet.value = pj;
    if (fL){
      document.getElementById("goForgot").addEventListener("click", function(){ authView("forgot"); });
      fL.addEventListener("submit", function(e){
        e.preventDefault(); var b = fL.querySelector("button[type=submit]"); busy(b,true,"Connexion…");
        sb.auth.signInWithPassword({ email: fL.email.value.trim(), password: fL.password.value }).then(function(r){
          busy(b,false); if (r.error) msg.innerHTML = alertBox("err", errFr(r.error)); else start();
        });
      });
    }
    if (fS){
      bindPicker(fS);
      fS.addEventListener("submit", function(e){
        e.preventDefault();
        var dial = fS.cc.dataset.dial;
        var typed = fS.phone.value.replace(/[^\d+ ]/g,"").replace(/\s+/g," ").trim();
        if (typed.indexOf("+" + dial) === 0) typed = typed.slice(dial.length + 1).trim();
        else if (typed.indexOf("00" + dial) === 0) typed = typed.slice(dial.length + 2).trim();
        typed = typed.replace(/\+/g,"");
        var num = typed.replace(/\D/g,"");
        if (num.length < 6 || num.length > 14) { msg.innerHTML = alertBox("err", "Vérifiez votre numéro WhatsApp (sans l'indicatif du pays)."); return; }
        var phoneFull = "+" + dial + " " + typed;
        var b = fS.querySelector("button[type=submit]"); busy(b,true,"Création…");
        var code = null; try { code = sessionStorage.getItem("lycee"); } catch(er) {}
        sb.auth.signUp({ email: fS.email.value.trim(), password: fS.password.value, options: {
          emailRedirectTo: REDIRECT,
          data: { full_name: fS.full_name.value.trim(), phone: phoneFull, country: fS.cc.value, destination: fS.destination.value, type_projet: fS.type_projet.value, partner_code: code || "" }
        }}).then(function(r){
          busy(b,false);
          if (r.error) { msg.innerHTML = alertBox("err", errFr(r.error)); return; }
          if (r.data && r.data.session) start();
          else authView("login", alertBox("ok", "Compte créé ! Nous vous avons envoyé un e-mail : cliquez sur le lien qu'il contient pour activer votre compte, puis connectez-vous."));
        });
      });
    }
    if (fF){
      fF.querySelector("[data-back]").addEventListener("click", function(){ authView("login"); });
      fF.addEventListener("submit", function(e){
        e.preventDefault(); var b = fF.querySelector("button[type=submit]"); busy(b,true,"Envoi…");
        sb.auth.resetPasswordForEmail(fF.email.value.trim(), { redirectTo: REDIRECT }).then(function(r){
          busy(b,false);
          msg.innerHTML = r.error ? alertBox("err", errFr(r.error)) : alertBox("ok", "Si un compte existe avec cet e-mail, vous allez recevoir un lien pour choisir un nouveau mot de passe.");
        });
      });
    }
  }

  function newPasswordView(){
    root.innerHTML = '<div class="p-card p-narrow"><h2>Choisir un nouveau mot de passe</h2><div id="pwMsg"></div><form id="fPw" class="p-form"><label>Nouveau mot de passe <small>8 caractères minimum</small><input type="password" name="pw" minlength="8" required autocomplete="new-password"></label><button class="btn btn-t" type="submit">Enregistrer</button></form></div>';
    var f = document.getElementById("fPw");
    f.addEventListener("submit", function(e){
      e.preventDefault(); var b = f.querySelector("button"); busy(b,true);
      sb.auth.updateUser({ password: f.pw.value }).then(function(r){
        busy(b,false);
        if (r.error) document.getElementById("pwMsg").innerHTML = alertBox("err", errFr(r.error));
        else { history.replaceState(null, "", REDIRECT); start(alertBox("ok","Votre mot de passe a été modifié.")); }
      });
    });
  }

  /* ---------------- Tableau de bord ---------------- */
  var state = {};
  function load(){
    return sb.auth.getSession().then(function(ss){
      var uid = ss.data && ss.data.session ? ss.data.session.user.id : null;
      if (!uid) { authView("login"); return false; }
      return sb.from("profiles").select("*").eq("id", uid).maybeSingle().then(function(pr){
        if (pr.error) throw pr.error;
        if (pr.data && pr.data.role === "agence") { location.replace("agence.html"); return false; }
        return Promise.all([
          sb.from("dossiers").select("*").eq("student_id", uid).maybeSingle(),
          sb.from("steps").select("*").order("position"),
          sb.from("documents").select("*").order("uploaded_at", { ascending: false }),
          sb.from("dossier_events").select("*").order("created_at", { ascending: false }),
          sb.from("settings").select("frais_montant,frais_bourse_etude,paiement_instructions").single(),
          sb.from("paiements").select("*").neq("status","annule").order("created_at")
        ]).then(function(r){
          for (var i=0;i<r.length;i++) if (r[i].error) throw r[i].error;
          if (!r[0].data) throw new Error("Votre dossier est en cours de création. Réessayez dans quelques secondes.");
          var tp = r[0].data.type_projet || "etudes";
          docsFor(tp);
          var all = r[2].data || [];
          state = { profile: pr.data || {}, dossier: r[0].data, steps: (r[1].data || []).filter(function(s){ return !s.types || s.types.indexOf(tp) > -1; }), docs: all.filter(function(x){ return x.source !== "agence"; }), agDocs: all.filter(function(x){ return x.source === "agence"; }), events: r[3].data, settings: r[4].data || {}, pays: r[5].data || [] };
          return true;
        });
      });
    });
  }

  /* ---------- Nouvelle présentation : menu (ordinateur) + barre d'onglets (mobile) ---------- */
  var VIEW = "home";
  var PROF = window.EA_PROFIL;
  var TYPE_LBL = { etudes: "Études à l'étranger", bourse: "Bourse gouvernementale", travail: "Contrat de travail", visa: "Assistance visa" };
  if (EN) TYPE_LBL = { etudes: "Study abroad", bourse: "Government scholarship", travail: "Work contract", visa: "Visa assistance" };

  function docState(){
    var byType = {}; state.docs.forEach(function(x){ (byType[x.doc_type] = byType[x.doc_type] || []).push(x); });
    var types = DOCS.slice(); Object.keys(byType).forEach(function(t){ if (types.indexOf(t) < 0) types.push(t); });
    var info = {}, nOk = 0, redo = [];
    types.forEach(function(t){
      var list = byType[t] || [];
      var st = !list.length ? ["none","À déposer"] :
        list.some(function(x){ return x.status==="a_refaire"; }) ? ["redo","À refaire"] :
        list.every(function(x){ return x.status==="valide"; }) ? ["ok","Validé"] : ["wait","En vérification"];
      info[t] = { list: list, st: st, req: REQ.indexOf(t) > -1 };
      if (st[0] === "ok" && info[t].req) nOk++;
      if (st[0] === "redo") redo.push(t);
    });
    var missing = REQ.filter(function(t){ return !info[t].list.length; });
    return { types: types, info: info, nOk: nOk, redo: redo, missing: missing };
  }

  function nextAction(ds, pc){
    var d = state.dossier, pend = state.pays.filter(function(p){ return p.status === "en_attente"; })[0];
    if (pend) return { tone: "o", k: "À faire maintenant", t: "Régler : " + pend.libelle, amt: fcfa(pend.montant), btn: "Voir comment payer", go: "pay", note: "Votre dossier avance dès que le paiement est confirmé." };
    if (ds.redo.length) return { tone: "r", k: "À faire maintenant", t: ds.redo.length > 1 ? ds.redo.length + " documents sont à refaire" : "Un document est à refaire : " + ds.redo[0], btn: "Voir mes documents", go: "docs", note: "Le motif est indiqué sous le document concerné." };
    if (!pc.done) return { tone: "o", k: "À faire maintenant", t: "Complétez votre profil (" + pc.pct + " %)", btn: "Compléter mon profil", go: "profil", note: "Ces informations nous servent à préparer votre dossier." };
    if (!d.submitted_at && ds.missing.length) return { tone: "o", k: "À faire maintenant", t: "Déposez vos documents obligatoires (" + ds.missing.length + " manquant" + (ds.missing.length > 1 ? "s" : "") + ")", btn: "Déposer mes documents", go: "docs", note: "PDF, JPG ou PNG, 3 Mo maximum par fichier." };
    if (!d.submitted_at) return { tone: "o", k: "À faire maintenant", t: "Votre dossier est prêt : soumettez-le", btn: "Soumettre mon dossier", go: "docs", note: "Vous recevrez ensuite les consignes de paiement par e-mail." };
    if (state.pays.some(function(p){ return p.status === "declare"; })) return { tone: "t", k: "En cours", t: "Paiement déclaré : nous vérifions la réception", btn: "Voir mes paiements", go: "pay", note: "Vous recevez un e-mail dès la confirmation." };
    return { tone: "t", k: "Tout est à jour", t: "Rien à faire pour l'instant : notre équipe avance sur votre dossier", btn: "", go: "", note: "Vous êtes prévenu(e) par e-mail à chaque nouvelle étape." };
  }

  function nouveaux(){ return (state.agDocs || []).filter(function(x){ return !x.vu_at; }).length; }
  function agDate(x){ try { return new Date(x.uploaded_at).toLocaleDateString(EN ? "en-GB" : "fr-FR", { day: "numeric", month: "short", year: "numeric" }); } catch(e) { return ""; } }
  function navItems(ds, pc){
    var nPay = state.pays.filter(function(p){ return p.status === "en_attente"; }).length;
    return [
      ["home", "Accueil", "layers", 0],
      ["docs", "Documents", "doc", ds.redo.length + nouveaux()],
      ["pay", "Paiements", "gift", nPay],
      ["msg", "Messages", "mail", 0],
      ["profil", "Mon profil", "user", pc.done ? 0 : "!"]
    ];
  }

  function dashboard(notice){
    var p = state.profile, d = state.dossier;
    var ds = docState(), pc = PROF.completion(p.details, d.type_projet);
    var nw = String(p.full_name || "").trim().split(/\s+/).filter(Boolean);
    var first = nw.length > 1 && nw[0] === nw[0].toUpperCase() && /[A-Z]/.test(nw[0]) ? nw.slice(1).join(" ") : (nw[0] || "");
    var waMsg = "Bonjour Educ'Assure, c'est " + (p.full_name || "") + " (dossier " + d.numero + "). J'ai une question sur mon dossier : ";
    var items = navItems(ds, pc);
    function badge(n){ return n ? '<i class="cs-dot">'+n+'</i>' : ''; }
    var side = '<aside class="cs-side">' +
      '<div class="cs-me"><span class="cs-av">'+esc(((p.full_name||"?").split(" ").map(function(w){ return w.charAt(0); }).join("")).slice(0,2).toUpperCase())+'</span><div><b>'+esc(p.full_name || "")+'</b><small>Dossier '+esc(d.numero)+'</small></div></div>' +
      '<nav class="cs-nav" aria-label="Mon espace">' + items.map(function(it){ return '<button data-go="'+it[0]+'" class="'+(VIEW===it[0]?"on":"")+'">'+svg(it[2],19)+'<span>'+it[1]+'</span>'+badge(it[3])+'</button>'; }).join("") + '</nav>' +
      '<div class="cs-side-b"><a class="cs-wa" target="_blank" rel="noopener" href="'+waLink(waMsg)+'">'+svg("wa",18)+'Une question ? WhatsApp</a><button class="p-link" data-out>Se déconnecter</button></div>' +
    '</aside>';
    var tabs = '<nav class="cs-tabs" aria-label="Mon espace">' + items.map(function(it){ return '<button data-go="'+it[0]+'" class="'+(VIEW===it[0]?"on":"")+'">'+svg(it[2],21)+'<span>'+(it[0]==="profil"?"Profil":it[1])+'</span>'+badge(it[3])+'</button>'; }).join("") + '</nav>';
    var body = { home: vHome, docs: vDocs, pay: vPay, msg: vMsg, profil: vProfil }[VIEW] || vHome;
    root.innerHTML = '<div class="cs">' + side + '<div class="cs-main"><div class="cs-chip-m">Dossier <b>'+esc(d.numero)+'</b></div>' + (notice||"") + body(ds, pc, first, waMsg) + '</div>' + tabs + '</div>';
    bind();
  }
  function go(v){ if (v !== VIEW) PEDIT = false; VIEW = v; dashboard(); window.scrollTo(0, 0); }
  var PEDIT = false;
  function fval(x, v){ if (!v) return ""; if (x.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var q = v.split("-"); return q[2]+"/"+q[1]+"/"+q[0]; } return v; }

  function progress(){
    var steps = state.steps, d = state.dossier;
    var ci = 0; steps.forEach(function(s, i){ if (s.id === d.step_id) ci = i; });
    var cur = steps[ci], pos = ci + 1, last = ci === steps.length - 1;
    var next = steps[ci + 1];
    var segs = '<div class="cs-segs" style="grid-template-columns:repeat('+steps.length+',minmax(0,1fr))">' + steps.map(function(s, i){ return '<i class="'+(i < ci || last ? "d" : i === ci ? "c" : "")+'"></i>'; }).join("") + '</div>';
    var list = steps.map(function(s, i){
      var st = i < ci || last ? "done" : (i === ci ? "cur" : "todo");
      return '<li class="'+st+'"><span class="sd">'+(st==="done"?svg("check",14):(i+1))+'</span><div><b>'+esc(s.label)+'</b>'+(st==="cur"?'<small>'+esc(s.description)+'</small>':'')+'</div></li>';
    }).join("");
    return '<section class="cs-card"><div class="cs-h"><h2>Avancement du dossier</h2><span>'+(EN ? 'Step <b>'+pos+'</b> of '+steps.length : 'Étape <b>'+pos+'</b> sur '+steps.length)+'</span></div>' +
      segs +
      '<p class="cs-now"><b>'+esc(cur.label)+'</b>'+(next ? ' <span>· ensuite : '+esc(next.label)+'</span>' : '')+'</p>' +
      '<details class="cs-more"><summary>Voir toutes les étapes</summary><ol class="p-steps">'+list+'</ol></details></section>';
  }

  function vHome(ds, pc, first){
    var d = state.dossier, a = nextAction(ds, pc);
    var nPay = state.pays.filter(function(p){ return p.status === "en_attente"; }).length;
    var evs = state.events.filter(function(e){ return e.message; }).slice(0, 3);
    return '<div class="cs-hello"><p>Bonjour,</p><h1>'+esc(first)+'</h1><div class="cs-pills"><span>'+esc(TYPE_LBL[d.type_projet] || "Études à l'étranger")+'</span>'+(d.destination ? '<span>'+esc(d.destination)+'</span>' : '')+(d.programme ? '<span>'+esc(d.programme)+'</span>' : '')+'</div></div>' +
      '<div class="cs-cols"><div class="cs-col">' +
        '<section class="cs-act '+a.tone+'"><p class="cs-k">'+a.k+'</p><h2>'+esc(a.t)+'</h2>'+(a.amt ? '<p class="cs-amt">'+a.amt+'</p>' : '')+(a.btn ? '<button class="btn btn-o" data-go="'+a.go+'">'+a.btn+'</button>' : '')+'<p class="cs-note">'+a.note+'</p></section>' +
        progress() +
      '</div><div class="cs-col">' +
        '<div class="cs-quick">' +
          (nouveaux() ? tile("docs", "doc", "Documents", nouveaux() + (nouveaux() > 1 ? ' nouveaux documents' : ' nouveau document') + ' de l\'agence', true) : tile("docs", "doc", "Documents", ds.nOk+'/'+REQ.length+' obligatoires validés', ds.missing.length > 0)) +
          tile("pay", "gift", "Paiements", nPay ? nPay + ' en attente' : (state.pays.length ? 'À jour' : 'Aucun pour l\'instant'), nPay > 0) +
          tile("profil", "user", "Mon profil", pc.done ? 'Complet' : 'Complété à '+pc.pct+'\u00a0%', !pc.done) +
        '</div>' +
        '<section class="cs-card"><div class="cs-h"><h2>Derniers messages de l\'agence</h2>'+(state.events.length > 3 ? '<button class="p-link" data-go="msg">Voir tout</button>' : '')+'</div>' +
          (evs.length ? '<ul class="cs-msgs">'+evs.map(msgLi).join("")+'</ul>' : '<p class="p-muted">Aucun message pour l\'instant.</p>') + '</section>' +
      '</div></div>';
  }
  function tile(v, ic, t, sub, warn){
    return '<button class="cs-tile'+(warn ? ' warn' : '')+'" data-go="'+v+'"><span class="cs-ti">'+svg(ic,20)+'</span><b>'+t+'</b><span class="cs-ts">'+sub+'</span><em>Ouvrir '+svg("arrow",14)+'</em></button>';
  }
  function msgLi(e){
    var s = state.steps.filter(function(x){ return x.id === e.step_id; })[0];
    return '<li><span class="hd"></span><div><b>'+esc(s ? s.label : "Mise à jour")+'</b> <small>· '+fdate(e.created_at)+'</small>'+(e.message?'<p>'+esc(e.message)+'</p>':'')+'</div></li>';
  }
  function vMsg(){
    return '<h1 class="cs-title">Messages de l\'agence</h1><p class="p-muted cs-sub">Chaque message vous est aussi envoyé par e-mail. Pensez à vérifier vos courriers indésirables (spams).</p>' +
      '<section class="cs-card">'+(state.events.length ? '<ul class="cs-msgs">'+state.events.slice(0, 8).map(msgLi).join("")+'</ul>' +
        (state.events.length > 8 ? '<details class="cs-more"><summary>Voir les messages plus anciens ('+(state.events.length - 8)+')</summary><ul class="cs-msgs">'+state.events.slice(8).map(msgLi).join("")+'</ul></details>' : '')
        : '<p class="p-muted">Aucun message pour l\'instant.</p>')+'</section>';
  }

  function vDocs(ds, pc){
    var d = state.dossier;
    var bourse = d.type_projet === "bourse";
    var fee = fcfa(bourse ? (state.settings.frais_bourse_etude || 10000) : (state.settings.frais_montant || 15000));
    var feeName = bourse ? "frais d'étude du dossier" : "frais d'ouverture et de suivi du dossier";
    function row(t){
      var o = ds.info[t];
      var files = o.list.map(function(x){
        return '<div class="p-file"><span class="fi">'+svg("doc",16)+'</span><div class="fn"><span>'+esc(x.file_name)+'</span><small>'+fsize(x.size_bytes)+' · '+fdate(x.uploaded_at)+'</small>' +
          (x.status==="a_refaire" && x.commentaire ? '<em class="p-com">'+svg("info",14)+esc(x.commentaire)+'</em>' : '') + '</div>' +
          (x.archived_at ? '<span class="p-badge none">Archivé</span>' : '<button class="p-ic" data-view="'+esc(x.file_path)+'" title="Voir" aria-label="Voir le document">'+svg("arrow",16)+'</button>') +
          (x.status!=="valide" && !x.archived_at ? '<button class="p-ic del" data-del="'+x.id+'" data-path="'+esc(x.file_path)+'" title="Supprimer" aria-label="Supprimer le document">'+svg("x",16)+'</button>' : '') + '</div>';
      }).join("");
      return '<div class="cs-doc"><div class="cs-doc-h"><div><b>'+esc(t)+'</b><span class="p-badge '+o.st[0]+'">'+o.st[1]+'</span></div>' +
        '<label class="btn btn-line sm p-up">'+svg("plus",15)+(o.st[0]==="redo" ? 'Remplacer' : o.list.length ? 'Ajouter' : 'Déposer')+'<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" data-type="'+esc(t)+'" hidden></label></div>' + files + '</div>';
    }
    var submitBox = d.submitted_at
      ? '<div class="p-submitted">'+svg("check",18)+'<span>Dossier soumis le <b>'+fdate(d.submitted_at)+'</b>. Vous pouvez encore ajouter ou remplacer des documents si l\'agence vous le demande.</span></div>'
      : '<div class="p-submit"><div><b>Quand tout est prêt, soumettez votre dossier.</b><p>Vous recevrez ensuite les consignes de paiement des '+feeName+' (<b>'+fee+'</b>). L\'étude de votre dossier commence dès réception du paiement.</p></div>' +
        (ds.missing.length ? '<p class="p-missing">'+svg("info",16)+'<span>Documents obligatoires manquants : <b>'+ds.missing.map(esc).join(", ")+'</b></span></p>' : '') +
        (!pc.done ? '<p class="p-missing">'+svg("info",16)+'<span>Votre profil est complété à '+pc.pct+' %. <button class="p-link" data-go="profil">Le compléter</button></span></p>' : '') +
        '<button class="btn btn-o" id="btnSubmit"'+(ds.missing.length || !pc.done ? ' disabled' : '')+'>Soumettre mon dossier</button></div>';
    var opt = ds.types.filter(function(t){ return !ds.info[t].req; });
    var ag = state.agDocs || [];
    function agRow(x){
      var neuf = !x.vu_at, recu = !!x.paiement_id || x.doc_type === "Reçu de paiement";
      var info = agDate(x) + (recu && x.message ? ' · <span class="nw">' + esc(String(x.message).replace(/^Reçu n° ([^ :]+).*$/, "n° $1")) + '</span>' : '');
      return '<div class="cs-agw'+(neuf ? ' new' : '')+'"><div class="cs-agr"><span class="cs-agi">'+svg(recu ? "gift" : "doc",16)+'</span><div class="cs-agt"><b>'+esc(x.doc_type)+'</b>' +
        '<small>'+(neuf ? '<span class="p-badge redo">Nouveau</span> ' : '')+info+'</small></div>' +
        (x.archived_at ? '<span class="p-badge none">Archivé</span>' : '<button class="'+(neuf ? 'btn btn-o sm' : 'cs-agdl')+'" data-view="'+esc(x.file_path)+'" aria-label="Télécharger '+esc(x.doc_type)+'">'+svg("arrow",14)+(neuf ? '<span>Télécharger</span>' : '')+'</button>') + '</div>' +
        (!recu && x.message ? '<p class="cs-agmsg">'+esc(x.message)+'</p>' : '') + '</div>';
    }
    var agSec = ag.length ? '<section class="cs-card cs-list cs-ag"><h3 class="cs-lh">'+svg("mail",16)+' Documents de l\'agence <span class="cs-agn">'+ag.length+'</span></h3>' +
      ag.slice(0, 3).map(agRow).join("") +
      (ag.length > 3 ? '<details class="cs-agmore"><summary>Voir les '+(ag.length - 3)+' autres documents</summary>'+ag.slice(3).map(agRow).join("")+'</details>' : '') + '</section>' : '';
    if (nouveaux()) { sb.rpc("marquer_docs_vus").then(function(){ ag.forEach(function(x){ if (!x.vu_at) x.vu_at = new Date().toISOString(); }); }); }
    return '<h1 class="cs-title">Mes documents</h1>' + agSec +
      '<section class="cs-card"><div class="cs-h"><h2>Documents obligatoires</h2><span><b>'+ds.nOk+'</b>/'+REQ.length+' validés</span></div>' +
        '<div class="cs-bar"><i style="width:'+Math.round(ds.nOk/Math.max(1,REQ.length)*100)+'%"></i></div>' +
        '<p class="p-muted cs-small">PDF, JPG ou PNG. Les fichiers lourds sont allégés automatiquement avant l\'envoi. Un document scanné lisible est préférable à une photo.</p></section>' +
      (ds.redo.length ? '<div class="p-alert err">'+svg("info",18)+'<span>'+(EN ? 'To redo: <b>'+ds.redo.map(function(x){ return esc(window.EA_T ? window.EA_T(x) : x); }).join(", ")+'</b>. The reason is shown under the document.' : 'À refaire : <b>'+ds.redo.map(esc).join(", ")+'</b>. Le motif est indiqué sous le document.')+'</span></div>' : '') +
      '<div id="upMsg"></div>' + submitBox +
      '<section class="cs-card cs-list"><h3 class="cs-lh">À fournir maintenant · pour soumettre le dossier</h3>'+REQ.map(row).join("")+'</section>' +
      '<section class="cs-card cs-list"><h3 class="cs-lh">À fournir ensuite · pour la suite de votre dossier</h3><p class="p-muted cs-small">Ils ne bloquent pas la soumission, mais votre conseiller en aura besoin pour la suite de la procédure : déposez-les dès que vous les avez.</p>'+opt.map(row).join("")+'</section>';
  }

  function payKind(title){
    if (/orange|money|mobile/i.test(title)) return ["ID de transaction Orange Money", "Copiez l'identifiant reçu par SMS après le transfert.", "Ex. : PP241214.1530.A12345"];
    if (/étranger|etranger|western|moneygram/i.test(title)) return ["Code de transfert (MTCN) ou référence", "Indiquez le code reçu à l'envoi (Western Union, MoneyGram, RIA…) ou la référence du virement international.", "Ex. : 1234567890"];
    if (/virement|banc|banque/i.test(title)) return ["Référence du virement", "Indiquez la référence figurant sur le reçu ou l'avis de la banque.", "Ex. : VIR-20261214-0042"];
    if (/place|agence/i.test(title)) return ["Numéro du reçu", "Indiquez le numéro inscrit sur le reçu remis par l'agence.", "Ex. : Reçu n° 006"];
    return ["Référence de votre paiement", "Identifiant de transaction, référence du virement ou numéro du reçu.", "Collez ici la référence"];
  }
  function parseInstr(txt){
    txt = String(txt || "").replace(/\r/g, "");
    var parts = txt.split(/\n(?=[ \t]*\d+\.\s)/).filter(function(x){ return x.trim(); });
    var intro = /^\s*\d+\.\s/.test(parts[0]) ? "" : parts.shift();
    var foot = "";
    var methods = parts.map(function(p){
      var m = p.replace(/^\s*\d+\.\s*/, "");
      var cut = m.search(/\n\s*\n/);
      if (cut > -1) { foot += m.slice(cut).trim() + "\n"; m = m.slice(0, cut); }
      var lines = m.split("\n");
      return { t: lines.shift().trim(), b: lines.map(function(l){ return l.trim(); }).filter(Boolean).join("\n") };
    });
    return { intro: intro.trim(), methods: methods, foot: foot.trim() };
  }
  var PAYM = 0;
  function vPay(){
    var d = state.dossier, I = parseInstr(state.settings.paiement_instructions);
    var pend = state.pays.filter(function(p){ return p.status === "en_attente"; });
    var other = state.pays.filter(function(p){ return p.status !== "en_attente"; });
    var out = '<h1 class="cs-title">Paiements</h1>';
    if (!state.pays.length) out += '<section class="cs-card"><p class="p-muted">Aucun paiement pour l\'instant. Après la soumission de votre dossier, la demande de paiement apparaît ici et vous est envoyée par e-mail.</p></section>';
    pend.forEach(function(p){
      var m = I.methods[PAYM] || I.methods[0], k = payKind(m ? m.t : "");
      out += '<section class="cs-card cs-due"><div class="cs-h"><div><small class="p-muted">À régler</small><h2>'+esc(p.libelle)+'</h2></div><span class="p-badge wait">En attente</span></div><p class="cs-amt">'+fcfa(p.montant)+'</p></section>' +
        (I.methods.length ? '<h3 class="cs-step">1. Choisissez comment payer</h3><div class="cs-methods" role="group" aria-label="Moyen de paiement">' +
          I.methods.map(function(x, i){ return '<button data-paym="'+i+'" class="'+(i===PAYM?"on":"")+'">'+esc(x.t)+'</button>'; }).join("") + '</div>' +
          '<section class="cs-card cs-how">'+(m && m.b ? '<p class="cs-pre">'+esc(m.b)+'</p>' : '')+'<div class="cs-motif"><span>Motif à indiquer</span><b>'+esc(d.numero)+'</b></div>'+(I.foot ? '<p class="p-muted cs-small cs-pre">'+esc(I.foot)+'</p>' : '')+'</section>'
          : '<section class="cs-card cs-how">'+(state.settings.paiement_instructions ? '<p class="cs-pre">'+esc(state.settings.paiement_instructions)+'</p>' : '<p>Les consignes de paiement vous ont été envoyées par e-mail.</p>')+'<div class="cs-motif"><span>Motif à indiquer</span><b>'+esc(d.numero)+'</b></div></section>') +
        '<h3 class="cs-step">2. Confirmez votre paiement</h3>' +
        '<section class="cs-card"><form class="p-form fPay" data-id="'+p.id+'"><label>'+k[0]+'<small>'+k[1]+'</small><input name="ref" required minlength="3" autocomplete="off" placeholder="'+k[2]+'"></label><button class="btn btn-o" type="submit">J\'ai payé, envoyer à l\'agence</button></form><div class="payMsg"></div><p class="p-muted cs-small">L\'agence vérifie la réception puis confirme. Vous recevez un e-mail.</p></section>';
    });
    if (other.length) out += '<h3 class="cs-step">Historique des paiements</h3><section class="cs-card cs-list">' + other.map(function(p){
      var st = p.status === "declare" ? ["wait","En vérification","Référence : "+esc(p.ref)] : ["ok","Payé","Confirmé le "+fdate(p.confirmed_at)];
      var rc = (state.agDocs || []).filter(function(x){ return x.paiement_id === p.id; })[0];
      return '<div class="cs-doc"><div class="cs-doc-h"><div><b>'+esc(p.libelle)+'</b><span class="p-badge '+st[0]+'">'+st[1]+'</span></div><b class="cs-sum">'+fcfa(p.montant)+'</b></div><small class="p-muted">'+st[2]+'</small>' +
        (rc && !rc.archived_at ? '<button class="p-link cs-rc" data-view="'+esc(rc.file_path)+'">'+svg("doc",15)+'Télécharger le reçu'+(p.recu_numero ? ' n° '+esc(p.recu_numero) : '')+'</button>' : '') + '</div>';
    }).join("") + '</section>';
    return out;
  }

  function field(x, val){
    var id = "pf_" + x.k, v = esc(val || ""), req = x.req ? " required" : "";
    var lab = '<span>'+esc(x.l)+(x.req ? '' : ' <small>facultatif</small>')+'</span>'+(x.h ? '<small>'+esc(x.h)+'</small>' : '');
    var inp;
    if (x.type === "select") inp = '<select id="'+id+'" name="'+x.k+'"'+req+'><option value="">Choisir…</option>'+x.o.map(function(o){ return '<option'+(o===val?' selected':'')+'>'+esc(o)+'</option>'; }).join("")+'</select>';
    else if (x.type === "textarea") inp = '<textarea id="'+id+'" name="'+x.k+'" rows="3" maxlength="1000" placeholder="'+esc(x.ph||"")+'">'+v+'</textarea>';
    else inp = '<input id="'+id+'" name="'+x.k+'" type="'+(x.type==="number"?"text":(x.type||"text"))+'"'+(x.type==="number"?' inputmode="numeric" maxlength="4"':' maxlength="160"')+' value="'+v+'" placeholder="'+esc(x.ph||"")+'"'+req+'>';
    return '<label for="'+id+'"'+(x.type==="textarea"?' class="cs-wide"':'')+'>'+lab+inp+'</label>';
  }
  function vProfil(ds, pc){
    var p = state.profile, d = state.dossier, det = p.details || {};
    var secs = PROF.sections(d.type_projet);
    var has = Object.keys(det).some(function(k){ return det[k]; }), edit = PEDIT || !has;
    return '<h1 class="cs-title">Mon profil</h1>' +
      '<section class="cs-card"><div class="cs-h"><h2>'+(pc.done ? 'Profil complet' : 'Profil complété à '+pc.pct+'\u00a0%')+'</h2></div><div class="cs-bar"><i style="width:'+pc.pct+'%"></i></div>' +
        '<p class="p-muted cs-small">Ces informations nous servent à préparer votre dossier ('+esc(TYPE_LBL[d.type_projet] || TYPE_LBL.etudes)+').'+(edit ? ' Les champs sans mention « facultatif » sont nécessaires pour soumettre votre dossier.' : '')+'</p>' +
        (edit ? '' : '<button class="btn '+(pc.done ? 'btn-line' : 'btn-o')+' cs-pbtn" data-pedit>'+(pc.done ? 'Modifier mon profil' : 'Compléter mon profil')+' '+svg("arrow",16)+'</button>') + '</section>' +
      '<section class="cs-card"><h2 class="cs-h2">Mon compte</h2><ul class="a-info"><li><small>Nom</small>'+esc(p.full_name)+'</li><li><small>E-mail</small>'+esc(p.email)+'</li><li><small>WhatsApp</small>'+esc(p.phone)+'</li><li><small>Projet</small>'+esc(TYPE_LBL[d.type_projet] || TYPE_LBL.etudes)+(d.destination ? ' · '+esc(d.destination) : '')+'</li></ul>' +
        '<p class="p-muted cs-small">Pour modifier ces informations ou changer de projet, écrivez-nous sur WhatsApp.</p></section>' +
      (edit ?
      '<form id="fProfil" class="cs-pform" novalidate>' + secs.map(function(s){
        return '<section class="cs-card"><h2 class="cs-h2">'+esc(s.t)+'</h2><div class="cs-fgrid">'+s.f.map(function(x){ return field(x, det[x.k]); }).join("")+'</div></section>';
      }).join("") +
      '<div id="profMsg"></div><div class="cs-save"><button class="btn btn-o" type="submit">Enregistrer mon profil</button>'+(has ? '<button class="btn btn-line" type="button" id="pCancel">Annuler</button>' : '')+'</div></form>'
      :
      secs.map(function(s){
        return '<section class="cs-card"><h2 class="cs-h2">'+esc(s.t)+'</h2><dl class="cs-dl">'+s.f.map(function(x){
          var v = fval(x, det[x.k]);
          return '<div><dt>'+esc(x.l)+'</dt><dd>'+(v ? esc(v) : (x.req ? '<span class="cs-miss">À compléter</span>' : '<span class="p-muted">—</span>'))+'</dd></div>';
        }).join("")+'</dl></section>';
      }).join("") +
      '<div class="cs-save"><button class="btn btn-o" data-pedit>'+svg("doc",18)+(pc.done ? 'Modifier mon profil' : 'Compléter mon profil')+'</button></div>') +
      '<button class="btn btn-line cs-out-m" data-out>Se déconnecter</button>';
  }

  function bind(){
    root.querySelectorAll("[data-go]").forEach(function(b){ b.addEventListener("click", function(){ go(b.dataset.go); }); });
    root.querySelectorAll("[data-out]").forEach(function(b){ b.addEventListener("click", logout); });
    root.querySelectorAll("[data-paym]").forEach(function(b){ b.addEventListener("click", function(){ PAYM = +b.dataset.paym; dashboard(); }); });
    root.querySelectorAll("input[type=file]").forEach(function(inp){ inp.addEventListener("change", function(){ upload(inp); }); });
    root.querySelectorAll("[data-view]").forEach(function(b){ b.addEventListener("click", function(){ view(b.dataset.view); }); });
    root.querySelectorAll("[data-del]").forEach(function(b){ b.addEventListener("click", function(){ del(b); }); });
    var bs = document.getElementById("btnSubmit");
    if (bs) bs.addEventListener("click", function(){
      ask({ titre: "Soumettre votre dossier ?", texte: "Vous recevrez ensuite par e-mail les consignes de paiement.", ok: "Soumettre" }).then(function(a){ if (!a.ok) return;
      busy(bs, true, "Envoi…");
      sb.rpc("submit_dossier").then(function(r){
        if (r.error) { busy(bs,false); document.getElementById("upMsg").innerHTML = alertBox("err", errFr(r.error)); return; }
        VIEW = "pay"; refresh(alertBox("ok", "Votre dossier a bien été soumis. Les consignes de paiement sont ci-dessous et vous ont aussi été envoyées par e-mail."));
      });
      });
    });
    root.querySelectorAll(".fPay").forEach(function(fp){ fp.addEventListener("submit", function(e){
      e.preventDefault(); var b = fp.querySelector("button"); busy(b, true, "Envoi…");
      sb.rpc("declare_paiement", { p_id: fp.dataset.id, ref: fp.ref.value.trim() }).then(function(r){
        if (r.error) { busy(b,false); fp.nextElementSibling.innerHTML = alertBox("err", errFr(r.error)); return; }
        refresh(alertBox("ok", "Merci ! Votre paiement est déclaré. Nous confirmons dès réception."));
      });
    }); });
    root.querySelectorAll("[data-pedit]").forEach(function(b){ b.addEventListener("click", function(){ PEDIT = true; dashboard(); var f = document.getElementById("fProfil"); if (f) f.scrollIntoView({ block: "start" }); }); });
    var pcx = document.getElementById("pCancel"); if (pcx) pcx.addEventListener("click", function(){ PEDIT = false; dashboard(); window.scrollTo(0, 0); });
    var fp = document.getElementById("fProfil");
    if (fp) fp.addEventListener("submit", function(e){
      e.preventDefault();
      var det = {}; Array.prototype.forEach.call(fp.elements, function(el){ if (el.name) det[el.name] = el.value.trim(); });
      var b = fp.querySelector("button[type=submit]"); busy(b, true, "Enregistrement…");
      sb.from("profiles").update({ details: det, details_updated_at: new Date().toISOString() }).eq("id", state.profile.id).then(function(r){
        busy(b, false);
        if (r.error) { document.getElementById("profMsg").innerHTML = alertBox("err", errFr(r.error)); return; }
        var c = PROF.completion(det, state.dossier.type_projet);
        PEDIT = false; window.scrollTo(0, 0);
        refresh(alertBox(c.done ? "ok" : "info", c.done ? "Votre profil est enregistré et complet. Merci !" : "Profil enregistré. Il reste à compléter : " + c.missing.map(esc).join(", ") + "."));
      });
    });
  }

  // Réduit les photos (JPG/PNG/WEBP) à 2000 px max en JPEG qualité 0,82 : 4 Mo -> ~500 Ko
  // Optimisation des fichiers avant envoi : plus de dossiers tiennent dans l'espace de stockage
  function compressImage(f){
    return new Promise(function(res){
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 300*1024) return res(f);
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function(){
        var k = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function(bl){
          if (!bl || bl.size >= f.size) return res(f);
          res(new File([bl], f.name.replace(/\.(png|webp|jpe?g)$/i,"") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.75);
      };
      img.onerror = function(){ URL.revokeObjectURL(url); res(f); };
      img.src = url;
    });
  }
  function loadJs(src, ok){
    if (ok()) return Promise.resolve();
    return new Promise(function(res, rej){ var sc = document.createElement("script"); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  }
  // PDF scannés lourds : chaque page est ré-encodée en JPEG (≈ 150 ppp), puis le PDF est reconstruit.
  // On garde l'original si le gain est faible ou en cas de problème.
  function compressPdf(f, onStep){
    if (!/\.pdf$/i.test(f.name) || f.size < 800*1024) return Promise.resolve(f);
    var CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
    return Promise.all([
      loadJs(CDN + "pdf.js/3.11.174/pdf.min.js", function(){ return !!window.pdfjsLib; }),
      loadJs(CDN + "jspdf/2.5.1/jspdf.umd.min.js", function(){ return !!(window.jspdf && window.jspdf.jsPDF); })
    ]).then(function(){
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + "pdf.js/3.11.174/pdf.worker.min.js";
      return f.arrayBuffer();
    }).then(function(buf){
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function(pdf){
      if (pdf.numPages > 15) return f;
      var out = null, i = 0;
      function page(){
        if (i >= pdf.numPages) return Promise.resolve();
        i++; if (onStep) onStep(i, pdf.numPages);
        return pdf.getPage(i).then(function(pg){
          var v1 = pg.getViewport({ scale: 1 }), sc = Math.min(2, 1600 / Math.max(v1.width, v1.height)), vp = pg.getViewport({ scale: sc });
          var c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
          return pg.render({ canvasContext: x, viewport: vp }).promise.then(function(){
            var w = v1.width, h = v1.height, o = w > h ? "l" : "p";
            if (!out) out = new window.jspdf.jsPDF({ unit: "pt", format: [w, h], orientation: o, compress: true });
            else out.addPage([w, h], o);
            out.addImage(c.toDataURL("image/jpeg", 0.72), "JPEG", 0, 0, w, h);
            c.width = c.height = 0;
            return page();
          });
        });
      }
      return page().then(function(){
        var bl = out.output("blob");
        if (!bl || bl.size > f.size * 0.75) return f;
        return new File([bl], f.name, { type: "application/pdf" });
      });
    }).catch(function(){ return f; });
  }
  function compress(f, onStep){ return /\.pdf$/i.test(f.name) ? compressPdf(f, onStep) : compressImage(f); }
  function upload(inp){
    var f0 = inp.files[0], msg = document.getElementById("upMsg");
    if (!f0) return;
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(f0.name)) { msg.innerHTML = alertBox("err", "Format non accepté. Utilisez un PDF, JPG ou PNG."); return; }
    msg.innerHTML = alertBox("info", "Préparation de « "+esc(f0.name)+" »…");
    if (f0.size > 15 * 1024 * 1024) { msg.innerHTML = alertBox("err", "« "+esc(f0.name)+" » est trop lourd (plus de 15 Mo). Scannez-le en qualité standard puis réessayez."); return; }
    compress(f0, function(i, n){ msg.innerHTML = alertBox("info", "Optimisation de « "+esc(f0.name)+" » (page "+i+"/"+n+")…"); }).then(function(f){ send(inp, f); });
  }
  function send(inp, f){
    var t = inp.dataset.type, msg = document.getElementById("upMsg");
    if (f.size > MAX) { msg.innerHTML = alertBox("err", "« "+esc(f.name)+" » dépasse 3 Mo. Réduisez sa taille (par exemple avec ilovepdf.com ou en le scannant en qualité standard), puis réessayez."); return; }
    var lab = inp.parentNode; lab.classList.add("loading"); lab.firstChild && (lab.dataset.h = lab.innerHTML);
    msg.innerHTML = alertBox("info", "Envoi de « "+esc(f.name)+" » en cours…");
    var safe = f.name.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-80);
    var path = state.profile.id + "/" + Date.now() + "-" + safe;
    sb.storage.from("documents").upload(path, f, { contentType: f.type || undefined, upsert: false }).then(function(r){
      if (r.error) throw r.error;
      return sb.from("documents").insert({ dossier_id: state.dossier.id, student_id: state.profile.id, doc_type: t, file_path: path, file_name: f.name, size_bytes: f.size }).then(function(r2){
        if (r2.error) { sb.storage.from("documents").remove([path]); throw r2.error; }
        // La nouvelle version remplace l'ancienne « à refaire » du même document
        var old = state.docs.filter(function(x){ return x.doc_type === t && x.status === "a_refaire"; });
        if (!old.length) return;
        return sb.from("documents").delete().in("id", old.map(function(x){ return x.id; })).then(function(){
          return sb.storage.from("documents").remove(old.map(function(x){ return x.file_path; }));
        });
      });
    }).then(function(){ return refresh(alertBox("ok", "« "+esc(f.name)+" » a bien été envoyé. Notre équipe va le vérifier.")); })
      .catch(function(e){ msg.innerHTML = alertBox("err", errFr(e)); lab.classList.remove("loading"); });
  }
  function view(path){
    var w = null; try { w = window.open("", "_blank"); } catch(e) {}
    sb.storage.from("documents").createSignedUrl(path, 300).then(function(r){
      if (r.error) { if (w) w.close(); return alert(errFr(r.error)); }
      if (w) { try { w.opener = null; } catch(e) {} w.location.href = r.data.signedUrl; } else location.href = r.data.signedUrl;
    });
  }
  function ask(o){ return window.EA_ASK ? window.EA_ASK(o) : Promise.resolve({ ok: confirm(o.titre) }); }
  function del(b){
    ask({ titre: "Supprimer ce document ?", ok: "Supprimer", danger: true }).then(function(a){ if (a.ok) delNow(b); });
  }
  function delNow(b){
    sb.from("documents").delete().eq("id", b.dataset.del).then(function(r){
      if (r.error) throw r.error;
      return sb.storage.from("documents").remove([b.dataset.path]);
    }).then(function(){ refresh(); }).catch(function(e){ document.getElementById("upMsg").innerHTML = alertBox("err", errFr(e)); });
  }
  function refresh(notice){ return load().then(function(ok){ if (ok) dashboard(notice); }); }
  function logout(){ sb.auth.signOut().then(function(){ authView("login"); }); }

  function start(notice){
    root.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement de votre espace…</div>';
    sb.auth.getSession().then(function(r){
      if (!r.data || !r.data.session) return authView(/inscription/.test(location.hash) || /[?&]projet=/.test(location.search) ? "signup" : "login", notice);
      return refresh(notice).catch(function(e){ root.innerHTML = '<div class="p-card p-narrow">'+alertBox("err", errFr(e))+'<button class="btn btn-line" id="retry">Réessayer</button></div>'; document.getElementById("retry").onclick = function(){ start(); }; });
    });
  }

  var recovering = /type=recovery/.test(location.hash);

  // Clavier mobile : on retire la barre d'onglets fixe pendant la saisie
  document.addEventListener("focusin", function(e){ if (e.target.matches && e.target.matches("input,select,textarea")) document.body.classList.add("kb"); });
  document.addEventListener("focusout", function(){ setTimeout(function(){ var a = document.activeElement; if (!(a && a.matches && a.matches("input,select,textarea"))) document.body.classList.remove("kb"); }, 120); });
  sb.auth.onAuthStateChange(function(ev){ if (ev === "PASSWORD_RECOVERY") { recovering = true; newPasswordView(); } });
  if (recovering) newPasswordView(); else start(/type=signup|type=email/.test(location.hash) ? alertBox("ok","Votre adresse e-mail est confirmée. Bienvenue !") : "");
});
