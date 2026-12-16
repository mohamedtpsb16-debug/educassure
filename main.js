(function(){
  var CFG = window.EA_CONFIG || {};
  var EN = (document.documentElement.lang || "fr").indexOf("en") === 0, SUF = EN ? "-en" : "";
  function tr(t){ return (EN && window.EA_T) ? window.EA_T(t) : t; }
  var NAMES_EN = { CN:"China", JP:"Japan", MY:"Malaysia", SG:"Singapore", IN:"India", TR:"Türkiye", AE:"Dubai", DE:"Germany", ES:"Spain", CH:"Switzerland", BE:"Belgium", HU:"Hungary", LU:"Luxembourg", FR:"France", CA:"Canada", MA:"Morocco", GH:"Ghana", KR:"South Korea", CY:"Cyprus", IT:"Italy", LT:"Lithuania", MT:"Malta", NL:"Netherlands", SN:"Senegal" };
  function cname(d){ return EN ? (NAMES_EN[d[0]] || d[1]) : d[1]; }
  var WA = CFG.whatsapp || "22651634444";
  var SES = CFG.session || {};
  var LANGS = CFG.langues || [];
  var SOON = CFG.autresLanguesBientot !== false;
  function esc(t){ return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
  function svg(n,sz){ return '<svg width="'+sz+'" height="'+sz+'"><use href="#i-'+n+'"/></svg>'; }

  // ---- Formations (modifiables depuis l'espace agence, table « contenus ») ----
  var FR_EN = {lundi:"Monday",mardi:"Tuesday",mercredi:"Wednesday",jeudi:"Thursday",vendredi:"Friday",samedi:"Saturday",dimanche:"Sunday",janvier:"January","février":"February",mars:"March",avril:"April",mai:"May",juin:"June",juillet:"July","août":"August",septembre:"September",octobre:"October",novembre:"November","décembre":"December","jusqu'au":"until","1er":"1"};
  var FORM_EN = {};
  function tx(t){ if (!EN || !t) return t; var d = tr(t); return d !== t ? d : (FORM_EN[String(t).trim()] || t); }
  function trd(t){ t = tx(t || ""); if (!EN) return t; return t.split(" ").map(function(w){ return FR_EN[w.toLowerCase()] || w; }).join(" "); }
  var MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  var freeEnd = null, freeTxt = "";
  function calcFree(){
    freeEnd = null;
    if (SES.inscriptionGratuiteJusquau) {
      var pd = SES.inscriptionGratuiteJusquau.split("-");
      freeEnd = new Date(+pd[0], +pd[1]-1, +pd[2]+1, 0, 0, 0);
      if (!SES.inscriptionGratuiteTexte) SES.inscriptionGratuiteTexte = "jusqu'au " + (+pd[2] === 1 ? "1er" : +pd[2]) + " " + MOIS[+pd[1]-1];
      if (isNaN(freeEnd) || freeEnd <= new Date()) freeEnd = null;
    }
    freeTxt = freeEnd ? "Frais d'inscription offerts " + (SES.inscriptionGratuiteTexte || "") : "";
  }
  var TECH = null, TECH_INFO = "";
  function setForm(v){
    if (!v) return;
    if (v.session) SES = Object.assign({}, v.session);
    if (v.langues) LANGS = v.langues.filter(function(l){ return l.active !== false; });
    if ("autresLanguesBientot" in v) SOON = v.autresLanguesBientot !== false;
    if (v.techniques) TECH = v.techniques.filter(function(t){ return t.active !== false; });
    if (v.techniquesInfo) TECH_INFO = v.techniquesInfo;
    FORM_EN = v.en || {};
  }
  var FORM_CACHE = null;
  try { FORM_CACHE = localStorage.getItem("ea_form"); if (FORM_CACHE) setForm(JSON.parse(FORM_CACHE)); } catch(e) {}
  calcFree();
  var IO = null;

  // ---- Bandeau d'annonce ----
  var AN = CFG.annonce;
  var hidden = false; try { hidden = sessionStorage.getItem("annonceFermee") === "1"; } catch(e) {}
  var anExpire = false;
  if (AN && AN.jusquau) { var ad = String(AN.jusquau).split("-"); anExpire = new Date(+ad[0], +ad[1]-1, +ad[2]+1) <= new Date(); }
  if (AN && AN.actif && AN.texte && !hidden && !anExpire) {
    var bar = document.createElement("div");
    bar.className = "annonce";
    var anLien = AN.lien && EN ? AN.lien.replace(/^([\w-]+)\.html/, "$1-en.html") : AN.lien;
    bar.innerHTML = '<div class="wrap"><span class="an-dot"></span><p>'+esc(tr(AN.texte))+(AN.lien ? ' <a href="'+esc(anLien)+'">'+esc(tr(AN.lienTexte || "En savoir plus"))+' →</a>' : '')+'</p><button aria-label="Fermer l\'annonce">'+svg("x",16)+'</button></div>';
    document.body.insertBefore(bar, document.querySelector("header"));
    bar.querySelector("button").addEventListener("click", function(){ bar.remove(); try { sessionStorage.setItem("annonceFermee","1"); } catch(e) {} });
  }

  // ---- Annonces publiées depuis l'espace agence (bandeau, accueil, page Actualités) ----
  var CAT = { nouveaute:["Nouveauté","News"], candidatures:["Candidatures ouvertes","Applications open"], rentree:["Rentrée","Intake"], bourse:["Bourse","Scholarship"], recrutement:["Recrutement","Recruitment"], evenement:["Événement","Event"], formation:["Formation","Course"] };
  function annLink(l){ if (!l) return ""; if (/^https?:\/\//i.test(l)) return l; return EN ? l.replace(/^([\w-]+)\.html/, "$1-en.html") : l; }
  function annDate(d){ try { return new Date(d).toLocaleDateString(EN ? "en-GB" : "fr-FR", { day:"numeric", month:"long", year:"numeric" }); } catch(e){ return ""; } }
  function annCard(a, short){
    var t = (EN && a.titre_en) || a.titre, x = (EN && a.texte_en) || a.texte, c = CAT[a.categorie] || CAT.nouveaute, l = annLink(a.lien);
    return '<article class="news-card'+(short?' short':'')+'"><div class="news-top"><span class="news-cat c-'+esc(a.categorie)+'">'+esc(c[EN?1:0])+'</span>' +
      (a.fin ? '<span class="news-fin">'+(EN ? "Until " : "Jusqu'au ")+esc(annDate(a.fin))+'</span>' : '') + '</div>' +
      '<h3>'+esc(t)+'</h3>'+(x ? '<p>'+esc(x)+'</p>' : '') +
      '<div class="news-foot"><small>'+esc(annDate(a.created_at))+'</small>' +
      (l ? '<a href="'+esc(l)+'"'+(/^https?:/i.test(l) ? ' target="_blank" rel="noopener"' : '')+'>'+esc(EN ? "Learn more" : (a.lien_label || "En savoir plus"))+' →</a>' : '') + '</div></article>';
  }
  function loadAnn(){
    try { var c = JSON.parse(sessionStorage.getItem("ea_ann") || "null"); if (c && Date.now() - c.t < 300000) return Promise.resolve(c.d); } catch(e) {}
    if (!CFG.supabaseUrl || !window.fetch) return Promise.resolve([]);
    return fetch(CFG.supabaseUrl + "/rest/v1/annonces?select=id,titre,texte,titre_en,texte_en,categorie,lien,lien_label,fin,en_avant,created_at&order=en_avant.desc,created_at.desc&limit=30",
      { headers: { apikey: CFG.supabaseKey, Authorization: "Bearer " + CFG.supabaseKey } })
      .then(function(r){ return r.ok ? r.json() : []; })
      .then(function(d){ try { sessionStorage.setItem("ea_ann", JSON.stringify({ t: Date.now(), d: d })); } catch(e) {} return d; })
      .catch(function(){ return []; });
  }
  var newsHome = document.getElementById("newsHome"), newsAll = document.getElementById("newsAll");
  setTimeout(function(){ loadAnn().then(function(list){
    list = list || [];
    // Bandeau : l'annonce mise en avant remplace celui de config.js
    var top = list.filter(function(a){ return a.en_avant; })[0], closed = "";
    try { closed = sessionStorage.getItem("annonceFermeeId") || ""; } catch(e) {}
    if (top && closed !== top.id && !document.body.querySelector("#portal, #admin")) {
      var old = document.querySelector(".annonce"); if (old) old.remove();
      var b = document.createElement("div"); b.className = "annonce";
      var tl = annLink(top.lien);
      b.innerHTML = '<div class="wrap"><span class="an-dot"></span><p>'+esc((EN && top.titre_en) || top.titre)+(tl ? ' <a href="'+esc(tl)+'"'+(/^https?:/i.test(tl)?' target="_blank" rel="noopener"':'')+'>'+esc(EN ? "Learn more" : (top.lien_label || "En savoir plus"))+' →</a>' : ' <a href="actualites'+SUF+'.html">'+(EN ? "Read" : "Lire")+' →</a>')+'</p><button aria-label="'+(EN?"Close":"Fermer l'annonce")+'">'+svg("x",16)+'</button></div>';
      document.body.insertBefore(b, document.querySelector("header"));
      b.querySelector("button").addEventListener("click", function(){ b.remove(); try { sessionStorage.setItem("annonceFermeeId", top.id); } catch(e) {} });
    }
    if (newsHome && list.length) { newsHome.querySelector(".news-grid").innerHTML = list.slice(0, 3).map(function(a){ return annCard(a, true); }).join(""); newsHome.hidden = false; }
    if (newsAll) {
      var cats = []; list.forEach(function(a){ if (cats.indexOf(a.categorie) < 0) cats.push(a.categorie); });
      var cur = "";
      function draw(){
        var l = list.filter(function(a){ return !cur || a.categorie === cur; });
        newsAll.innerHTML = (cats.length > 1 ? '<div class="news-filters">' + [""].concat(cats).map(function(c){ return '<button data-c="'+c+'" class="'+(c===cur?'on':'')+'">'+(c ? esc((CAT[c]||CAT.nouveaute)[EN?1:0]) : (EN ? "All" : "Toutes"))+'</button>'; }).join("") + '</div>' : '') +
          (l.length ? '<div class="news-grid">' + l.map(function(a){ return annCard(a, false); }).join("") + '</div>' : '<p class="news-empty">'+(EN ? "No announcements at the moment. Follow us on Facebook and TikTok so you don't miss anything." : "Aucune annonce pour le moment. Suivez-nous sur Facebook et TikTok pour ne rien manquer.")+'</p>');
        newsAll.querySelectorAll("[data-c]").forEach(function(btn){ btn.onclick = function(){ cur = btn.dataset.c; draw(); }; });
      }
      draw();
    }
  }); }, newsHome || newsAll ? 0 : 400);

  // ---- Contenus pilotés par config.js ----
  function fill(name, fn){ document.querySelectorAll('[data-cfg="'+name+'"]').forEach(fn); }
  var RS = CFG.reseaux || {};
  fill("reseaux", function(el){
    var h = "";
    if (RS.facebook) h += '<a class="soc fb" href="'+esc(RS.facebook)+'" target="_blank" rel="noopener" aria-label="Facebook">'+svg("fb",20)+'<span>Facebook</span></a>';
    if (RS.tiktok) h += '<a class="soc tt" href="'+esc(RS.tiktok)+'" target="_blank" rel="noopener" aria-label="TikTok">'+svg("tt",18)+'<span>TikTok</span></a>';
    el.innerHTML = h; if (!h) el.style.display = "none";
  });
  function renderForm(){
  fill("session-nom", function(el){ el.textContent = trd(SES.nom || ""); });
  fill("rythme", function(el){ el.textContent = EN ? tx(SES.rythme || "") + (SES.duree ? ", " + tx(SES.duree).toLowerCase() : "") : (SES.rythme || "") + (SES.duree ? ", " + SES.duree.toLowerCase().replace("session de ","pendant ") : ""); });
    var soonTag = SOON ? '<span class="soon">+ d\'autres langues bientôt</span>' : '';
  fill("langues-tags", function(el){ el.innerHTML = LANGS.map(function(l){ return "<span>"+esc(tx(l.nom))+"</span>"; }).join("") + soonTag; });
  fill("langues-pills", function(el){ el.innerHTML = LANGS.map(function(l){ return "<span>"+esc(tx(l.nom))+(EN ? " · from " : " · dès le ")+esc(trd(l.debut))+"</span>"; }).join("") + soonTag; });
  fill("langues-chips", function(el){ if (el.dataset.o == null) el.dataset.o = el.innerHTML; el.innerHTML = TECH ? TECH.map(function(t){ return "<span>"+esc(tx(t.titre))+"</span>"; }).join("") : el.dataset.o; el.insertAdjacentHTML("afterbegin", LANGS.map(function(l){ return "<span>"+esc(tx(l.nom))+"</span>"; }).join("") + (SOON ? "<span>+ nouvelles langues au fil des sessions</span>" : "")); });
  fill("langues-ticks", function(el){
    el.innerHTML = LANGS.map(function(l){ return '<li>'+svg("check",18)+'<div><b>'+esc(tx(l.nom))+'</b><span>'+(EN ? "Next session starts: " : "Début de la prochaine session : ")+esc(trd(l.debut))+'.</span></div></li>'; }).join("")
      + (SOON ? '<li>'+svg("check",18)+'<div><b>D\'autres langues bientôt</b><span>Dites-nous laquelle vous intéresse.</span></div></li>' : '');
  });
  fill("langues-faq", function(el){
    if (EN) {
      var le = LANGS.map(function(l){ return tx(l.nom) + " (starting " + trd(l.debut) + ")"; });
      el.textContent = "The " + trd(SES.nom || "") + " session offers " + (le.length > 1 ? le.slice(0,-1).join(", ") + " and " + le[le.length-1] : (le[0] || "")) + ", with " + tx(SES.rythme || "") + ". " + (freeTxt ? tx(freeTxt) + ". " : "") + (SOON ? "More languages are added session after session: tell us which one interests you." : "");
      return;
    }
    var list = LANGS.map(function(l){ return l.nom.toLowerCase() + " (début le " + l.debut + ")"; });
    var t = list.length > 1 ? list.slice(0,-1).join(", ") + " et " + list[list.length-1] : (list[0] || "");
    el.textContent = "La session de " + (SES.nom || "") + " propose : " + t + ", à raison de " + (SES.rythme || "") + ". " + (freeTxt ? freeTxt.charAt(0).toUpperCase()+freeTxt.slice(1)+". " : "") + (SOON ? "D'autres langues s'ajoutent au fil des sessions : dites-nous laquelle vous intéresse." : "");
  });
  fill("langues-cards", function(el){
    var h = LANGS.map(function(l){
      return '<article class="lang rv"><div class="lang-top"><h3>'+esc(tx(l.nom))+'</h3><span class="native">'+esc(l.code||"")+'</span></div>'
        + '<span class="date">'+svg("cal",16)+(EN ? "Starts: " : "Début : ")+esc(trd(l.debut))+'</span><ul class="facts">'
        + '<li>'+svg("check",18)+esc(tx(SES.rythme||""))+'</li><li>'+svg("clock",18)+esc(tx(SES.duree||""))+'</li>'
        + (freeTxt ? '<li>'+svg("gift",18)+esc(tx(freeTxt))+'</li>' : '')
        + '</ul><a class="btn btn-o" data-tally="https://tally.so/r/RWMd2K" href="https://tally.so/r/RWMd2K">'+(EN ? "Register for " + esc(tx(l.nom)) : "Je m\'inscris en "+esc(l.nom.toLowerCase()))+'</a></article>';
    }).join("");
    if (SOON) h += '<article class="lang soon rv"><div class="lang-top"><h3>Bientôt, d\'autres langues</h3><svg width="28" height="28" style="color:var(--orange)"><use href="#i-plus"/></svg></div><p>Notre offre de langues s\'agrandit à chaque session. Dites-nous quelle langue vous aimeriez apprendre : vous serez prévenu dès son ouverture.</p><a class="btn btn-glass" data-wa="Bonjour Educ\'Assure, j\'aimerais apprendre une autre langue : " href="#">'+svg("wa",18)+'Proposer une langue</a></article>';
    el.innerHTML = h;
  });
    // Formations techniques (la liste écrite dans la page reste si rien n'est publié)
    var tg = document.getElementById("techGrid");
    if (tg && TECH) {
      if (!tg._ico) tg._ico = Array.prototype.map.call(tg.querySelectorAll(".ico"), function(i){ return i.outerHTML; });
      tg.innerHTML = TECH.map(function(t, i){ var ic = tg._ico.length ? tg._ico[i % tg._ico.length] : ""; return '<div class="tcard rv">' + ic + '<h3>' + esc(tx(t.titre)) + '</h3><p>' + esc(tx(t.texte || "")) + '</p></div>'; }).join("");
    }
    var ti = document.getElementById("techInfo"); if (ti && TECH_INFO) ti.textContent = tx(TECH_INFO);
    document.querySelectorAll(".cd-free").forEach(function(l){ l.textContent = trd(SES.inscriptionGratuiteTexte || ""); });
    document.querySelectorAll(".countdown").forEach(function(cd){ if (freeEnd) cd.style.display = ""; });
    if (IO) document.querySelectorAll(".rv:not(.in)").forEach(function(el){ IO.observe(el); });
    if (typeof bindLinks === "function") bindLinks();
  }
  renderForm();

  function $(s){ return document.querySelector(s); }
  function $$(s){ return document.querySelectorAll(s); }

  // ---- Destinations par continent (France toujours en dernier) ----
  var DEST = CFG.destinations || {};
  Object.keys(DEST).forEach(function(k){
    fill("count-"+k, function(el){ el.textContent = DEST[k].length; });
    fill("list-"+k, function(el){ el.textContent = DEST[k].map(cname).join(", "); });
  });
  Object.keys(DEST).forEach(function(k){
    var el = document.getElementById(k);
    if (!el) return;
    DEST[k].forEach(function(d){
      var a = document.createElement("a");
      var PG = { CN:"chine", JP:"japon", MY:"malaisie", SG:"singapour", IN:"inde", TR:"turquie", AE:"dubai", DE:"allemagne", ES:"espagne", CH:"suisse", BE:"belgique", HU:"hongrie", LU:"luxembourg", FR:"france", CA:"canada", MA:"maroc", GH:"ghana", KR:"coree", CY:"chypre", IT:"italie", LT:"lituanie", MT:"malte", NL:"pays-bas", SN:"senegal" };
      a.className = "ctry" + (PG[d[0]] ? " has-page" : "");
      if (PG[d[0]]) a.href = PG[d[0]] + SUF + ".html";
      else { a.href = "#"; a.setAttribute("data-wa", EN ? "Hello Educ'Assure, I am interested in studying in " + cname(d) + "." : "Bonjour Educ'Assure, je suis intéressé(e) par des études " + d[2] + "."); }
      a.innerHTML = '<span class="code">'+d[0]+'</span><strong>'+cname(d)+'</strong><small>'+(EN ? "Study in " + cname(d) : "Étudier "+d[2])+' <svg width="14" height="14"><use href="#i-arrow"/></svg></small>';
      el.appendChild(a);
    });
  });
  function openTab(name){
    var t = document.querySelector('.tab[data-tab="'+name+'"]');
    if (!t) return;
    $$(".tab").forEach(function(x){ x.setAttribute("aria-selected","false"); });
    $$(".panel").forEach(function(p){ p.classList.remove("on"); });
    t.setAttribute("aria-selected","true");
    document.getElementById(name).classList.add("on");
  }
  $$(".tab").forEach(function(t){ t.addEventListener("click", function(){ openTab(t.getAttribute("data-tab")); }); });
  var h = (location.hash || "").replace("#","");
  if (DEST[h]) { openTab(h); var d = document.getElementById("destinations"); if (d) setTimeout(function(){ d.scrollIntoView(); }, 50); }

  // ---- Bandeau défilant ----
  var track = $("#track");
  if (track) {
    var names = [], html = "";
    ["asie","europe","amerique","afrique"].forEach(function(k){ (DEST[k]||[]).forEach(function(d){ if (d[0] !== "FR") names.push(cname(d)); }); });
    if ((DEST.europe||[]).some(function(d){ return d[0]==="FR"; })) names.push("France");
    for (var r=0;r<2;r++) names.forEach(function(n){ html += "<span>"+n+"</span>"; });
    track.innerHTML = html;
  }

  // ---- Titre + carte d'embarquement animés ----
  var rot = $("#rot");
  if (rot) {
    var ROT = EN ? [["in Japan","TYO","Tokyo, Japan"],["in Germany","BER","Berlin, Germany"],["in China","PEK","Beijing, China"],["in Malaysia","KUL","Kuala Lumpur, Malaysia"],["in Canada","YUL","Montreal, Canada"],["in Spain","MAD","Madrid, Spain"],["in Singapore","SIN","Singapore"],["in Türkiye","IST","Istanbul, Türkiye"]] : [["au Japon","TYO","Tokyo, Japon"],["en Allemagne","BER","Berlin, Allemagne"],["en Chine","PEK","Pékin, Chine"],["en Malaisie","KUL","Kuala Lumpur, Malaisie"],["au Canada","YUL","Montréal, Canada"],["en Espagne","MAD","Madrid, Espagne"],["à Singapour","SIN","Singapour"],["en Turquie","IST","Istanbul, Turquie"]];
    var i = 0, pc = $("#passCode"), pcity = $("#passCity");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) setInterval(function(){
      i = (i+1) % ROT.length;
      rot.classList.add("out"); if (pc) pc.style.opacity = 0;
      setTimeout(function(){
        rot.textContent = ROT[i][0];
        if (pc){ pc.textContent = ROT[i][1]; pcity.textContent = ROT[i][2]; pc.style.opacity = 1; }
        rot.classList.remove("out");
      }, 350);
    }, 2800);
  }

  // ---- Code partenaire ?lycee=CODE (conservé d'une page à l'autre) ----
  var code = null;
  try {
    code = new URLSearchParams(location.search).get("lycee");
    if (code) sessionStorage.setItem("lycee", code); else code = sessionStorage.getItem("lycee");
  } catch(e) {}
  function bindLinks(){
  $$("[data-tally]").forEach(function(a){
    var url = a.getAttribute("data-tally");
    if (code) url += (url.indexOf("?")>-1?"&":"?") + "lycee=" + encodeURIComponent(code);
    a.href = url; a.target = "_blank"; a.rel = "noopener";
  });
  $$("[data-wa]").forEach(function(a){
    var msg = a.getAttribute("data-wa");
    if (code) msg += " (code partenaire : " + code + ")";
    a.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
    a.target = "_blank"; a.rel = "noopener";
  });
  }
  bindLinks();

  // ---- Menu mobile ----
  var btn = $("#menuBtn"), drawer = $("#drawer");
  function setMenu(open){
    drawer.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
    btn.innerHTML = '<svg width="20" height="20"><use href="#i-'+(open?'x':'menu')+'"/></svg><span>'+(open?(EN?'Close':'Fermer'):'Menu')+'</span>';
  }
  if (btn) {
    btn.addEventListener("click", function(){ setMenu(!drawer.classList.contains("open")); });
    drawer.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ setMenu(false); }); });
  }

  // ---- En-tête + bouton flottant ----
  var header = $("header"), fab = $("#fab");
  function onScroll(){ var y = window.scrollY; header.classList.toggle("scrolled", y > 10); if (fab) fab.classList.toggle("show", y > 400); }
  window.addEventListener("scroll", onScroll, {passive:true}); onScroll();

  // ---- Compte à rebours (inscription gratuite jusqu'au 31 décembre 2026) ----
  var cds = $$(".countdown");
  if (cds.length) {
    var tick = function(){
      var ms = freeEnd ? freeEnd - new Date() : 0;
      cds.forEach(function(cd){
        if (ms <= 0){ cd.style.display = "none"; return; }
        var d = Math.floor(ms/864e5), hh = Math.floor(ms%864e5/36e5), m = Math.floor(ms%36e5/6e4);
        cd.querySelector(".cdD").textContent = d;
        cd.querySelector(".cdH").textContent = ("0"+hh).slice(-2);
        cd.querySelector(".cdM").textContent = ("0"+m).slice(-2);
      });
    };
    tick(); setInterval(tick, 30000);
  }
  var y = $("#year"); if (y) y.textContent = new Date().getFullYear();

  // ---- Apparitions ----
  var els = $$(".rv");
  if ("IntersectionObserver" in window){
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }); }, {threshold:.08, rootMargin:"0px 0px -30px 0px"});
    els.forEach(function(el){ io.observe(el); }); IO = io;
  } else els.forEach(function(el){ el.classList.add("in"); });

  // ---- Formations publiées depuis l'espace agence ----
  if (CFG.supabaseUrl && document.querySelector('[data-cfg^="langues"],[data-cfg="session-nom"],[data-cfg="rythme"],.countdown,#techGrid')) {
    fetch(CFG.supabaseUrl + "/rest/v1/contenus?cle=eq.formations&select=valeur", { headers: { apikey: CFG.supabaseKey, Authorization: "Bearer " + CFG.supabaseKey } })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){
        if (!d || !d[0] || !d[0].valeur) return;
        var js = JSON.stringify(d[0].valeur);
        try { localStorage.setItem("ea_form", js); } catch(e) {}
        if (js !== FORM_CACHE) { setForm(d[0].valeur); calcFree(); renderForm(); }
      }).catch(function(){});
  }

  // ---- Mot de passe : bouton « œil » pour afficher / masquer ----
  (function(){
    var EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
    var L = EN ? ["Show password","Hide password"] : ["Afficher le mot de passe","Masquer le mot de passe"];
    function wrap(inp){
      if (inp.dataset.eye) return; inp.dataset.eye = "1";
      var box = document.createElement("span"); box.className = "pw-wrap";
      inp.parentNode.insertBefore(box, inp); box.appendChild(inp);
      var b = document.createElement("button"); b.type = "button"; b.className = "pw-eye"; b.innerHTML = EYE; b.setAttribute("aria-label", L[0]); b.title = L[0];
      b.addEventListener("click", function(){
        var show = inp.type === "password"; inp.type = show ? "text" : "password";
        b.innerHTML = show ? EYE_OFF : EYE; b.setAttribute("aria-label", L[show?1:0]); b.title = L[show?1:0];
        inp.focus();
      });
      box.appendChild(b);
    }
    function scan(){ document.querySelectorAll('input[type=password]:not([data-eye])').forEach(wrap); }
    scan();
    if ("MutationObserver" in window) new MutationObserver(scan).observe(document.body, {childList:true, subtree:true});
  })();

  // ---- Mesure d'audience (chargée après l'affichage, sans ralentir le site) ----
  (function(){
    var tok = (window.EA_CONFIG || {}).analyticsCloudflare;
    if (!tok || location.protocol === "file:") return;
    window.addEventListener("load", function(){
      var s = document.createElement("script"); s.defer = true;
      s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", JSON.stringify({ token: tok }));
      document.body.appendChild(s);
    });
  })();
})();
