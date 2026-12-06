/* Console PAV — Partages Drive par commune (onglet Accès).
   Dossiers : collecte (classeur et photos) et documents Salles. Lister, donner un accès (lecture ou modification), retirer.
   Serveur : workflow « PAV — agenda mairie », webhook pav-agenda-admin, action agenda-partages. */
(function () {
  "use strict";
  if (!window.PAV) return;
  var $ = PAV.$, api = PAV.apiAgenda || PAV.api, sel = $("commune-partages"), zone = $("liste-partages");
  if (!sel || !zone) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var ROLES = { owner: "Propriétaire", organizer: "Gestionnaire", fileOrganizer: "Gestionnaire", writer: "Modification", commenter: "Commentaire", reader: "Lecture" };
  var CHARGE = "";

  var st = document.createElement("style");
  st.textContent = ".dp-d{border:1px solid var(--trait);border-radius:10px;padding:10px 12px;margin-top:12px;background:#fff}"
    + ".dp-t{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.dp-t b{font-size:15px;flex:1;min-width:0}"
    + ".dp-o{flex:none;padding:5px 12px;border:1px solid var(--trait);border-radius:9px;background:#fff;font:600 13px system-ui;color:var(--vert);text-decoration:none;white-space:nowrap}.dp-o:active{transform:scale(.96)}"
    + ".dp-l{list-style:none;margin:8px 0;padding:0}.dp-l li{display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px solid #F0ECE3;font-size:14px}"
    + ".dp-l li span.e{flex:1;min-width:0;overflow-wrap:anywhere}.dp-l li i{font-style:normal;font-size:12px;padding:2px 8px;border-radius:999px;background:#EEF1EF}"
    + ".dp-l li i.w{background:#E7F3EC;color:var(--ok)}.dp-l li i.o{background:#F3EEDF}"
    + ".dp-l li button{width:auto!important;margin:0!important;padding:2px 8px!important;font-size:12px!important;color:var(--ko)}"
    + ".dp-a{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.dp-a input{flex:1 1 100%;min-width:0;margin:0}.dp-a select{flex:1}.dp-a select{width:auto;margin:0}.dp-a button{width:auto!important;margin:0!important}";
  document.head.appendChild(st);

  function charger(op, extra) {
    var com = sel.value; if (!com) { zone.innerHTML = ""; return; }
    CHARGE = com;
    PAV.msg("msg-partages", op === "lister" ? "Lecture des partages…" : "Enregistrement…", "info");
    return api("agenda-partages", Object.assign({ commune: com, op: op }, extra || {})).then(function (j) {
      if (CHARGE !== com) return;
      if (j.fait) PAV.msg("msg-partages", "✓ " + j.fait, "ok"); else PAV.cacher("msg-partages");
      dessiner(j);
    }, function (e) { PAV.msg("msg-partages", e.message, "ko"); });
  }

  function dessiner(j) {
    if (!j.dossiers.length) { zone.innerHTML = '<p class="petit">Aucun dossier Drive trouvé pour cette commune.' + (j.lecture ? " (" + esc(j.lecture) + ")" : "") + "</p>"; return; }
    zone.innerHTML = j.dossiers.map(function (d) {
      var gens = d.partages.filter(function (p) { return p.type !== "anyone"; });
      var lignes = gens.map(function (p) {
        var cl = p.role === "owner" ? "o" : p.role === "writer" ? "w" : "";
        var qui = p.email || p.nom || (p.type === "domain" ? "Tout le domaine" : p.type);
        return '<li><span class="e">' + esc(qui) + '</span><i class="' + cl + '">' + esc(ROLES[p.role] || p.role) + '</i>'
          + (p.role === "owner" ? "" : '<button type="button" class="second" data-retirer="' + esc(p.id) + '" data-dossier="' + esc(d.id) + '" data-qui="' + esc(qui) + '">Retirer</button>') + "</li>";
      }).join("");
      var public_ = d.partages.some(function (p) { return p.type === "anyone"; }) ? '<p class="petit" style="color:var(--ko)">⚠️ Ce dossier est ouvert à toute personne ayant le lien.</p>' : "";
      if (!d.id) return '<div class="dp-d"><div class="dp-t"><b>📁 ' + esc(d.nom) + '</b></div><p class="petit">' + esc(d.note || "Pas encore de dossier.") + "</p></div>";
      return '<div class="dp-d"><div class="dp-t"><b>📁 ' + esc(d.nom) + '</b><a class="dp-o" href="' + esc(d.lien) + '" target="_blank" rel="noopener">📂 Ouvrir</a></div>'
        + (d.note ? '<p class="petit">' + esc(d.note) + "</p>" : "")
        + (d.erreur ? '<p class="petit" style="color:var(--ko)">' + esc(d.erreur) + "</p>" : '<ul class="dp-l">' + lignes + "</ul>" + public_)
        + '<div class="dp-a"><input type="email" placeholder="adresse@gmail.com" data-email="' + esc(d.id) + '">'
        + '<select data-role="' + esc(d.id) + '"><option value="reader">Lecture</option><option value="writer">Modification</option></select>'
        + '<button type="button" class="principal" data-partager="' + esc(d.id) + '">Partager</button></div></div>';
    }).join("");
  }

  zone.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b || b.disabled) return;
    if (b.dataset.partager) {
      var id = b.dataset.partager, champ = zone.querySelector('[data-email="' + id + '"]'), email = (champ.value || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { PAV.msg("msg-partages", "Adresse e-mail invalide.", "ko"); champ.focus(); return; }
      var role = zone.querySelector('[data-role="' + id + '"]').value;
      b.disabled = true;
      charger("partager", { dossier: id, email: email, role: role }).then(function () { b.disabled = false; });
    } else if (b.dataset.retirer) {
      if (!confirm("Retirer l'accès de « " + b.dataset.qui + " » à ce dossier ?")) return;
      b.disabled = true;
      charger("retirer", { dossier: b.dataset.dossier, permission: b.dataset.retirer });
    }
  });
  zone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.dataset.email) { var b = zone.querySelector('[data-partager="' + e.target.dataset.email + '"]'); if (b) b.click(); }
  });
  sel.addEventListener("change", function () { charger("lister"); });
  /* Chargé à l'ouverture de l'onglet Accès (et pas avant : pas d'appel Drive inutile). */
  var bt = document.querySelector('nav button[data-onglet="acces"]');
  if (bt) bt.addEventListener("click", function () { if (sel.value && sel.value !== CHARGE) charger("lister"); });
})();
