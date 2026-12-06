/* Console PAV — Protection des données (RGPD), onglet Accès.
   Étape 1 : rechercher une personne dans le classeur d'une commune (Collecte, Agenda, Salles), puis exporter ou imprimer
   ce qui a été trouvé (droit d'accès). Lecture seule.
   Serveur : workflow « PAV — agenda mairie », webhook pav-agenda-admin, action agenda-rgpd. */
(function () {
  "use strict";
  if (!window.PAV) return;
  var $ = PAV.$, api = PAV.apiAgenda || PAV.api, sel = $("commune-rgpd"), champ = $("rgpd-q"), bouton = $("rgpd-go"), zone = $("liste-rgpd");
  if (!sel || !champ || !zone) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var DERNIER = null;

  var st = document.createElement("style");
  st.textContent = ".rg-g{margin-top:14px}.rg-g h3{font-size:15px;margin:0 0 6px}"
    + ".rg-i{border:1px solid var(--trait);border-radius:10px;background:#fff;margin:6px 0;padding:0}"
    + ".rg-i summary{cursor:pointer;list-style:none;padding:9px 12px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.rg-i summary::-webkit-details-marker{display:none}"
    + ".rg-i summary b{font-size:14px}.rg-i summary i{font-style:normal;font-size:12px;padding:1px 8px;border-radius:999px;background:#EEF1EF}.rg-i summary span{font-size:13px;opacity:.75;flex-basis:100%}"
    + ".rg-d{margin:0;padding:0 12px 10px;font-size:13px}.rg-d table{border-collapse:collapse;width:100%}.rg-d td{border-top:1px solid #F0ECE3;padding:4px 6px;vertical-align:top;overflow-wrap:anywhere}.rg-d td:first-child{color:#666;width:34%}"
    + ".rg-a{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.rg-a button{width:auto!important;margin:0!important}";
  document.head.appendChild(st);

  /* Une valeur lisible : objets et listes aplatis (dossier de réservation, pièces jointes). */
  function lisible(v) {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v !== "object") return String(v);
    if (Array.isArray(v)) return v.map(function (x) { return typeof x === "object" && x ? (x.nom || x.titre || JSON.stringify(x)) : String(x); }).join(", ");
    return Object.keys(v).map(function (k) { var x = lisible(v[k]); return x ? k + " : " + x : ""; }).filter(Boolean).join(" ; ");
  }
  function tableau(o) {
    return "<table>" + Object.keys(o).filter(function (k) { return lisible(o[k]) !== ""; }).map(function (k) {
      return "<tr><td>" + esc(k) + "</td><td>" + esc(lisible(o[k])) + "</td></tr>"; }).join("") + "</table>";
  }

  function dessiner(j) {
    DERNIER = j;
    if (!j.resultats.length) { zone.innerHTML = '<p class="petit">Rien trouvé pour « ' + esc(j.q) + ' » dans les données de ' + esc(j.nom) + ".</p>"; return; }
    var groupes = {};
    j.resultats.forEach(function (r) { (groupes[r.appli] = groupes[r.appli] || []).push(r); });
    zone.innerHTML = Object.keys(groupes).map(function (g) {
      return '<div class="rg-g"><h3>' + esc(g) + " (" + groupes[g].length + ")</h3>" + groupes[g].map(function (r) {
        return '<details class="rg-i"><summary><i>' + esc(r.type) + "</i><b>" + esc(r.titre || "—") + "</b><span>" + esc(r.detail || "") + '</span></summary><div class="rg-d">' + tableau(r.donnees || {}) + "</div></details>";
      }).join("") + "</div>";
    }).join("")
      + '<div class="rg-a"><button type="button" class="second" id="rg-json">⬇️ Exporter (fichier)</button><button type="button" class="second" id="rg-print">🖨️ Imprimer le relevé</button></div>';
    $("rg-json").onclick = exporter;
    $("rg-print").onclick = imprimer;
  }

  function nomFichier(ext) { return "RGPD " + DERNIER.nom + " " + DERNIER.q.replace(/[^\p{L}\p{N} ._@-]/gu, "").slice(0, 40) + " " + DERNIER.quand.slice(0, 10) + "." + ext; }
  function exporter() {
    var j = DERNIER, data = { commune: j.nom, recherche: j.q, date: j.quand, elements: j.resultats.map(function (r) { return { appli: r.appli, type: r.type, titre: r.titre, detail: r.detail, donnees: r.donnees }; }) };
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = nomFichier("json"); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function imprimer() {
    var j = DERNIER, w = window.open("", "_blank");
    if (!w) { PAV.msg("msg-rgpd", "Le navigateur a bloqué la fenêtre d'impression : autorisez les fenêtres pour la console.", "ko"); return; }
    w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(nomFichier("pdf")) + "</title><style>body{font:13px/1.45 Helvetica,Arial,sans-serif;margin:28px;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 6px;border-bottom:1px solid #ccc;padding-bottom:3px}h3{font-size:13px;margin:12px 0 4px}table{border-collapse:collapse;width:100%}td{border-top:1px solid #eee;padding:3px 6px;vertical-align:top;overflow-wrap:anywhere}td:first-child{color:#666;width:30%}.p{color:#555}</style></head><body>"
      + "<h1>Données détenues — commune de " + esc(j.nom) + "</h1><p class=p>Recherche : « " + esc(j.q) + " » · " + esc(new Date(j.quand).toLocaleString("fr-FR")) + " · " + j.resultats.length + " élément(s). Codes d'accès masqués, images non reproduites.</p>"
      + (function () { var g = {}, h = ""; j.resultats.forEach(function (r) { (g[r.appli] = g[r.appli] || []).push(r); });
        Object.keys(g).forEach(function (k) { h += "<h2>" + esc(k) + "</h2>" + g[k].map(function (r) { return "<h3>" + esc(r.type) + " — " + esc(r.titre || "") + (r.detail ? " <span class=p>(" + esc(r.detail) + ")</span>" : "") + "</h3>" + tableau(r.donnees || {}); }).join(""); });
        return h; })()
      + "<script>window.onload=function(){window.print()}<\/script></body></html>");
    w.document.close();
  }

  function chercher() {
    var com = sel.value, q = champ.value.trim();
    if (!com) return PAV.msg("msg-rgpd", "Choisissez une commune.", "ko");
    if (q.replace(/\s/g, "").length < 3) return PAV.msg("msg-rgpd", "Saisissez au moins 3 caractères.", "ko");
    bouton.disabled = true; zone.innerHTML = ""; PAV.msg("msg-rgpd", "Recherche dans les données de la commune…", "info");
    api("agenda-rgpd", { commune: com, q: q }).then(function (j) {
      PAV.msg("msg-rgpd", j.resultats.length + " élément(s) trouvé(s) pour « " + q + " ».", j.resultats.length ? "ok" : "info");
      dessiner(j);
    }, function (e) { PAV.msg("msg-rgpd", e.message, "ko"); }).then(function () { bouton.disabled = false; });
  }
  bouton.addEventListener("click", chercher);
  champ.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); chercher(); } });
  sel.addEventListener("change", function () { zone.innerHTML = ""; PAV.cacher("msg-rgpd"); });
})();
