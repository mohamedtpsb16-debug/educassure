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
  var S = { steps:[], dossiers:[], docs:[], filter:{ q:"", step:"", todo:false, pay:false }, tab:"dossiers" };
  function loadAll(){
    return Promise.all([
      sb.from("steps").select("*").order("position"),
      sb.from("dossiers").select("*, profiles!inner(full_name,phone,email,role,partner_code,created_at)").eq("profiles.role","etudiant").order("updated_at",{ascending:false}),
      sb.from("documents").select("id,dossier_id,status")
    ]).then(function(r){
      for (var i=0;i<r.length;i++) if (r[i].error) throw r[i].error;
      S.steps = r[0].data; S.dossiers = r[1].data; S.docs = r[2].data;
    });
  }
  function stepPos(id){ var s = S.steps.filter(function(x){ return x.id === id; })[0]; return s ? s.position : ""; }
  function fcfa(n){ return String(n||0).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  var PAY = { non_demande:["none","Paiement non demandé"], en_attente:["wait","Paiement demandé"], declare:["redo","Paiement déclaré"], confirme:["ok","Payé"] };
  function stepLabel(id){ var s = S.steps.filter(function(x){ return x.id === id; })[0]; return s ? s.label : ""; }
  function todoCount(did){ return S.docs.filter(function(d){ return d.dossier_id === did && d.status === "recu"; }).length; }

  /* ---------- Tableau de bord ---------- */
  function shell(){
    root.innerHTML =
      '<div class="p-top"><div><span class="eyebrow">Espace agence</span><h1>Suivi des dossiers</h1></div><div class="p-top-act">' +
      '<div class="a-tabs"><button data-tab="dossiers">Dossiers</button><button data-tab="reglages">Réglages</button><button data-tab="equipe">Équipe</button></div>' +
      '<button class="btn btn-line" id="out">Se déconnecter</button></div></div><div id="aBody"></div>';
    root.querySelectorAll(".a-tabs button").forEach(function(b){ b.onclick = function(){ S.tab = b.dataset.tab; render(); }; });
    document.getElementById("out").onclick = function(){ sb.auth.signOut().then(function(){ loginView(); }); };
  }
  function render(){
    root.querySelectorAll(".a-tabs button").forEach(function(b){ b.classList.toggle("on", b.dataset.tab === S.tab); });
    if (S.tab === "equipe") return teamView();
    if (S.tab === "reglages") return settingsView();
    var body = document.getElementById("aBody");
    var totalTodo = S.docs.filter(function(d){ return d.status === "recu"; }).length;
    var totalPay = S.dossiers.filter(function(d){ return d.payment_status === "declare"; }).length;
    var counts = S.steps.map(function(s){ return '<button class="a-stat'+(String(S.filter.step)===String(s.id)?' on':'')+'" data-step="'+s.id+'"><b>'+S.dossiers.filter(function(d){ return d.step_id === s.id; }).length+'</b><span>'+esc(s.label)+'</span></button>'; }).join("");
    body.innerHTML =
      '<div class="a-stats"><button class="a-stat'+(S.filter.step===""&&!S.filter.todo&&!S.filter.pay?' on':'')+'" data-step=""><b>'+S.dossiers.length+'</b><span>Tous les dossiers</span></button>' +
      '<button class="a-stat warn'+(S.filter.todo?' on':'')+'" data-todo="1"><b>'+totalTodo+'</b><span>Documents à vérifier</span></button>' +
      '<button class="a-stat warn'+(S.filter.pay?' on':'')+'" data-pay="1"><b>'+totalPay+'</b><span>Paiements à confirmer</span></button>' + counts + '</div>' +
      '<div class="a-bar"><input id="q" type="search" placeholder="Rechercher : nom, n° de dossier, téléphone, e-mail…" value="'+esc(S.filter.q)+'"><button class="btn btn-line" id="reload">'+svg("arrow",16)+'Actualiser</button></div>' +
      '<div class="a-list" id="list"></div>';
    body.querySelectorAll("[data-step]").forEach(function(b){ b.onclick = function(){ S.filter.step = b.dataset.step; S.filter.todo = false; S.filter.pay = false; render(); }; });
    body.querySelector("[data-todo]").onclick = function(){ S.filter.todo = !S.filter.todo; S.filter.pay = false; S.filter.step = ""; render(); };
    body.querySelector("[data-pay]").onclick = function(){ S.filter.pay = !S.filter.pay; S.filter.todo = false; S.filter.step = ""; render(); };
    var q = document.getElementById("q"); q.oninput = function(){ S.filter.q = q.value; list(); };
    document.getElementById("reload").onclick = function(){ loadAll().then(render); };
    list();
  }
  function list(){
    var q = S.filter.q.trim().toLowerCase();
    var rows = S.dossiers.filter(function(d){
      if (S.filter.step !== "" && String(d.step_id) !== String(S.filter.step)) return false;
      if (S.filter.todo && !todoCount(d.id)) return false;
      if (S.filter.pay && d.payment_status !== "declare") return false;
      if (!q) return true;
      var p = d.profiles;
      return [d.numero, p.full_name, p.phone, p.email, d.destination, p.partner_code].join(" ").toLowerCase().indexOf(q) > -1;
    });
    var el = document.getElementById("list");
    if (!rows.length) { el.innerHTML = '<div class="p-empty">Aucun dossier ne correspond.</div>'; return; }
    el.innerHTML = rows.map(function(d){
      var p = d.profiles, t = todoCount(d.id);
      return '<button class="a-row" data-id="'+d.id+'"><div class="a-who"><b>'+esc(p.full_name || "(sans nom)")+'</b><small>'+esc(d.numero)+' · '+esc(p.phone)+(p.partner_code?' · Partenaire '+esc(p.partner_code):'')+'</small></div>' +
        '<span class="a-dest">'+esc(d.destination || "—")+'</span><span class="a-step">'+stepPos(d.step_id)+'. '+esc(stepLabel(d.step_id))+'</span>' +
        '<span class="a-badges">' + (d.submitted_at ? '<span class="p-badge ok">Soumis</span>' : '<span class="p-badge none">Non soumis</span>') +
        (d.payment_status !== "non_demande" ? '<span class="p-badge '+PAY[d.payment_status][0]+'">'+PAY[d.payment_status][1]+'</span>' : '') +
        (t ? '<span class="p-badge wait">'+t+' à vérifier</span>' : '') + '</span>' + '<small class="a-date">'+fdate(d.updated_at)+'</small></button>';
    }).join("");
    el.querySelectorAll(".a-row").forEach(function(b){ b.onclick = function(){ detail(b.dataset.id); }; });
  }

  /* ---------- Fiche dossier ---------- */
  function detail(id, notice){
    var d = S.dossiers.filter(function(x){ return x.id === id; })[0]; if (!d) return;
    var p = d.profiles, body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement du dossier…</div>';
    Promise.all([
      sb.from("documents").select("*").eq("dossier_id", id).order("uploaded_at",{ascending:false}),
      sb.from("dossier_events").select("*").eq("dossier_id", id).order("created_at",{ascending:false}),
      sb.from("notes_internes").select("*").eq("dossier_id", id).order("created_at",{ascending:false})
    ]).then(function(r){
      for (var i=0;i<r.length;i++) if (r[i].error) throw r[i].error;
      var docs = r[0].data, evs = r[1].data, notes = r[2].data;
      var wa = waNum(p.phone);
      body.innerHTML = (notice||"") +
        '<button class="p-link" id="back" style="margin-bottom:14px">← Retour à la liste</button>' +
        '<div class="a-detail">' +
          '<section class="p-card"><span class="eyebrow">Dossier '+esc(d.numero)+'</span><h2 style="margin:6px 0 14px">'+esc(p.full_name)+'</h2>' +
            '<ul class="a-info"><li><small>Téléphone</small>'+esc(p.phone)+(wa?' <a class="p-link" target="_blank" rel="noopener" href="https://wa.me/'+wa+'">WhatsApp →</a>':'')+'</li><li><small>E-mail</small>'+esc(p.email)+'</li>' +
            '<li><small>Inscrit le</small>'+fdate(p.created_at)+'</li><li><small>Code partenaire</small>'+esc(p.partner_code || "—")+'</li>' +
            '<li><small>Soumission</small>'+(d.submitted_at ? 'Soumis le '+fdate(d.submitted_at, true) : 'Pas encore soumis')+'</li></ul>' +
            '<div class="a-pay"><div class="a-pay-h"><b>Frais de procédure</b><span class="p-badge '+PAY[d.payment_status][0]+'">'+PAY[d.payment_status][1]+'</span></div>' +
              (d.payment_amount ? '<p class="p-muted">Montant : '+fcfa(d.payment_amount)+(d.payment_requested_at?' · demandé le '+fdate(d.payment_requested_at):'')+'</p>' : '') +
              (d.payment_ref ? '<p>Référence déclarée : <b>'+esc(d.payment_ref)+'</b>'+(d.payment_declared_at?' ('+fdate(d.payment_declared_at,true)+')':'')+'</p>' : '') +
              (d.payment_confirmed_at ? '<p class="p-muted">Confirmé le '+fdate(d.payment_confirmed_at,true)+'</p>' : '') +
              '<div class="a-doc-act">' +
              (d.payment_status === "non_demande" ? '<button class="btn btn-o sm" id="reqPay">Envoyer la demande de paiement</button>' : '') +
              (d.payment_status === "en_attente" ? '<button class="btn btn-line sm" id="reqPay">Renvoyer les consignes</button>' : '') +
              (d.payment_status === "en_attente" || d.payment_status === "declare" ? '<button class="btn btn-t sm" id="okPay">Confirmer le paiement reçu</button>' : '') +
              '</div></div>' +
            '<form id="fD" class="p-form" style="margin-top:20px">' +
              '<label>Étape du dossier<select name="step">'+S.steps.map(function(s){ return '<option value="'+s.id+'"'+(s.id===d.step_id?' selected':'')+'>'+s.position+'. '+esc(s.label)+'</option>'; }).join("")+'</select></label>' +
              '<div class="a-2"><label>Destination<input name="destination" value="'+esc(d.destination)+'"></label><label>Programme / établissement<input name="programme" value="'+esc(d.programme)+'"></label></div>' +
              '<label>Message à l\'étudiant <small>facultatif : visible dans son espace et envoyé par e-mail</small><textarea name="message" rows="3" placeholder="Ex. : Votre candidature a été envoyée à l\'université. Réponse attendue sous 3 semaines."></textarea></label>' +
              '<button class="btn btn-t" type="submit">Enregistrer la mise à jour</button></form>' +
          '</section>' +
          '<section class="p-card"><div class="p-sec-h"><div><span class="eyebrow">Documents</span><h2>'+docs.length+' document'+(docs.length>1?'s':'')+'</h2></div></div>' +
            (docs.length ? docs.map(function(x){
              return '<div class="a-doc" data-id="'+x.id+'"><div class="p-file"><span class="fi">'+svg("doc",16)+'</span><div class="fn"><span><b>'+esc(x.doc_type)+'</b> · '+esc(x.file_name)+'</span><small>'+fsize(x.size_bytes)+' · '+fdate(x.uploaded_at, true)+'</small>' +
                (x.commentaire?'<em class="p-com">'+svg("info",14)+esc(x.commentaire)+'</em>':'')+'</div><span class="p-badge '+ST[x.status][0]+'">'+ST[x.status][1]+'</span></div>' +
                '<div class="a-doc-act"><button class="btn btn-line sm" data-open="'+esc(x.file_path)+'">Ouvrir</button><button class="btn btn-t sm" data-ok="'+x.id+'">Valider</button><button class="btn btn-o sm" data-redo="'+x.id+'">À refaire</button><button class="p-ic del" data-rm="'+x.id+'" data-path="'+esc(x.file_path)+'" title="Supprimer">'+svg("x",16)+'</button></div></div>';
            }).join("") : '<p class="p-muted">Aucun document déposé pour l\'instant.</p>') +
          '</section>' +
          '<section class="p-card"><span class="eyebrow">Notes internes</span><h2 style="margin:6px 0 4px">Visibles par l\'équipe uniquement</h2><p class="p-muted" style="font-size:.85rem">Aucun e-mail n\'est envoyé pour ces notes.</p>' +
            '<form id="fN" class="a-note-f"><input name="n" placeholder="Ajouter une note (appel, rendez-vous, paiement, relance…)" required><button class="btn btn-t sm" type="submit">Ajouter</button></form>' +
            '<ul class="a-notes">'+notes.map(function(n){ return '<li><small>'+fdate(n.created_at,true)+'</small>'+esc(n.content)+'</li>'; }).join("")+'</ul>' +
          '</section>' +
          '<section class="p-card"><span class="eyebrow">Historique visible par l\'étudiant</span><ul class="p-hist" style="margin-top:12px">'+evs.map(function(e){ return '<li><span class="hd"></span><div><small>'+fdate(e.created_at,true)+'</small><b>'+esc(stepLabel(e.step_id) || "Mise à jour")+'</b>'+(e.message?'<p>'+esc(e.message)+'</p>':'')+'</div></li>'; }).join("")+'</ul></section>' +
        '</div>';
      document.getElementById("back").onclick = function(){ loadAll().then(render); };
      var f = document.getElementById("fD");
      f.addEventListener("submit", function(e){
        e.preventDefault();
        var upd = { step_id: +f.step.value, destination: f.destination.value.trim(), programme: f.programme.value.trim(), message: f.message.value.trim() };
        sb.from("dossiers").update(upd).eq("id", id).then(function(r){
          if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
          Object.assign(d, upd);
          detail(id, alertBox("ok","Dossier mis à jour. L'étudiant verra la nouvelle étape en se connectant."));
        });
      });
      body.querySelectorAll("[data-open]").forEach(function(b){ b.onclick = function(){ sb.storage.from("documents").createSignedUrl(b.dataset.open, 300).then(function(r){ if (!r.error) window.open(r.data.signedUrl, "_blank", "noopener"); }); }; });
      body.querySelectorAll("[data-ok]").forEach(function(b){ b.onclick = function(){ setDoc(b.dataset.ok, "valide", "", id); }; });
      body.querySelectorAll("[data-redo]").forEach(function(b){ b.onclick = function(){
        var c = prompt("Expliquez à l'étudiant ce qu'il doit corriger :", "Document illisible, merci de le scanner à nouveau.");
        if (c !== null) setDoc(b.dataset.redo, "a_refaire", c, id);
      }; });
      body.querySelectorAll("[data-rm]").forEach(function(b){ b.onclick = function(){
        if (!confirm("Supprimer définitivement ce document du site ? (pensez à le télécharger avant si besoin)")) return;
        sb.from("documents").delete().eq("id", b.dataset.rm).then(function(){ return sb.storage.from("documents").remove([b.dataset.path]); }).then(function(){ loadAll().then(function(){ detail(id, alertBox("ok","Document supprimé.")); }); });
      }; });
      var rq = document.getElementById("reqPay");
      if (rq) rq.onclick = function(){
        if (!confirm("Envoyer à l'étudiant la demande de paiement des frais de procédure, avec les consignes, par e-mail ?")) return;
        sb.rpc("request_payment", { d_id: id }).then(function(r){
          if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
          loadAll().then(function(){ detail(id, alertBox("ok","Demande de paiement envoyée par e-mail. Le dossier passe à l'étape « Frais de procédure ».")); });
        });
      };
      var okp = document.getElementById("okPay");
      if (okp) okp.onclick = function(){
        if (!confirm("Confirmer que les frais de procédure ont bien été reçus ? Le dossier passe à l'étape « Étude du dossier » et l'étudiant est prévenu par e-mail.")) return;
        sb.rpc("confirm_payment", { d_id: id }).then(function(r){
          if (r.error) return body.insertAdjacentHTML("afterbegin", alertBox("err", errFr(r.error)));
          loadAll().then(function(){ detail(id, alertBox("ok","Paiement confirmé. Pensez à passer le dossier à l'étape suivante quand la candidature est envoyée.")); });
        });
      };
      var fn = document.getElementById("fN");
      fn.addEventListener("submit", function(e){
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
  var KIND = { maj:"Mise à jour du dossier", doc_a_refaire:"Document à refaire", soumission:"Confirmation de soumission", paiement_demande:"Demande de paiement", paiement_confirme:"Paiement confirmé", agence_soumission:"Agence : dossier soumis", agence_paiement:"Agence : paiement déclaré" };
  function settingsView(){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-loading"><span class="spin big"></span>Chargement…</div>';
    Promise.all([ sb.from("settings").select("*").single(), sb.from("notifications").select("*").order("created_at",{ascending:false}).limit(40) ]).then(function(r){
      if (r[0].error) throw r[0].error;
      var st = r[0].data, logs = r[1].data || [];
      var nErr = logs.filter(function(n){ return n.status !== "sent"; }).length;
      body.innerHTML = '<div class="a-detail">' +
        '<section class="p-card"><span class="eyebrow">Frais de procédure</span><h2 style="margin:6px 0 14px">Paiement et e-mails</h2><div id="sMsg"></div>' +
        '<form id="fS" class="p-form"><label>Montant des frais de procédure (FCFA)<input type="number" name="frais" min="0" step="500" value="'+(st.frais_montant||0)+'" required></label>' +
        '<label>Consignes de paiement <small>envoyées par e-mail et affichées dans l\'espace de l\'étudiant</small><textarea name="instr" rows="6" placeholder="Ex. :\nOrange Money : 00 00 00 00 (nom du titulaire)\nMoov Money : 00 00 00 00\nOu en espèces à l\'agence (Kalgondé)">'+esc(st.paiement_instructions)+'</textarea></label>' +
        '<label>E-mail de l\'agence <small>reçoit les alertes « dossier soumis » et « paiement déclaré »</small><input type="email" name="email" value="'+esc(st.agence_email)+'" required></label>' +
        '<label>Adresse du site <small>pour les liens dans les e-mails, ex. https://educassure.bf</small><input type="url" name="site" value="'+esc(st.site_url)+'" placeholder="https://…"></label>' +
        '<button class="btn btn-t" type="submit">Enregistrer les réglages</button></form></section>' +
        '<section class="p-card"><div class="p-sec-h"><div><span class="eyebrow">Journal</span><h2>Derniers e-mails</h2></div>' +
        (nErr ? '<button class="btn btn-line sm" id="retry">Renvoyer les e-mails non envoyés ('+nErr+')</button>' : '') + '</div>' +
        (logs.length ? '<ul class="a-notes" style="margin-top:12px">' + logs.map(function(n){
          var b = n.status === "sent" ? ["ok","Envoyé"] : n.status === "error" ? ["redo","Non envoyé"] : ["wait","En cours"];
          return '<li><small>'+fdate(n.created_at,true)+' · '+esc(KIND[n.kind] || n.kind)+' · '+esc(n.to_email)+'</small><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><span>'+esc(n.subject)+'</span><span class="p-badge '+b[0]+'">'+b[1]+'</span></div>' + (n.status === "error" && n.error ? '<em class="p-com">'+svg("info",14)+esc(n.error)+'</em>' : '') + '</li>';
        }).join("") + '</ul>' : '<p class="p-muted" style="margin-top:12px">Aucun e-mail envoyé pour l\'instant.</p>') + '</section></div>';
      var f = document.getElementById("fS");
      f.addEventListener("submit", function(e){
        e.preventDefault();
        sb.from("settings").update({ frais_montant: +f.frais.value, paiement_instructions: f.instr.value.trim(), agence_email: f.email.value.trim(), site_url: f.site.value.trim(), updated_at: new Date().toISOString() }).eq("id", 1).then(function(r){
          document.getElementById("sMsg").innerHTML = r.error ? alertBox("err", errFr(r.error)) : alertBox("ok", "Réglages enregistrés.");
        });
      });
      var rb = document.getElementById("retry");
      if (rb) rb.onclick = function(){ sb.rpc("retry_notifications").then(function(r){ settingsView(); }); };
    }).catch(function(e){ body.innerHTML = alertBox("err", errFr(e)); });
  }

  /* ---------- Équipe ---------- */
  function teamView(){
    var body = document.getElementById("aBody");
    body.innerHTML = '<div class="p-card p-narrow" style="margin:0"><span class="eyebrow">Équipe</span><h2 style="margin:6px 0 8px">Donner l\'accès à l\'espace agence</h2>' +
      '<p class="p-muted" style="margin-bottom:16px">La personne crée d\'abord un compte normal sur « Mon espace », puis vous saisissez son e-mail ici.</p><div id="tMsg"></div>' +
      '<form id="fT" class="p-form"><label>E-mail du membre de l\'équipe<input type="email" name="email" required></label>' +
      '<div class="a-2"><button class="btn btn-t" type="submit" name="add">Donner l\'accès</button><button class="btn btn-line" type="button" id="rmA">Retirer l\'accès</button></div></form></div>';
    var f = document.getElementById("fT");
    function go(make){
      var em = f.email.value.trim(); if (!em) return;
      sb.rpc("set_role_agence", { target_email: em, make_agence: make }).then(function(r){
        var m = document.getElementById("tMsg");
        if (r.error) m.innerHTML = alertBox("err", errFr(r.error));
        else if (r.data !== "OK") m.innerHTML = alertBox("err", "Aucun compte trouvé avec cet e-mail. La personne doit d'abord créer son compte.");
        else m.innerHTML = alertBox("ok", make ? "Accès agence donné à " + esc(em) + "." : "Accès agence retiré à " + esc(em) + ".");
      });
    }
    f.addEventListener("submit", function(e){ e.preventDefault(); go(true); });
    document.getElementById("rmA").onclick = function(){ go(false); };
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
