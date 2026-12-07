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
    + ".rg-sug{position:absolute;left:0;right:0;top:100%;z-index:20;list-style:none;margin:4px 0 0;padding:4px;background:#fff;border:1px solid var(--trait);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.15);max-height:320px;overflow:auto}"
    + ".rg-sug li{padding:8px 10px;border-radius:7px;cursor:pointer;display:flex;flex-direction:column}.rg-sug li span{font-size:12px;color:#666}.rg-sug li:hover,.rg-sug li.on{background:#EEF1EF}"
    + ".rg-o{margin:2px 0 6px;font-size:12.5px;color:#555}.rg-ls{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}"
    + ".rg-l{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border:1px solid var(--trait);border-radius:8px;background:#fff;font:600 12.5px system-ui;color:var(--vert);text-decoration:none;width:auto!important;margin:0!important;cursor:pointer}.rg-l.off{color:#999;cursor:default}"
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

  /* Origine de l'élément (appli, onglet, ligne, création, modification) et liens : appli ouverte en administrateur commun sur
     l'élément lui-même, ou ligne du classeur de la commune. */
  function lienAppli(r) {
    var v = r.voir || {}, com = sel.value, base = v.appli === "salles" ? (PAV.sallesLien ? PAV.sallesLien(com) : "") : v.appli === "agenda" ? (PAV.agendaLien ? PAV.agendaLien(com) : "") : "";
    if (!base) return "";
    return base + (base.indexOf("#") >= 0 ? "&" : "#") + "voir=" + encodeURIComponent(v.cle);
  }
  function origine(r) {
    var o = r.origine || {}, v = r.voir || {}, l = [];
    l.push("Onglet <b>" + esc(o.onglet || "") + "</b>, ligne " + esc(o.ligne || "") + " du classeur de la commune");
    if (o.cree_le || o.cree_par) l.push("créé" + (o.cree_le ? " le " + esc(o.cree_le) : "") + (o.cree_par ? " par " + esc(o.cree_par) : ""));
    if (o.modifie_le || o.modifie_par) l.push("modifié" + (o.modifie_le ? " le " + esc(o.modifie_le) : "") + (o.modifie_par ? " par " + esc(o.modifie_par) : ""));
    var lien = lienAppli(r), nomAppli = v.appli === "salles" ? "Salles" : v.appli === "agenda" ? "l'Agenda" : "";
    var bt = (lien ? '<a class="rg-l" href="' + esc(lien) + '" target="_blank" rel="noopener" title="Ouvre l\'appli en administrateur commun, directement sur cet élément">↗ Ouvrir dans ' + nomAppli + " 🔑</a>"
        : v.appli === "salles" || v.appli === "agenda" ? '<span class="rg-l off" title="Appli pas en service pour cette commune, ou code administrateur commun absent">' + nomAppli + " indisponible</span>" : "")
      + (v.appli === "console" ? '<button type="button" class="rg-l" data-rg-onglet="agents">↗ Voir dans l\'onglet Agents</button>' : "")
      + (o.classeur ? '<a class="rg-l" href="' + esc(o.classeur) + '" target="_blank" rel="noopener">📄 Ligne du classeur</a>' : "");
    return '<p class="rg-o">' + l.join(" · ") + '</p><div class="rg-ls">' + bt + "</div>";
  }
  zone.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rg-onglet]"); if (!b) return;
    var t = document.querySelector('nav button[data-onglet="' + b.dataset.rgOnglet + '"]'); if (t) { t.click(); window.scrollTo(0, 0); }
  });

  function dessiner(j) {
    DERNIER = j;
    if (!j.resultats.length) { zone.innerHTML = '<p class="petit">Rien trouvé pour « ' + esc(j.q) + ' » dans les données de ' + esc(j.nom) + ".</p>"; return; }
    var groupes = {};
    j.resultats.forEach(function (r) { (groupes[r.appli] = groupes[r.appli] || []).push(r); });
    zone.innerHTML = Object.keys(groupes).map(function (g) {
      return '<div class="rg-g"><h3>' + esc(g) + " (" + groupes[g].length + ")</h3>" + groupes[g].map(function (r) {
        return '<details class="rg-i"><summary><input type="checkbox" class="rg-c" data-cle="' + esc(r.cle) + '" checked aria-label="Inclure dans l\'effacement" onclick="event.stopPropagation()"><i>' + esc(r.type) + "</i><b>" + esc(r.titre || "—") + "</b><span>" + esc(r.detail || "") + '</span></summary><div class="rg-d">' + origine(r) + tableau(r.donnees || {}) + "</div></details>";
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
    var j = DERNIER, data = { commune: j.nom, recherche: j.q, date: j.quand, elements: j.resultats.map(function (r) { var o = r.origine || {}; return { appli: r.appli, type: r.type, titre: r.titre, detail: r.detail, origine: { onglet: o.onglet, ligne: o.ligne, cree_le: o.cree_le, cree_par: o.cree_par, modifie_le: o.modifie_le, modifie_par: o.modifie_par }, donnees: r.donnees }; }) };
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
  /* ── Registre des traitements pré-rempli (une fiche par appli), modifiable avant impression ── */
  function registre() {
    var com = sel.value, nomC = (sel.options[sel.selectedIndex] || {}).text || com, c = (CONS && CONS.commune === com ? CONS.conservation : null) || {};
    var m = function (k, defaut) { var v = parseInt(c[k], 10); return v ? v + " mois" : defaut; };
    var AC = "<span class=ac>à compléter</span>";
    var fiches = [
      { t: "Tournée des points d'apport volontaire (appli Collecte)", f: "Suivi de la propreté et du remplissage des points d'apport volontaire : photos prises par les agents pendant leur tournée, signalements, note de propreté publiée (page météo).", b: "Mission d'intérêt public (article 6.1.e du RGPD) : gestion de la salubrité et des déchets.",
        p: "Agents et élus de la commune disposant d'un code d'accès.", d: "Nom, code d'accès, rôle ; photos des points (sans personne identifiable recherchée), date, heure et position du relevé, observations.", r: "Agents habilités de la mairie ; public pour la note de propreté (sans donnée personnelle).",
        u: "Accès : tant que la personne est en fonction. Photos et relevés : " + AC + ".", s: "Accès par code personnel, désactivable par la mairie ; codes masqués dans la console ; photos sans visage recherché." },
      { t: "Réservation des salles municipales (appli Salles)", f: "Gestion des demandes et des réservations de salles : planning, contacts des demandeurs, dossier de location (convention, état des lieux, caution, clés, pièces justificatives), bilan d'occupation et des recettes.", b: "Exécution d'un contrat ou de mesures précontractuelles (article 6.1.b du RGPD) ; obligations légales comptables pour les montants.",
        p: "Demandeurs (particuliers, associations, entreprises) et leurs représentants ; agents et élus gestionnaires.", d: "Nom, coordonnées (téléphone, e-mail, adresse), numéro RNA pour les associations, objet et dates de la réservation, montants, signatures, attestation d'assurance et autres pièces fournies.", r: "Gestionnaires des salles à la mairie ; le demandeur pour son propre dossier ; trésorerie pour les encaissements.",
        u: "Réservations : anonymisées " + m("reservations", "— (non réglé)") + " après leur date (dates, salles et montants gardés pour les bilans). Contacts : anonymisés après " + m("contacts", "— (non réglé)") + " sans réservation.", s: "Accès par code personnel (consultation ou gestion) ; lien de dépôt des pièces propre à chaque dossier, désactivé à la clôture ; documents sur un Drive partagé avec la mairie seulement ; journal des effacements." },
      { t: "Agenda de la mairie (appli Agenda)", f: "Agenda partagé des élus, adjoints et agents : réunions, conseils, permanences, événements, pièces jointes ; abonnement personnel depuis un agenda externe.", b: "Mission d'intérêt public (article 6.1.e du RGPD) : organisation des services et de la vie municipale.",
        p: "Élus, adjoints et agents disposant d'un code d'accès ; personnes citées dans les événements.", d: "Nom, code d'accès, groupes ; titre, date, lieu, description et participants des événements ; pièces jointes.", r: "Utilisateurs de l'agenda selon les groupes de chaque événement (un événement privé n'est visible que de son créateur et de ses participants).",
        u: "Événements : " + m("evenements", "conservés (aucune durée réglée)") + (c.evenements && +c.evenements ? " après leur date" : "") + ". Accès : tant que la personne est en fonction.", s: "Accès par code personnel ; lien d'abonnement personnel et révocable ; pièces jointes sur un Drive partagé avec la mairie seulement." },
      { t: "Aide en ligne des applis (assistant 💡)", f: "Répondre aux questions des utilisateurs sur l'utilisation des applis.", b: "Intérêt légitime / mission d'intérêt public (assistance aux utilisateurs des services).",
        p: "Utilisateurs des applis disposant d'un code d'accès.", d: "Question posée et historique récent de la conversation ; commune ; aucune donnée de dossier n'est transmise.", r: "Prestataire de l'appli ; fournisseur du modèle d'IA qui produit la réponse (sous-traitant ultérieur).",
        u: "Non conservé par l'appli au-delà de la conversation ; conservation chez le fournisseur d'IA : " + AC + ".", s: "Accès réservé aux codes de la commune ; consigne de ne répondre que sur l'appli." }
    ];
    var w = window.open("", "_blank");
    if (!w) { PAV.msg("msg-rgpd", "Le navigateur a bloqué la fenêtre : autorisez les fenêtres pour la console.", "ko"); return; }
    var ligne = function (k, v) { return "<tr><th>" + k + "</th><td contenteditable>" + v + "</td></tr>"; };
    w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Registre des traitements — ' + esc(nomC) + '</title><style>body{font:13px/1.5 Helvetica,Arial,sans-serif;margin:28px;color:#111;max-width:900px}h1{font-size:21px;margin:0 0 4px}h2{font-size:15px;margin:26px 0 8px;page-break-after:avoid}table{border-collapse:collapse;width:100%;page-break-inside:avoid}th,td{border:1px solid #ccc;padding:6px 8px;vertical-align:top;text-align:left}th{width:26%;background:#f6f4ef;font-weight:600}.p{color:#555}.ac{background:#fff3c4;padding:0 4px}[contenteditable]:focus{outline:2px solid #e0a800}.barre{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #ddd;margin-bottom:12px}@media print{.barre{display:none}}</style></head><body>'
      + '<div class="barre"><button onclick="window.print()">🖨️ Imprimer ou enregistrer en PDF</button> <span class="p">Les cases sont modifiables : complétez les zones jaunes avant d\'imprimer.</span></div>'
      + "<h1>Registre des activités de traitement — commune de " + esc(nomC) + "</h1>"
      + '<p class="p">Modèle pré-rempli par les applis PAV le ' + esc(new Date().toLocaleDateString("fr-FR")) + ". À relire et à faire valider par le délégué à la protection des données (DPO) de la commune.</p>"
      + "<h2>Responsable du traitement et intervenants</h2><table>"
      + ligne("Responsable du traitement", "Commune de " + esc(nomC) + ", représentée par son maire — adresse : " + AC)
      + ligne("Délégué à la protection des données (DPO)", AC)
      + ligne("Sous-traitant", "Prestataire des applis PAV (installation, hébergement des applis, maintenance) — " + AC)
      + ligne("Sous-traitants ultérieurs", "Google (classeurs et dossiers Drive : données de la commune) ; hébergeur du serveur d'automatisation (n8n) : " + AC + " ; GitHub (pages des applis, fichiers anciens) ; fournisseur d'IA de l'assistant 💡.")
      + ligne("Transferts hors de l'Union européenne", "Possibles chez les fournisseurs américains (Google, GitHub, fournisseur d'IA), encadrés par le cadre de protection des données UE–États-Unis ou des clauses contractuelles types — " + AC)
      + ligne("Exercice des droits", "Demandes reçues par la mairie ; recherche, export et effacement depuis la console PAV ; chaque effacement est noté au journal RGPD de la commune.")
      + "</table>"
      + fiches.map(function (x, i) { return "<h2>" + (i + 1) + ". " + x.t + "</h2><table>" + ligne("Finalité", x.f) + ligne("Base légale", x.b) + ligne("Personnes concernées", x.p) + ligne("Données traitées", x.d) + ligne("Destinataires", x.r) + ligne("Durées de conservation", x.u) + ligne("Mesures de sécurité", x.s) + "</table>"; }).join("")
      + "</body></html>");
    w.document.close();
  }
  var bReg = document.createElement("div"); bReg.className = "rg-a"; bReg.innerHTML = '<button type="button" class="second" id="rg-reg">📄 Registre des traitements (pré-rempli)</button>';
  zc.parentNode.appendChild(bReg);
  $("rg-reg").onclick = function () { if (!sel.value) return PAV.msg("msg-rgpd", "Choisissez une commune.", "ko"); registre(); };

  sel.addEventListener("change", chargerCons);
  var btAcces = document.querySelector('nav button[data-onglet="acces"]');
  if (btAcces) btAcces.addEventListener("click", function () { if (sel.value && (!CONS || CONS.commune !== sel.value)) chargerCons(); });

  /* ── Complétion : les noms connus de la commune (accès, contacts, « Pour qui » des réservations), chargés une fois par commune ── */
  var sug = $("rgpd-sug"), NOMS = {}, choix = -1;
  var sansAccent = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
  function chargerNoms() {
    var com = sel.value; if (!com || NOMS[com]) return;
    NOMS[com] = [];
    api("agenda-rgpd", { commune: com, op: "noms" }).then(function (j) { NOMS[com] = j.noms || []; if (document.activeElement === champ) proposer(); }, function () { delete NOMS[com]; });
  }
  function fermerSug() { sug.hidden = true; champ.setAttribute("aria-expanded", "false"); choix = -1; }
  function proposer() {
    var l = NOMS[sel.value] || [], t = sansAccent(champ.value.trim()), mots = t.split(/\s+/).filter(Boolean);
    if (t.length < 2 || /@|^\+?\d[\d .]{4,}$/.test(t)) return fermerSug();
    var r = l.filter(function (x) { var n = sansAccent(x.nom + " " + x.info); return mots.every(function (m) { return n.indexOf(m) >= 0; }); })
      .sort(function (a, b) { var A = sansAccent(a.nom).indexOf(mots[0]) === 0 ? 0 : 1, B = sansAccent(b.nom).indexOf(mots[0]) === 0 ? 0 : 1; return A - B; }).slice(0, 8);
    if (!r.length) return fermerSug();
    choix = -1;
    sug.innerHTML = r.map(function (x, i) { return '<li role="option" data-i="' + i + '" data-nom="' + esc(x.nom) + '"><b>' + esc(x.nom) + "</b>" + (x.info || x.applis ? "<span>" + esc([x.info, x.applis].filter(Boolean).join(" — ")) + "</span>" : "") + "</li>"; }).join("");
    sug.hidden = false; champ.setAttribute("aria-expanded", "true");
  }
  function prendre(li) { champ.value = li.dataset.nom; fermerSug(); chercher(); }
  champ.addEventListener("input", proposer);
  champ.addEventListener("focus", function () { chargerNoms(); proposer(); });
  champ.addEventListener("blur", function () { setTimeout(fermerSug, 150); });
  champ.addEventListener("keydown", function (e) {
    if (sug.hidden) return;
    var items = sug.querySelectorAll("li");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); choix = (choix + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; items.forEach(function (li, i) { li.classList.toggle("on", i === choix); }); }
    else if (e.key === "Enter" && choix >= 0) { e.preventDefault(); e.stopImmediatePropagation(); prendre(items[choix]); }
    else if (e.key === "Escape") fermerSug();
  }, true);
  sug.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); prendre(li); } });
  sel.addEventListener("change", function () { fermerSug(); chargerNoms(); });

  bouton.addEventListener("click", chercher);
  champ.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); chercher(); } });
  sel.addEventListener("change", function () { zone.innerHTML = ""; PAV.cacher("msg-rgpd"); });
})();
