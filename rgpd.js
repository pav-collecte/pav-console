/* Console PAV — Protection des données (RGPD), onglet Accès.
   Rechercher une personne dans le classeur d'une commune (Collecte, Agenda, Salles), exporter ou imprimer ce qui a été
   trouvé (droit d'accès), puis, sur confirmation, l'effacer ou l'anonymiser (droit à l'effacement), avec un journal.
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
    + ".rg-c{width:18px;height:18px;margin:0 2px 0 0;flex:none;align-self:center}.rg-z{border:1px solid var(--ko);border-radius:10px;padding:12px;margin-top:12px;background:#FFF8F6}.rg-n{display:flex;gap:8px;align-items:flex-start;margin:8px 0;font-weight:400}.rg-n input{width:auto;margin:3px 0 0}"
    + ".rg-ms{display:flex;flex-direction:column;gap:6px}.rg-m{display:flex;align-items:center;gap:8px;font-weight:400;margin:0}.rg-m span{flex:1}.rg-m input{width:84px!important;margin:0!important;text-align:right}"
    + ".rg-j{border-collapse:collapse;width:100%;font-size:13px}.rg-j th,.rg-j td{text-align:left;border-top:1px solid #F0ECE3;padding:4px 6px}#rgpd-cons h4{margin:16px 0 6px;font-size:14px}"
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
        return '<details class="rg-i"><summary><input type="checkbox" class="rg-c" data-cle="' + esc(r.cle) + '" checked aria-label="Inclure dans l\'effacement" onclick="event.stopPropagation()"><i>' + esc(r.type) + "</i><b>" + esc(r.titre || "—") + "</b><span>" + esc(r.detail || "") + '</span></summary><div class="rg-d">' + tableau(r.donnees || {}) + "</div></details>";
      }).join("") + "</div>";
    }).join("")
      + '<div class="rg-a"><button type="button" class="second" id="rg-json">⬇️ Exporter (fichier)</button><button type="button" class="second" id="rg-print">🖨️ Imprimer le relevé</button><button type="button" class="second" id="rg-eff" style="color:var(--ko)">🗑️ Effacer…</button></div><div id="rg-zeff"></div>';
    $("rg-json").onclick = exporter;
    $("rg-print").onclick = imprimer;
    $("rg-eff").onclick = panneauEffacer;
  }

  /* Effacement : seuls les éléments cochés ; le serveur refait la recherche et n'efface que ce qu'elle retrouve. */
  function panneauEffacer() {
    var cles = [].map.call(zone.querySelectorAll(".rg-c:checked"), function (c) { return c.dataset.cle; });
    var z = $("rg-zeff");
    if (!cles.length) { z.innerHTML = '<p class="petit" style="color:var(--ko)">Cochez au moins un élément à effacer.</p>'; return; }
    z.innerHTML = '<div class="rg-z"><p><b>Effacer ' + cles.length + " élément(s)</b> pour « " + esc(DERNIER.q) + " » (" + esc(DERNIER.nom) + ")</p>"
      + '<label class="rg-n"><input type="radio" name="rg-niv" value="anonymiser" checked> <span><b>Anonymiser</b> — nom, coordonnées, signatures et fichiers effacés ; les réservations restent (date, salle, montant) pour les bilans.</span></label>'
      + '<label class="rg-n"><input type="radio" name="rg-niv" value="tout"> <span><b>Tout supprimer</b> — contact et réservations supprimés (les bilans ne les compteront plus).</span></label>'
      + '<p class="petit">Accès (agents, élus) : nom et coordonnées retirés, accès désactivé. Événements de l\'agenda : la personne est retirée des participants et son nom remplacé par « [effacé] ». Les fichiers du Drive vont à la corbeille (vidée par Google après 30 jours). Irréversible.</p>'
      + '<label for="rg-conf"><b>Tapez EFFACER pour confirmer</b></label><input id="rg-conf" autocomplete="off" autocapitalize="characters">'
      + '<div class="rg-a"><button type="button" class="second" id="rg-ann">Annuler</button><button type="button" class="principal" id="rg-ok" style="background:var(--ko)">Effacer définitivement</button></div></div>';
    $("rg-ann").onclick = function () { z.innerHTML = ""; };
    $("rg-ok").onclick = function () {
      var conf = $("rg-conf").value.trim(), niveau = (z.querySelector('[name="rg-niv"]:checked') || {}).value;
      if (conf !== "EFFACER") { PAV.msg("msg-rgpd", "Tapez EFFACER en majuscules pour confirmer.", "ko"); $("rg-conf").focus(); return; }
      this.disabled = true; PAV.msg("msg-rgpd", "Effacement en cours…", "info");
      var q = DERNIER.q, com = sel.value;
      api("agenda-rgpd", { commune: com, q: q, op: "effacer", niveau: niveau, cles: cles, confirmation: "EFFACER" }).then(function (j) {
        var e = j.efface, l = [];
        if (e.acces) l.push(e.acces + " accès"); if (e.contacts) l.push(e.contacts + " contact(s)"); if (e.reservations) l.push(e.reservations + " réservation(s)"); if (e.evenements) l.push(e.evenements + " événement(s)");
        if (e.fichiersDrive) l.push(e.fichiersCorbeille + "/" + e.fichiersDrive + " fichier(s) Drive à la corbeille");
        PAV.msg("msg-rgpd", "✓ Effacé (" + (e.niveau === "tout" ? "suppression" : "anonymisation" + (e.anonyme ? " : « " + e.anonyme + " »" : "")) + ") : " + l.join(", ") + "."
          + (e.fichiersAnciens ? " " + e.fichiersAnciens + " fichier(s) ancien(s) déposé(s) avant le Drive restent dans le dépôt privé : ils ne sont plus reliés à la personne." : "") + " Noté au journal RGPD de la commune.", "ok");
        z.innerHTML = "";
        return api("agenda-rgpd", { commune: com, q: q }).then(function (k) { dessiner(k); });
      }, function (er) { PAV.msg("msg-rgpd", er.message, "ko"); $("rg-ok").disabled = false; });
    };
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
  /* ── Durées de conservation : réglage, aperçu, application (manuelle ou chaque semaine), journal ── */
  var zc = $("rgpd-cons"), CONS = null;
  function chargerCons() {
    var com = sel.value; if (!zc) return;
    if (!com) { zc.innerHTML = '<p class="petit">Choisissez une commune.</p>'; return; }
    zc.innerHTML = '<p class="petit">Lecture…</p>';
    return api("agenda-rgpd", { commune: com, op: "conservation", sous: "lire" }).then(function (j) { if (sel.value === com) { CONS = j; dessinerCons(); } }, function (e) { zc.innerHTML = '<p class="petit" style="color:var(--ko)">' + esc(e.message) + "</p>"; });
  }
  function dessinerCons(msg, cl) {
    var j = CONS, c = j.conservation, a = j.apercu, L = j.limites;
    var champ = function (k, lib) { return '<label class="rg-m"><span>' + lib + '</span><input type="number" min="0" max="600" step="1" data-k="' + k + '" value="' + esc(c[k]) + '"> mois</label>'; };
    var ligne = function (n, quoi, lim) { return n ? "<li><b>" + n + "</b> " + quoi + (lim ? " (avant le " + esc(new Date(lim).toLocaleDateString("fr-FR")) + ")" : "") + "</li>" : ""; };
    var ap = ligne(a.reservations, "réservation(s) à anonymiser", L.reservations) + ligne(a.contacts, "contact(s) à anonymiser", L.contacts) + ligne(a.evenements, "événement(s) de l'agenda à supprimer", L.evenements);
    zc.innerHTML = '<div class="rg-ms">' + champ("reservations", "Réservations de salles, après leur date") + champ("contacts", "Contacts sans réservation depuis") + champ("evenements", "Événements de l'agenda, après leur date") + "</div>"
      + '<label class="rg-n"><input type="checkbox" id="rg-auto"' + (c.auto === "oui" ? " checked" : "") + '> <span>Appliquer automatiquement chaque semaine (le lundi vers 3 h), avec une ligne au journal.</span></label>'
      + '<div class="rg-a"><button type="button" class="second" id="rg-cons-ok">Enregistrer les durées</button></div>'
      + '<div class="msg' + (msg ? " " + (cl || "ok") : "") + '" style="' + (msg ? "" : "display:none") + '">' + esc(msg || "") + "</div>"
      + "<h4>Aujourd'hui, avec ces durées</h4>" + (ap ? "<ul class=\"petit\">" + ap + "</ul>"
        + (j.exemples.length ? '<details class="petit"><summary>Voir les éléments concernés</summary><ul>' + j.exemples.map(function (e) { return "<li>" + esc(e.type) + " — " + esc(e.titre || "") + " <span style=\"opacity:.7\">(" + esc(e.detail || "") + ")</span></li>"; }).join("") + (a.reservations + a.contacts + a.evenements > j.exemples.length ? "<li>…</li>" : "") + "</ul></details>" : "")
        + '<div class="rg-a"><button type="button" class="second" id="rg-cons-app" style="color:var(--ko)">🗑️ Appliquer maintenant…</button></div><div id="rg-cons-z"></div>'
        : '<p class="petit">Rien n\'a dépassé sa durée de conservation.</p>')
      + "<h4>Journal RGPD de la commune</h4>" + (j.journal.length ? '<table class="rg-j"><tr><th>Date</th><th>Origine</th><th>Action</th><th>Éléments</th></tr>' + j.journal.map(function (r) {
          var n = (+r.acces || 0) + (+r.evenements || 0) + (+r.contacts || 0) + (+r.reservations || 0);
          return "<tr><td>" + esc(new Date(r.le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })) + "</td><td>" + esc(r.par) + "</td><td>" + esc(r.niveau) + "</td><td>" + (n ? n + (+r.fichiers ? " + " + r.fichiers + " fichier(s)" : "") : "—") + "</td></tr>"; }).join("") + "</table>"
        : '<p class="petit">Aucune opération pour le moment.</p>');
    $("rg-cons-ok").onclick = function () {
      var r = {}; zc.querySelectorAll("[data-k]").forEach(function (i) { r[i.dataset.k] = String(Math.max(0, parseInt(i.value, 10) || 0)); });
      r.auto = $("rg-auto").checked ? "oui" : "non"; this.disabled = true;
      api("agenda-rgpd", { commune: sel.value, op: "conservation", sous: "enregistrer", reglages: r }).then(function () { return chargerCons(); }).then(function () { dessinerCons("✓ Durées enregistrées" + (r.auto === "oui" ? " ; application automatique chaque semaine." : "."), "ok"); }, function (e) { dessinerCons(e.message, "ko"); });
    };
    var bapp = $("rg-cons-app");
    if (bapp) bapp.onclick = function () {
      $("rg-cons-z").innerHTML = '<div class="rg-z"><p><b>Appliquer les durées maintenant</b> : ' + (a.reservations + a.contacts + a.evenements) + " élément(s) effacé(s) ou anonymisé(s), fichiers du Drive à la corbeille. Irréversible.</p>"
        + '<label for="rg-cons-conf"><b>Tapez EFFACER pour confirmer</b></label><input id="rg-cons-conf" autocomplete="off" autocapitalize="characters">'
        + '<div class="rg-a"><button type="button" class="second" id="rg-cons-ann">Annuler</button><button type="button" class="principal" id="rg-cons-go" style="background:var(--ko)">Appliquer</button></div></div>';
      $("rg-cons-ann").onclick = function () { $("rg-cons-z").innerHTML = ""; };
      $("rg-cons-go").onclick = function () {
        if ($("rg-cons-conf").value.trim() !== "EFFACER") { $("rg-cons-conf").focus(); return; }
        this.disabled = true;
        api("agenda-rgpd", { commune: sel.value, op: "conservation", sous: "appliquer", confirmation: "EFFACER" }).then(function (k) {
          var e = k.efface || {}; return chargerCons().then(function () { dessinerCons("✓ Appliqué : " + (e.reservations || 0) + " réservation(s), " + (e.contacts || 0) + " contact(s), " + (e.evenements || 0) + " événement(s)" + (e.fichiersDrive ? ", " + e.fichiersCorbeille + " fichier(s) à la corbeille" : "") + ". Noté au journal.", "ok"); });
        }, function (er) { dessinerCons(er.message, "ko"); });
      };
    };
  }
  sel.addEventListener("change", chargerCons);
  var btAcces = document.querySelector('nav button[data-onglet="acces"]');
  if (btAcces) btAcces.addEventListener("click", function () { if (sel.value && (!CONS || CONS.commune !== sel.value)) chargerCons(); });

  bouton.addEventListener("click", chercher);
  champ.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); chercher(); } });
  sel.addEventListener("change", function () { zone.innerHTML = ""; PAV.cacher("msg-rgpd"); });
})();
