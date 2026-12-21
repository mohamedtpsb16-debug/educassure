/* Vérification publique d'un reçu Educ'Assure (numéro + code imprimés sur le reçu) */
window.addEventListener("DOMContentLoaded", function(){
  var CFG = window.EA_CONFIG || {}, f = document.getElementById("fVr"), out = document.getElementById("vrOut");
  if (!f) return;
  var sb = window.EA_SB || supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function fcfa(n){ return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  function verifier(){
    var n = f.n.value.trim().toUpperCase(), c = f.c.value.trim().toUpperCase(), b = f.querySelector("[type=submit]");
    if (!n || c.length < 6) return;
    b.disabled = true; out.innerHTML = '<p class="p-muted" style="margin-top:16px">Vérification…</p>';
    sb.rpc("verifier_recu", { num: n, code: c }).then(function(r){
      b.disabled = false;
      if (r.error) { out.innerHTML = '<div class="vr-res ko"><h3>Vérification impossible pour le moment</h3><p>Vérifiez votre connexion internet puis réessayez.</p></div>'; return; }
      var d = r.data || {};
      if (!d.ok) { out.innerHTML = '<div class="vr-res ko"><h3>✕ Reçu introuvable</h3><p>Aucun reçu Educ\'Assure ne correspond à ce numéro et à ce code. Vérifiez la saisie. En cas de doute, contactez l\'agence sur WhatsApp au +226 51 63 44 44.</p></div>'; return; }
      out.innerHTML = '<div class="vr-res ok"><h3>✓ Reçu authentique</h3><dl>' +
        '<dt>Reçu</dt><dd>n° ' + esc(d.numero) + '</dd><dt>Date</dt><dd>' + esc(d.date) + '</dd><dt>Montant</dt><dd>' + fcfa(d.montant) + '</dd>' +
        '<dt>Objet</dt><dd>' + esc(d.libelle) + '</dd><dt>Dossier</dt><dd>' + esc(d.dossier) + '</dd><dt>Client</dt><dd>' + esc(d.nom) + '</dd></dl>' +
        '<p class="p-muted" style="margin:12px 0 0;font-size:.85rem">Ces informations proviennent directement du registre des paiements d\'Educ\'Assure.</p></div>';
    }, function(){ b.disabled = false; out.innerHTML = '<div class="vr-res ko"><h3>Vérification impossible pour le moment</h3><p>Réessayez dans un instant.</p></div>'; });
  }
  f.addEventListener("submit", function(e){ e.preventDefault(); verifier(); });
  var q = new URLSearchParams(location.search);
  if (q.get("n")) f.n.value = q.get("n");
  if (q.get("c")) f.c.value = q.get("c");
  if (q.get("n") && q.get("c")) verifier();
});
