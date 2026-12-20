/* Test d'orientation Educ'Assure (FR / EN) */
window.addEventListener("DOMContentLoaded", function(){
  var root = document.getElementById("quiz");
  if (!root) return;
  var EN = (document.documentElement.lang || "fr").indexOf("en") === 0;
  var CFG = window.EA_CONFIG || {}, WA = CFG.whatsapp || "22651634444", DEST = CFG.destinations || {};
  var NAMES_EN = { CN:"China", JP:"Japan", MY:"Malaysia", SG:"Singapore", IN:"India", TR:"Türkiye", AE:"Dubai", DE:"Germany", ES:"Spain", CH:"Switzerland", BE:"Belgium", HU:"Hungary", LU:"Luxembourg", FR:"France", CA:"Canada", MA:"Morocco", GH:"Ghana", KR:"South Korea", CY:"Cyprus", IT:"Italy", LT:"Lithuania", MT:"Malta", NL:"Netherlands", SN:"Senegal" };
  var PAGES = { CN:"chine", JP:"japon", MY:"malaisie", SG:"singapour", IN:"inde", TR:"turquie", AE:"dubai", DE:"allemagne", ES:"espagne", CH:"suisse", BE:"belgique", HU:"hongrie", LU:"luxembourg", FR:"france", CA:"canada", MA:"maroc", GH:"ghana", KR:"coree", CY:"chypre", IT:"italie", LT:"lituanie", MT:"malte", NL:"pays-bas", SN:"senegal" }, SUF = EN ? "-en" : "";
  function T(fr, en){ return EN ? en : fr; }
  // Prochaine rentrée (septembre) : calculée automatiquement, pour que le test ne vieillisse pas
  var RENTREE = (function(){ var d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); })();

  var Q = [
    { id:"niveau", q:T("Quel est votre niveau actuel ?","What is your current level?"), o:[
      ["term",T("En classe de Terminale","Final year of high school")],["bac",T("Bac obtenu","High school diploma obtained")],["lic",T("Licence (en cours ou obtenue)","Bachelor's (in progress or completed)")],["master",T("Master ou plus","Master's or higher")] ]},
    { id:"vise", q:T("Quel diplôme ou quelle formation visez-vous ?","What degree or programme are you aiming for?"), o:[
      ["licence",T("Licence (Bachelor)","Bachelor's degree")],["master",T("Master","Master's degree")],["doctorat",T("Doctorat","PhD")],["court",T("Formation courte, langue ou formation professionnelle","Short course, language or vocational training")] ]},
    { id:"domaine", q:T("Dans quel domaine souhaitez-vous étudier ?","Which field do you want to study?"), o:[
      ["ing",T("Ingénierie et technologie","Engineering and technology")],["info",T("Informatique et numérique","Computer science and digital")],["sante",T("Santé et sciences","Health and sciences")],["gestion",T("Commerce, gestion et économie","Business, management and economics")],["social",T("Droit, langues et sciences sociales","Law, languages and social sciences")],["nsp",T("Je ne sais pas encore","I don't know yet")] ]},
    { id:"resultats", q:T("Comment sont vos résultats scolaires ?","How are your academic results?"), o:[
      ["tb",T("Très bons (mention, haut du classement)","Very good (honours, top of the class)")],["b",T("Bons","Good")],["m",T("Moyens","Average")],["nsp",T("Je préfère ne pas répondre","I'd rather not say")] ]},
    { id:"langue", q:T("Dans quelle langue êtes-vous prêt(e) à étudier ?","In which language are you ready to study?"), o:[
      ["fr",T("Uniquement en français","French only")],["fren",T("En français ou en anglais","French or English")],["en",T("En anglais","English")],["new",T("Je suis prêt(e) à apprendre une nouvelle langue","I'm ready to learn a new language")] ]},
    { id:"anglais", q:T("Quel est votre niveau d'anglais ?","What is your level of English?"), o:[
      ["deb",T("Débutant","Beginner")],["int",T("Intermédiaire","Intermediate")],["cou",T("Courant","Fluent")] ]},
    { id:"budget", q:T("Quel budget annuel envisagez-vous (études et vie sur place) ?","What yearly budget do you have in mind (tuition and living costs)?"), hint:T("Une estimation suffit : un conseiller affinera avec vous.","A rough idea is enough: an advisor will refine it with you."), o:[
      ["low",T("Serré : je cherche les options les plus abordables","Tight: I'm looking for the most affordable options")],["mid",T("Moyen","Moderate")],["high",T("Confortable","Comfortable")],["nsp",T("Je ne sais pas encore","I don't know yet")] ]},
    { id:"finance", q:T("Comment pensez-vous financer vos études ?","How do you plan to fund your studies?"), o:[
      ["famille",T("Avec l'aide de ma famille","With my family's help")],["moi",T("Par moi-même","On my own")],["bourse",T("J'espère obtenir une bourse","I hope to get a scholarship")],["mix",T("Un peu de tout","A mix of these")] ]},
    { id:"exp", q:T("Quelle expérience recherchez-vous ?","What kind of experience are you looking for?"), o:[
      ["far",T("Une culture très différente, dépaysante","A very different culture")],["near",T("Un environnement plutôt familier","A rather familiar environment")],["intl",T("Un cadre très international","A very international setting")],["any",T("Peu importe, c'est la formation qui compte","It doesn't matter, the programme comes first")] ]},
    { id:"cont", q:T("Un continent vous attire-t-il ?","Is there a continent you are drawn to?"), o:[
      ["asie",T("Asie et Moyen-Orient","Asia and the Middle East")],["europe",T("Europe","Europe")],["amerique",T("Amérique du Nord","North America")],["afrique",T("Afrique","Africa")],["any",T("Peu importe","No preference")] ]},
    { id:"depart", q:T("Quand souhaitez-vous partir ?","When would you like to leave?"), o:[
      ["vite",T("Le plus tôt possible","As soon as possible")],["2027",T("Pour la rentrée "+RENTREE,"For the "+RENTREE+" intake")],["tard",T("Plus tard","Later")],["nsp",T("Je ne sais pas encore","I don't know yet")] ]}
  ];

  // Profils indicatifs des destinations, utilisés seulement pour orienter les suggestions
  var FR = ["FR","BE","CH","LU","MA","CA","SN"];
  var ENG = ["CN","MY","SG","IN","AE","TR","HU","GH","DE","CA","JP","CY","LT","MT","NL","KR"];
  var NEW = ["JP","CN","DE","ES","TR","KR","IT"];
  var EXP = { far:["JP","CN","MY","SG","IN","AE","TR"], near:["MA","GH","SN","BE","FR"], intl:["SG","AE","CA","DE","CH","MY","LU","NL","MT","CY"] };
  var COST = { low:["TR","IN","MY","MA","GH","CN","HU","SN","LT","CY"], mid:["DE","ES","BE","FR","JP","IT","MT","KR"], high:["CA","CH","SG","AE","LU","NL"] };
  var GRANTS = ["CN"];

  var A = {}, step = 0;
  var body = root.querySelector(".qz-body"), bar = root.querySelector(".qz-bar i"), count = root.querySelector(".qz-count");
  function esc(t){ return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
  function label(id){ var q = Q.filter(function(x){ return x.id===id; })[0]; var o = q.o.filter(function(x){ return x[0]===A[id]; })[0]; return o ? o[1] : ""; }
  function costOf(c){ return COST.low.indexOf(c)>-1 ? "low" : COST.high.indexOf(c)>-1 ? "high" : "mid"; }

  function render(){
    bar.style.width = (step / Q.length * 100) + "%";
    if (step >= Q.length) return results();
    count.textContent = "";
    var q = Q[step];
    body.innerHTML = '<h2 class="qz-q">'+esc(q.q)+'</h2>' + (q.hint ? '<p class="qz-hint">'+esc(q.hint)+'</p>' : '') + '<div class="qz-opts">' +
      q.o.map(function(o){ return '<button class="qz-opt'+(A[q.id]===o[0]?' sel':'')+'" data-v="'+o[0]+'"><span>'+esc(o[1])+'</span><svg width="18" height="18"><use href="#i-arrow"/></svg></button>'; }).join("") +
      '</div>' + (step>0 ? '<button class="qz-back"><svg width="16" height="16" style="transform:rotate(180deg)"><use href="#i-arrow"/></svg>'+T("Question précédente","Previous question")+'</button>' : '');
    body.querySelectorAll(".qz-opt").forEach(function(b){
      b.addEventListener("click", function(){ A[q.id] = b.getAttribute("data-v"); step++; render(); root.scrollIntoView({behavior:"smooth", block:"start"}); });
    });
    var back = body.querySelector(".qz-back");
    if (back) back.addEventListener("click", function(){ step--; render(); });
  }

  function score(){
    var list = [];
    ["asie","europe","amerique","afrique"].forEach(function(k){
      (DEST[k]||[]).forEach(function(d){
        var c = d[0], s = 0, why = [];
        if (A.cont !== "any" && A.cont === k) { s += 4; why.push(T("Le continent qui vous attire","Your preferred continent")); }
        if (A.langue === "fr") { if (FR.indexOf(c)>-1) { s += 3; why.push(T("Études possibles en français","Studies possible in French")); } else s -= 3; }
        if (A.langue === "fren" && (FR.indexOf(c)>-1 || ENG.indexOf(c)>-1)) { s += 2; why.push(FR.indexOf(c)>-1 ? T("Études possibles en français","Studies possible in French") : T("Programmes en anglais","English-taught programmes")); }
        if (A.langue === "en" && ENG.indexOf(c)>-1) { s += 3; why.push(T("Programmes en anglais","English-taught programmes")); }
        if (A.langue === "new") { if (NEW.indexOf(c)>-1) { s += 3; why.push(T("Idéal pour apprendre une nouvelle langue","Great for learning a new language")); } else if (ENG.indexOf(c)>-1) s += 1; }
        if (A.anglais === "deb" && A.langue !== "fr" && FR.indexOf(c)>-1) s += 1;
        if (A.anglais === "cou" && ENG.indexOf(c)>-1) s += 1;
        var cost = costOf(c);
        if (A.budget === "low") { if (cost==="low") { s += 3; why.push(T("Adapté à un budget serré","Suits a tight budget")); } else if (cost==="mid") s += 1; else s -= 2; }
        if (A.budget === "mid") { if (cost==="mid") { s += 2; why.push(T("Adapté à votre budget","Suits your budget")); } else if (cost==="low") s += 1; }
        if (A.budget === "high") { if (cost==="high") { s += 2; why.push(T("Destination haut de gamme","Premium destination")); } else s += 1; }
        if ((A.finance === "bourse" || A.finance === "mix") && GRANTS.indexOf(c)>-1) { s += (A.resultats === "tb" ? 2 : 1); why.push(T("Bourses possibles des universités partenaires (selon le dossier)","Partner university scholarships possible (depending on your profile)")); }
        if (EXP[A.exp] && EXP[A.exp].indexOf(c)>-1) { s += 2; why.push(T("L'expérience que vous recherchez","The experience you are looking for")); }
        if (c === "FR") s -= 0.5;
        list.push({ d:d, s:s, why:why });
      });
    });
    list.sort(function(a,b){ return b.s - a.s; });
    var top = list.filter(function(x){ return x.s > 0; }).slice(0,4);
    if (!top.length) top = list.slice(0,4);
    top.sort(function(a,b){ return (a.d[0]==="FR") - (b.d[0]==="FR"); });   // la France toujours en dernier
    return top;
  }

  function results(){
    count.textContent = T("Vos résultats","Your results");
    var top = score();
    var code = null; try { code = sessionStorage.getItem("lycee"); } catch(e) {}
    function nm(x){ return EN ? (NAMES_EN[x.d[0]] || x.d[1]) : x.d[1]; }
    var names = top.map(nm);
    var lines = Q.map(function(q){ return "- " + q.q.replace(/ \?$|\?$/,"") + " : " + label(q.id); }).join("\n");
    var msg = T("Bonjour Educ'Assure, j'ai fait le test d'orientation sur votre site.\n","Hello Educ'Assure, I took the orientation test on your website.\n") + lines +
      T("\nDestinations suggérées : ","\nSuggested destinations: ") + names.join(", ") + T(".\nJ'aimerais en parler avec un conseiller.",".\nI'd like to discuss it with an advisor.") + (code ? T(" (code partenaire : "," (partner code: ") + code + ")" : "");
    var base = "";
    var scholarshipNote = (A.finance === "bourse") ? '<p class="qz-note">'+T("Bon à savoir : les bourses ne sont jamais garanties. En Chine, nos universités partenaires peuvent accorder des bourses partielles ou totales selon le dossier. Un conseiller vous dira honnêtement ce qui est possible pour votre profil.","Good to know: scholarships are never guaranteed. In China, our partner universities may award partial or full scholarships depending on your profile. An advisor will tell you honestly what is possible for your profile.")+'</p>' : '';
    body.innerHTML =
      '<div class="qz-res"><span class="eyebrow">'+T("Nos pistes pour vous","Our suggestions for you")+'</span>' +
      '<h2 class="qz-q">'+T("Ces destinations pourraient vous correspondre","These destinations could suit you")+'</h2>' +
      '<div class="qz-cards">' + top.map(function(x,i){
        var page = PAGES[x.d[0]];
        var why = x.why.slice(0,3).map(function(w){ return '<span>'+esc(w)+'</span>'; }).join("");
        return '<div class="qz-card'+(i===0?' first':'')+'"><span class="code">'+x.d[0]+'</span><div class="qz-cbody"><strong>'+esc(nm(x))+'</strong>' + (why ? '<div class="qz-why">'+why+'</div>' : '') +
          (page ? '<a class="qz-more" href="'+page+SUF+'.html">'+T("Découvrir la destination →","Discover this destination →")+'</a>' : '') + '</div>' + (i===0?'<em>'+T("Meilleure piste","Best match")+'</em>':'') + '</div>';
      }).join("") + '</div>' + scholarshipNote +
      '<details class="qz-profile"><summary>'+T("Voir mon profil","See my profile")+'</summary><ul>' + Q.map(function(q){ return '<li><small>'+esc(q.q)+'</small>'+esc(label(q.id))+'</li>'; }).join("") + '</ul></details>' +
      '<p class="qz-note">'+T("Ces suggestions sont indicatives. Un conseiller étudie votre profil complet et vous propose les options les plus adaptées.","These suggestions are indicative. An advisor will review your full profile and suggest the best options.")+'</p>' +
      '<div class="qz-actions"><a class="btn btn-o" href="mon-espace'+SUF+'.html#inscription">'+T("Ouvrir mon dossier","Start my application")+'</a>' +
      '<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/'+WA+'?text='+encodeURIComponent(msg)+'"><svg width="20" height="20"><use href="#i-wa"/></svg>'+T("Recevoir mes conseils sur WhatsApp","Get advice on WhatsApp")+'</a></div>' +
      '<button class="qz-back qz-restart"><svg width="16" height="16"><use href="#i-arrow"/></svg>'+T("Refaire le test","Take the test again")+'</button></div>';
    body.querySelector(".qz-restart").addEventListener("click", function(){ A = {}; step = 0; render(); });
  }

  render();
});
