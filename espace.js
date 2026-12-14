/* Espace étudiant Educ'Assure */
window.addEventListener("DOMContentLoaded", function(){
  var root = document.getElementById("portal");
  if (!root) return;
  var CFG = window.EA_CONFIG || {};
  var EN = (document.documentElement.lang || "fr").indexOf("en") === 0, SUF = EN ? "-en" : "";
  var WA = CFG.whatsapp || "22651634444";
  var REQ = CFG.documentsObligatoires || CFG.documentsDemandes || [];
  var OPT = CFG.documentsFacultatifs || ["Autre document"];
  var DOCS = REQ.concat(OPT);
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
    var NEN = { CN:"China", JP:"Japan", MY:"Malaysia", SG:"Singapore", IN:"India", TR:"Türkiye", AE:"Dubai", DE:"Germany", ES:"Spain", CH:"Switzerland", BE:"Belgium", HU:"Hungary", LU:"Luxembourg", FR:"France", CA:"Canada", MA:"Morocco", GH:"Ghana" };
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
          '<div class="p-tabs" role="tablist"><button data-t="login" class="'+(tab==="login"?"on":"")+'">Se connecter</button><button data-t="signup" class="'+(tab==="signup"?"on":"")+'">Créer un compte</button></div>' +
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
            '<label>Mon projet<select name="type_projet"><option value="etudes">Études à l\'étranger</option><option value="bourse">Bourse gouvernementale</option><option value="travail">Contrat de travail</option></select></label>' +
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
          state = { profile: pr.data || {}, dossier: r[0].data, steps: r[1].data, docs: r[2].data, events: r[3].data, settings: r[4].data || {}, pays: r[5].data || [] };
          return true;
        });
      });
    });
  }

  function dashboard(notice){
    var p = state.profile, d = state.dossier, steps = state.steps;
    var cur = steps.filter(function(s){ return s.id === d.step_id; })[0] || steps[0];
    var curPos = cur.position;
    var lastMsg = state.events.filter(function(e){ return e.message; })[0];
    var first = (p.full_name || "").split(" ")[0] || "";
    var waMsg = EN ? "Hello Educ'Assure, this is " + (p.full_name || "") + " (application " + d.numero + "). I have a question about my application: " : "Bonjour Educ'Assure, c'est " + (p.full_name || "") + " (dossier " + d.numero + "). J'ai une question sur mon dossier : ";

    var stepper = steps.map(function(s){
      var st = s.position < curPos ? "done" : (s.position === curPos ? "cur" : "todo");
      return '<li class="'+st+'"><span class="sd">'+(st==="done"?svg("check",16):s.position)+'</span><div><b>'+esc(s.label)+'</b>'+(st==="cur"?'<small>'+esc(s.description)+'</small>':'')+'</div></li>';
    }).join("");

    var byType = {}; state.docs.forEach(function(x){ (byType[x.doc_type] = byType[x.doc_type] || []).push(x); });
    var types = DOCS.slice(); Object.keys(byType).forEach(function(t){ if (types.indexOf(t) < 0) types.push(t); });
    var nOk = 0;
    var docRows = types.map(function(t, i){
      var list = byType[t] || [];
      var stat = !list.length ? ["none","À déposer"] :
        list.some(function(x){ return x.status==="a_refaire"; }) ? ["redo","À refaire"] :
        list.every(function(x){ return x.status==="valide"; }) ? ["ok","Validé"] : ["wait","En vérification"];
      var req = REQ.indexOf(t) > -1;
      if (stat[0] === "ok" && req) nOk++;
      var files = list.map(function(x){
        return '<div class="p-file"><span class="fi">'+svg("doc",16)+'</span><div class="fn"><span>'+esc(x.file_name)+'</span><small>'+fsize(x.size_bytes)+' · '+fdate(x.uploaded_at)+'</small>' +
          (x.status==="a_refaire" && x.commentaire ? '<em class="p-com">'+svg("info",14)+esc(x.commentaire)+'</em>' : '') + '</div>' +
          '<span class="p-badge '+({recu:"wait",valide:"ok",a_refaire:"redo"}[x.status])+'">'+({recu:"Reçu",valide:"Validé",a_refaire:"À refaire"}[x.status])+'</span>' +
          '<button class="p-ic" data-view="'+esc(x.file_path)+'" title="Voir">'+svg("arrow",16)+'</button>' +
          (x.status!=="valide" ? '<button class="p-ic del" data-del="'+x.id+'" data-path="'+esc(x.file_path)+'" title="Supprimer">'+svg("x",16)+'</button>' : '') + '</div>';
      }).join("");
      return '<div class="p-doc"><div class="p-doc-h"><div><b>'+esc(t)+'</b><span class="p-badge '+stat[0]+'">'+stat[1]+'</span><span class="p-req'+(req?' on':'')+'">'+(req?'Obligatoire':'Facultatif')+'</span></div>' +
        '<label class="btn btn-line p-up">'+svg("plus",16)+(list.length?'Ajouter':'Déposer')+'<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" data-type="'+esc(t)+'" hidden></label></div>' + files + '</div>';
    }).join("");

    var hist = state.events.map(function(e){
      var s = steps.filter(function(x){ return x.id === e.step_id; })[0];
      return '<li><span class="hd"></span><div><small>'+fdate(e.created_at)+'</small><b>'+esc(s ? s.label : "Mise à jour")+'</b>'+(e.message?'<p>'+esc(e.message)+'</p>':'')+'</div></li>';
    }).join("");

    var bourse = d.type_projet === "bourse";
    var fee = fcfa(bourse ? (state.settings.frais_bourse_etude || 10000) : (state.settings.frais_montant || 15000));
    var feeName = bourse ? "frais d'étude du dossier" : "frais d'ouverture et de suivi du dossier";
    var payBox = state.pays.map(function(p){
      var head = '<div class="p-pay-h">'+svg("gift",20)+'<div><small>'+esc(p.libelle)+'</small><b>'+fcfa(p.montant)+'</b></div></div>';
      if (p.status === "en_attente") return '<div class="p-pay">'+head +
        (state.settings.paiement_instructions ? '<div class="p-instr">'+esc(state.settings.paiement_instructions)+'</div>' : '<p>Les consignes de paiement vous ont été envoyées par e-mail.</p>') +
        '<p class="p-ref">Motif à indiquer : <b>'+esc(d.numero)+'</b></p>' +
        '<form class="p-form fPay" data-id="'+p.id+'"><label>Référence de votre paiement<small>Orange Money : l\'identifiant de transaction reçu par SMS (ex. : PP241214.1530.A12345). Virement : la référence du virement. Depuis l\'étranger (Western Union, MoneyGram, RIA…) : le code de transfert (MTCN). Sur place : le numéro du reçu remis par l\'agence.</small><input name="ref" required minlength="3" autocomplete="off" placeholder="Collez ici la référence"></label><button class="btn btn-o" type="submit">J\'ai effectué le paiement</button></form><div class="payMsg"></div></div>';
      if (p.status === "declare") return '<div class="p-pay ok-soft">'+svg("clock",20)+'<div><b>'+esc(p.libelle)+' · '+fcfa(p.montant)+'</b><p>Paiement déclaré (référence : '+esc(p.ref)+'). Nous vérifions la réception et confirmons sous peu.</p></div></div>';
      return '<div class="p-pay done">'+svg("check",20)+'<div><b>'+esc(p.libelle)+' · '+fcfa(p.montant)+'</b><p>Payé, merci !</p></div></div>';
    }).join("");

    var missing = REQ.filter(function(t){ return !(byType[t] && byType[t].length); });
    var submitBox = d.submitted_at
      ? '<div class="p-submitted">'+svg("check",18)+'<span>Dossier soumis le <b>'+fdate(d.submitted_at)+'</b>. Vous pouvez encore ajouter ou remplacer des documents si l\'agence vous le demande.</span></div>'
      : '<div class="p-submit"><div><b>Quand vos documents sont prêts, soumettez votre dossier.</b><p>Après la soumission, les consignes de paiement des '+feeName+' (<b>'+fee+'</b>) vous sont envoyées par e-mail. L\'étude de votre dossier commence dès réception du paiement.</p></div>' +
        (missing.length ? '<p class="p-missing">'+svg("info",16)+'<span>Documents obligatoires manquants : <b>'+missing.map(esc).join(", ")+'</b></span></p>' : '') +
        '<button class="btn btn-o" id="btnSubmit"'+(missing.length ? ' disabled' : '')+'>Soumettre mon dossier</button></div>';

    root.innerHTML = (notice||"") +
      '<div class="p-top"><div><span class="eyebrow">Mon espace</span><h1>Bonjour '+esc(first)+' 👋</h1><p class="p-muted">Dossier <b>'+esc(d.numero)+'</b>'+(bourse?' · <b>Bourse gouvernementale</b>':'')+(d.type_projet==='travail'?' · <b>Contrat de travail</b>':'')+(d.destination?' · Destination : <b>'+esc(d.destination)+'</b>':'')+(d.programme?' · '+esc(d.programme):'')+'</p></div>' +
      '<div class="p-top-act"><a class="btn btn-wa" target="_blank" rel="noopener" href="'+waLink(waMsg)+'">'+svg("wa",18)+'Une question ? WhatsApp</a><button class="btn btn-line" id="out">Se déconnecter</button></div></div>' +
      '<div class="p-grid">' +
        '<section class="p-card p-status"><span class="eyebrow">Où en est mon dossier ?</span>' +
          '<div class="p-now"><span class="p-now-n">'+curPos+'<small>/'+steps.length+'</small></span><div><h2>'+esc(cur.label)+'</h2><p>'+esc(cur.description)+'</p></div></div>' +
          '<div class="p-prog"><i style="width:'+Math.round((curPos-1)/(steps.length-1)*100)+'%"></i></div>' +
          (lastMsg ? '<div class="p-msg">'+svg("info",18)+'<div><small>Message de l\'agence · '+fdate(lastMsg.created_at)+'</small><p>'+esc(lastMsg.message)+'</p></div></div>' : '') +
          '<div id="payZone">'+payBox+'</div>' +
          '<ol class="p-steps">'+stepper+'</ol>' +
          '<p class="p-muted" style="font-size:.85rem;margin-top:14px">Dernière mise à jour : '+fdate(d.updated_at)+'. Vous recevez un e-mail à chaque nouvelle étape.</p>' +
        '</section>' +
        '<section class="p-card"><div class="p-sec-h"><div><span class="eyebrow">Mes documents</span><h2>Documents de candidature</h2></div><span class="p-count">'+nOk+'/'+REQ.length+' obligatoires validés</span></div>' +
          '<p class="p-muted" style="margin-bottom:16px">Formats acceptés : PDF, JPG ou PNG, 3 Mo maximum par fichier. Un document scanné lisible est préférable à une photo.</p>' +
          '<div id="upMsg"></div>'+submitBox+'<div class="p-docs">'+docRows+'</div></section>' +
        '<section class="p-card"><span class="eyebrow">Historique</span><h2 style="margin-bottom:14px">Suivi des mises à jour</h2><ul class="p-hist">'+hist+'</ul></section>' +
      '</div>';

    document.getElementById("out").onclick = logout;
    root.querySelectorAll("input[type=file]").forEach(function(inp){ inp.addEventListener("change", function(){ upload(inp); }); });
    root.querySelectorAll("[data-view]").forEach(function(b){ b.addEventListener("click", function(){ view(b.dataset.view); }); });
    root.querySelectorAll("[data-del]").forEach(function(b){ b.addEventListener("click", function(){ del(b); }); });
    var bs = document.getElementById("btnSubmit");
    if (bs) bs.addEventListener("click", function(){
      if (!confirm("Soumettre votre dossier à Educ'Assure ? Vous recevrez ensuite par e-mail les consignes de paiement.")) return;
      busy(bs, true, "Envoi…");
      sb.rpc("submit_dossier").then(function(r){
        if (r.error) { busy(bs,false); document.getElementById("upMsg").innerHTML = alertBox("err", errFr(r.error)); return; }
        refresh(alertBox("ok", "Votre dossier a bien été soumis. Les consignes de paiement vous sont envoyées par e-mail : l'étude de votre dossier commence dès réception du paiement."));
      });
    });
    root.querySelectorAll(".fPay").forEach(function(fp){ fp.addEventListener("submit", function(e){
      e.preventDefault(); var b = fp.querySelector("button"); busy(b, true, "Envoi…");
      sb.rpc("declare_paiement", { p_id: fp.dataset.id, ref: fp.ref.value.trim() }).then(function(r){
        if (r.error) { busy(b,false); fp.nextElementSibling.innerHTML = alertBox("err", errFr(r.error)); return; }
        refresh(alertBox("ok", "Merci ! Votre paiement est déclaré. Nous confirmons dès réception."));
      });
    }); });
  }

  // Réduit les photos (JPG/PNG/WEBP) à 2000 px max en JPEG qualité 0,82 : 4 Mo -> ~500 Ko
  function compress(f){
    return new Promise(function(res){
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 600*1024) return res(f);
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function(){
        var k = Math.min(1, 2000 / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function(bl){
          if (!bl || bl.size >= f.size) return res(f);
          res(new File([bl], f.name.replace(/\.(png|webp|jpe?g)$/i,"") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.82);
      };
      img.onerror = function(){ URL.revokeObjectURL(url); res(f); };
      img.src = url;
    });
  }
  function upload(inp){
    var f0 = inp.files[0], msg = document.getElementById("upMsg");
    if (!f0) return;
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(f0.name)) { msg.innerHTML = alertBox("err", "Format non accepté. Utilisez un PDF, JPG ou PNG."); return; }
    msg.innerHTML = alertBox("info", "Préparation de « "+esc(f0.name)+" »…");
    compress(f0).then(function(f){ send(inp, f); });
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
      });
    }).then(function(){ return refresh(alertBox("ok", "« "+esc(f.name)+" » a bien été envoyé. Notre équipe va le vérifier.")); })
      .catch(function(e){ msg.innerHTML = alertBox("err", errFr(e)); lab.classList.remove("loading"); });
  }
  function view(path){
    sb.storage.from("documents").createSignedUrl(path, 300).then(function(r){
      if (r.error) return alert(errFr(r.error));
      window.open(r.data.signedUrl, "_blank", "noopener");
    });
  }
  function del(b){
    if (!confirm("Supprimer ce document ?")) return;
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
      if (!r.data || !r.data.session) return authView(/inscription/.test(location.hash) ? "signup" : "login", notice);
      return refresh(notice).catch(function(e){ root.innerHTML = '<div class="p-card p-narrow">'+alertBox("err", errFr(e))+'<button class="btn btn-line" id="retry">Réessayer</button></div>'; document.getElementById("retry").onclick = function(){ start(); }; });
    });
  }

  var recovering = /type=recovery/.test(location.hash);
  sb.auth.onAuthStateChange(function(ev){ if (ev === "PASSWORD_RECOVERY") { recovering = true; newPasswordView(); } });
  if (recovering) newPasswordView(); else start(/type=signup|type=email/.test(location.hash) ? alertBox("ok","Votre adresse e-mail est confirmée. Bienvenue !") : "");
});
