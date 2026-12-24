/* Console PAV — Agenda mairie : déploiement, mises à jour et réglages de l'appli
   Agenda des communes, accès rapide pour l'administrateur.
   Fichier séparé de index.html, comme gestion.js : il ajoute l'onglet « Agenda
   mairie » et s'appuie sur les fonctions de la console exposées dans window.PAV.
   Serveur : actions agenda-* du webhook pav-console-api (n8n). Contrat :
   agenda-mairie/cahier-technique.md (projet « Services mairies »). Tant que n8n ne
   les connaît pas, l'onglet le dit et ses boutons restent inactifs. */
(function () {
  "use strict";
  if (!window.PAV) return;
  var $ = PAV.$, api = PAV.apiAgenda || PAV.api;
  var nav = document.querySelector("nav"), main = document.querySelector("main");
  if (!nav || !main) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  /* État : null = pas encore chargé ; { indisponible: motif } si n8n ne gère pas l'agenda. */
  var URG = {}, URG_CONF = {};
  /* 🚨 Mode urgence de l'agenda (24/12) : appel direct de l'API de l'agenda avec le code administrateur commun, sans passer par l'appli. */
  function appliAgenda(com, action, d) {
    return fetch("https://n8n.srv1040760.hstgr.cloud/webhook/pav-agenda", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action: action, code: PAV.codeCollecte(), commune: com }, d || {})) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.motif) || "Refusé."); return j; });
  }
  function lireUrgences() {
    if (!AG || !PAV.codeCollecte || !PAV.codeCollecte()) return;
    (AG.communes || []).filter(function (a) { return a.depot && a.actif !== "non"; }).forEach(function (a) {
      appliAgenda(a.commune, "secours-liste").then(function (j) { if (URG[a.commune] !== !!j.urgence) { URG[a.commune] = !!j.urgence; dessiner(); } }).catch(function () {});
    });
  }
  var AG = null, AG_CHARGE = null, OUVERT = {}, REGL = "*"; // REGL : « * » = réglages communs, sinon une commune

  /* Réglages : mêmes clés dans Agenda_Defauts (commun) et Agenda_Parametres (commune). */
  var VUES = [["mois", "Mois"], ["semaine", "Semaine"], ["jour", "Jour"], ["liste", "À venir"]];
  var PARAMS = [
    { k: "couleur", lib: "Couleur principale (boutons, éléments mis en avant)", type: "couleur" },
    { k: "couleur_cadre", lib: "Couleur du pourtour de l'appli (barres du téléphone et de la fenêtre)", type: "couleur", defaut: "#E8B000" },
    { k: "vue_bureau", lib: "Vue à l'ouverture sur ordinateur", type: "choix", opts: VUES },
    { k: "vue_mobile", lib: "Vue à l'ouverture sur téléphone", type: "choix", opts: VUES },
    { k: "heure_debut", lib: "Heure proposée pour un nouvel événement", type: "heure" },
    { k: "duree_min", lib: "Durée proposée (minutes)", type: "nombre" },
    { k: "etiquettes_creation", lib: "Qui crée et modifie les étiquettes", type: "choix", opts: [["tous", "Tous les utilisateurs"], ["admin", "Administrateurs de l'agenda seulement"]] },
    { k: "ics_actif", lib: "Abonnement .ics (Google Agenda, Outlook, téléphone)", type: "choix", opts: [["oui", "Proposé"], ["non", "Non proposé"]] },
    { k: "lieux", lib: "Lieux proposés dans la fiche (un par ligne)", type: "lignes" }
  ];
  var PARAMS_COMMUNS = [
    { k: "groupes_depart", lib: "Groupes créés au déploiement (un par ligne)", type: "lignes" },
    { k: "etiquettes_depart", lib: "Étiquettes créées au déploiement (une par ligne : Nom=#couleur)", type: "lignes" }
  ];

  /* ── Onglet ─────────────────────────────────────────────────────────────── */
  var b = document.createElement("button"); b.dataset.onglet = "agmairie"; b.textContent = "Agenda mairie";
  var apres = nav.querySelector('button[data-onglet="agenda"]');
  if (apres && apres.nextSibling) nav.insertBefore(b, apres.nextSibling); else nav.appendChild(b);
  main.insertAdjacentHTML("beforeend",
    '<section id="agmairie">'
    + '<div class="carte"><h2>Agenda mairie des communes <button class="second" id="agm-recharger" type="button" style="float:right;padding:4px 10px;font-size:13px">Actualiser</button></h2>'
    + '<p class="petit">L\'agenda partagé des élus, adjoints et administratifs de chaque commune : un site par commune, comme la collecte. Déployez-le, mettez-le à jour et réglez-le ici. « Ouvrir 🔑 » ouvre l\'agenda de la commune connecté avec le code administrateur commun. Le droit Agenda de chaque personne se règle dans l\'onglet Agents.</p>'
    + '<div class="msg" id="agm-msg"></div><div id="agm-liste" class="petit">—</div></div>'
    + '<div class="carte" id="agm-regl-carte"><h2>Réglages de l\'agenda</h2>'
    + '<p class="petit">« Toutes les communes » : valeurs par défaut (classeur commun, onglet Agenda_Defauts). Une commune : ses propres réglages (son classeur, onglet Agenda_Parametres) ; une valeur remplie l\'emporte pour elle seule, une valeur vide reprend la valeur commune.</p>'
    + '<label for="agm-choix"><b>Réglages de</b></label><select id="agm-choix"></select>'
    + '<div id="agm-regl"></div></div>'
    + '</section>');
  var st = document.createElement("style");
  st.textContent = ".agm-l{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--trait)}"
    + ".agm-l b{font-size:15px;color:var(--encre)}.agm-l .agm-s{display:block;font-size:12px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".agm-bt{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}.agm-bt .second,.agm-bt a{padding:6px 10px;font-size:13px;margin:0}"
    + ".agm-bt a{display:inline-block;border:1px solid var(--trait);border-radius:8px;text-decoration:none;color:var(--encre);background:#fff;font-weight:600}"
    + ".agm-badge{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;font-size:12px;font-weight:600;vertical-align:1px}"
    + ".agm-ok{color:#1F6B3A;background:#E3F3E8}.agm-maj{color:#8A5A00;background:#FFF4DF}.agm-non{color:#6B6B6B;background:#EFEFEF}"
    + ".agm-p{grid-column:1/-1;margin-top:4px;padding:10px 12px;background:#FAF8F3;border:1px solid var(--trait);border-radius:9px}"
    + ".agm-p label{display:block;margin-top:8px}.agm-p .agm-def{font-weight:400;opacity:.65;font-size:12px}"
    + ".agm-p textarea{width:100%;min-height:70px;border:1px solid var(--trait);border-radius:8px;padding:8px;font:inherit}"
    + ".agm-ic{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:4px}.agm-gal{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.agm-gal button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;font-size:12px;width:auto;margin:0}.agm-gal img{width:72px;height:72px;object-fit:contain;background:#fff;border-radius:12px}.agm-ic img{width:48px;height:48px;border-radius:10px;border:1px solid var(--trait);object-fit:cover;background:#fff}"
    + "@media(max-width:560px){.agm-l{grid-template-columns:1fr}.agm-bt{justify-content:flex-start}}";
  document.head.appendChild(st);

  /* Bascule d'onglet (les onglets d'origine sont gérés par la console). */
  Array.prototype.forEach.call(nav.querySelectorAll("button"), function (x) {
    x.addEventListener("click", function () {
      if (x.dataset.onglet !== "agmairie") return;
      Array.prototype.forEach.call(nav.querySelectorAll("button"), function (y) { y.classList.toggle("actif", y === x); });
      Array.prototype.forEach.call(document.querySelectorAll("main > section"), function (s) { s.classList.toggle("actif", s.id === "agmairie"); });
      charger(false).then(function () { dessiner(); lireUrgences(); });
    });
  });

  /* ── Données ────────────────────────────────────────────────────────────── */
  function charger(force) {
    if (AG_CHARGE && !force) return AG_CHARGE;
    AG_CHARGE = api("agenda-communes", {}).then(function (j) {
      AG = { defauts: j.defauts || {}, communes: j.communes || [], derniere: j.derniere_version || "" };
      return AG;
    }).catch(function (er) {
      AG = { t: Date.now(), indisponible: /inconnu|unknown|not found|404|action|inattendue/i.test(er.message || "") ? "Le serveur n8n ne gère pas encore l'agenda : importez et activez le workflow « PAV — agenda mairie »." : er.message, communes: [], defauts: {} };
      AG_CHARGE = null; return AG;
    }).then(function (r) { if (PAV.redessinerAcces) PAV.redessinerAcces(); if (PAV.redessinerAgents) PAV.redessinerAgents(); return r; });
    return AG_CHARGE;
  }
  /* Couleurs de la commune (17/12, sixtine : un seul réglage pour toutes les applis) : couleur principale et couleur du pourtour,
     gardées dans Agenda_Parametres (communes à l'Agenda et aux Salles) ; l'appli de la mairie les lit dans config.json de ces applis. */
  PAV.couleursCommune = function (com) {
    var sur = PAV.sallesSiteSur ? PAV.sallesSiteSur(com) : Promise.resolve("");
    return Promise.all([charger(false), sur]).then(function (r) {
      var a = agendaDe(com), p = (a && a.parametres) || {}, d = AG.defauts || {}, sal = r[1];
      return { agenda: !!(a && a.actif !== "non"), salles: !!sal, couleur: p.couleur || d.couleur || "#1F3A2E", cadre: p.couleur_cadre || d.couleur_cadre || "#E8B000" };
    });
  };
  PAV.enregistrerCouleurs = function (com, couleur, cadre) {
    var par = { couleur: couleur, couleur_cadre: cadre };
    var sur = PAV.sallesSiteSur ? PAV.sallesSiteSur(com) : Promise.resolve("");
    return Promise.all([charger(false), sur]).then(function (r) {
      var a = agendaDe(com), sal = r[1];
      if (!(a && a.actif !== "non") && !sal) throw new Error("Cette commune n'a ni l'Agenda ni les Salles : les couleurs n'ont pas encore d'appli où s'appliquer.");
      /* Salles en service : « salles-parametres » écrit Agenda_Parametres (partagé) et republie les deux applis, sans toucher l'adresse.
         Agenda seul : « agenda-parametres » avec son titre et son adresse actuels (sinon l'adresse serait effacée). */
      return sal ? api("salles-parametres", { commune: com, parametres: par })
        : api("agenda-parametres", { commune: com, titre: a.titre || "", adresse: a.adresse || "", parametres: par });
    }).then(function () { return charger(true); });
  };
  function agendaDe(com) { return (AG && AG.communes || []).filter(function (x) { return x.commune === com; })[0] || null; }
  /* Pour l'onglet Accès : lien vers l'agenda de la commune, connecté avec le code administrateur commun. */
  PAV.agendaLien = function (com) {
    /* Pas encore chargé, ou échec (console pas encore connectée…) : nouvel essai au plus toutes les 30 s. */
    if (!AG || (AG.indisponible && !AG_CHARGE && Date.now() - (AG.t || 0) > 30000)) { charger(false); if (!AG) return null; }
    var a = agendaDe(com); if (!a || a.actif === "non" || !a.site) return "";
    var code = PAV.codeCollecte ? PAV.codeCollecte() : "";
    return String(a.site).replace(/\/+$/, "") + "/" + (code ? "#code=" + encodeURIComponent(code) : "");
  };
  /* Pour l'onglet Agents : adresse de l'agenda de la commune (sans code), "" si non déployé, null si pas encore chargé. */
  PAV.agendaSite = function (com) {
    if (!AG || (AG.indisponible && !AG_CHARGE && Date.now() - (AG.t || 0) > 30000)) { charger(false); if (!AG) return null; }
    var a = agendaDe(com); if (!a || a.actif === "non" || !a.site) return "";
    return String(a.site).replace(/\/+$/, "");
  };
  PAV.agendaIndisponible = function () { return AG && AG.indisponible ? AG.indisponible : ""; };
  function communes() {
    return (PAV.communes ? PAV.communes() : []).slice().sort(function (a, b) { return String(a.nom || a.commune).localeCompare(String(b.nom || b.commune), "fr"); });
  }
  function dire(t, genre) { PAV.msg("agm-msg", t, genre); }

  /* ── Rendu ──────────────────────────────────────────────────────────────── */
  function dessiner() {
    var box = $("agm-liste"); if (!box || !AG) return;
    if (AG.indisponible) dire(AG.indisponible, "ko");
    var l = communes();
    if (!l.length) { box.innerHTML = "Aucune commune."; return; }
    var retard = AG.communes.filter(function (a) { return a.actif !== "non" && AG.derniere && a.version && a.version !== AG.derniere; });
    var h = (AG.derniere ? '<p class="petit" style="margin:2px 0 6px">Dernière version du moteur : <b>' + esc(AG.derniere) + '</b>'
      + (retard.length ? ' · <button class="second" type="button" data-agm="maj-tout" style="padding:4px 10px;font-size:13px">' + (retard.length > 1 ? "Mettre à jour les " + retard.length + " communes en retard" : "Mettre à jour la commune en retard") + '</button>' : ' · toutes les communes déployées sont à jour') + '</p>' : '');
    l.forEach(function (c) {
      var a = agendaDe(c.commune), dep = a && a.actif !== "non", com = esc(c.commune);
      var badge = !dep ? '<span class="agm-badge agm-non">Non déployé</span>'
        : (AG.derniere && a.version && a.version !== AG.derniere ? '<span class="agm-badge agm-maj">' + esc(a.version) + ' → ' + esc(AG.derniere) + '</span>' : '<span class="agm-badge agm-ok">Déployé' + (a.version ? " · " + esc(a.version) : "") + '</span>');
      var lien = dep ? PAV.agendaLien(c.commune) : "";
      h += '<div class="agm-l" data-com="' + com + '"><div style="min-width:0"><b>' + esc(c.nom || c.commune) + '</b>' + badge
        + '<span class="agm-s">' + (dep ? esc(String(a.site || "").replace(/^https?:\/\//, "")) + (a.titre ? " · " + esc(a.titre) : "") : "Pas encore d'agenda pour cette commune") + '</span></div>'
        + '<div class="agm-bt">'
        + (dep ? (lien ? '<a href="' + esc(lien) + '" target="_blank" rel="noopener" title="Ouvre l\'agenda de la commune, connecté avec le code administrateur commun">📅 Ouvrir' + (PAV.codeCollecte && PAV.codeCollecte() ? " 🔑" : "") + '</a>' : '')
          + (AG.derniere && a.version !== AG.derniere ? '<button class="second" type="button" data-agm="maj">Mettre à jour</button>' : '')
          + (PAV.codeCollecte && PAV.codeCollecte() ? '<button class="second" type="button" data-agm="urg" title="Mode urgence (piratage) : l’agenda de la commune passe en lecture seule. Indépendant de l’appli." style="' + (URG[c.commune] === true ? 'background:#b00020;color:#fff' : 'color:#b00020') + '">' + (URG[c.commune] === true ? (URG_CONF[c.commune] ? "Confirmer : lever l'urgence" : "🚨 Urgence ACTIVE · lever") : URG_CONF[c.commune] ? "Confirmer : lecture seule" : "🚨 Mode urgence") + '</button>' : '')
          + '<button class="second" type="button" data-agm="regl">Réglages</button>'
          + '<button class="second" type="button" data-agm="retirer" style="color:var(--ko)" title="Coupe le site de l\'agenda ; les événements restent dans le classeur">Retirer</button>'
          : '<button class="second" type="button" data-agm="dep"' + (AG.indisponible ? " disabled" : "") + '>' + (OUVERT[c.commune] === "dep" ? "Fermer" : "Déployer l'agenda") + '</button>')
        + '</div>'
        + (OUVERT[c.commune] === "dep" ? panneauDeployer(c) : '')
        + '</div>';
    });
    box.innerHTML = h;
    dessinerReglages();
  }
  /* Adresse proposée : celle de la collecte, « collecte. » remplacé par « agenda. ». */
  function adresseProposee(c) {
    var s = String(c.site || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (/^collecte\./.test(s)) return s.replace(/^collecte\./, "agenda.");
    return "";
  }
  /* Adresse avec bouton « Copier » (fourni par salles-mairie.js ; sinon simple code). */
  function cp(t) { return PAV.copiable ? PAV.copiable(t) : '<code>' + esc(t) + '</code>'; }
  function panneauDeployer(c) {
    var ad = adresseProposee(c);
    return '<div class="agm-p"><b>Déployer l\'agenda de ' + esc(c.nom || c.commune) + '</b>'
      + '<p class="petit" style="margin:4px 0">Crée le site <code>pav-collecte/agenda-' + esc(c.commune) + '</code> avec la dernière version du moteur, les onglets Agenda du classeur de la commune, et les groupes et étiquettes de départ (réglages communs).</p>'
      + '<label><b>Adresse du site</b> <span class="agm-def">— vide : adresse provisoire pav-collecte.github.io/agenda-' + esc(c.commune) + '</span></label>'
      + '<input type="text" class="agm-adresse" value="' + esc(ad) + '" placeholder="agenda.mairie-' + esc(c.commune) + '.fr">'
      + (ad ? '<p class="petit" style="margin:4px 0">Il faudra un enregistrement DNS chez l\'hébergeur du domaine : sous-domaine ' + cp(ad.split(".")[0]) + ', type CNAME, cible ' + cp("pav-collecte.github.io.") + '</p>' : '')
      + '<label><b>Titre affiché</b> <span class="agm-def">— facultatif</span></label><input type="text" class="agm-titre" value="Agenda — ' + esc(c.nom || c.commune) + '">'
      + '<button class="principal" type="button" data-agm="dep-ok" style="margin-top:10px">Déployer</button></div>';
  }
  function valeurDefaut(k) {
    var p = PARAMS.concat(PARAMS_COMMUNS).filter(function (x) { return x.k === k; })[0];
    var v = (AG.defauts || {})[k]; if ((v == null || v === "") && p && p.defaut) v = p.defaut;
    if (v == null || v === "") return "";
    if (p && p.opts) { var o = p.opts.filter(function (x) { return x[0] === v; })[0]; if (o) return o[1]; }
    return String(v);
  }
  /* Un champ de réglage. communs = valeurs par défaut (pas de « par défaut » à proposer). */
  function champ(p, val, communs) {
    var id = "agm-" + p.k, def = communs ? "" : valeurDefaut(p.k), v = val == null ? "" : String(val);
    var lib = '<label><b>' + esc(p.lib) + '</b>' + (!communs ? ' <span class="agm-def">— ' + (def ? "par défaut : " + esc(p.type === "lignes" ? def.split(/\s*;\s*|\n/).filter(Boolean).join(", ") : def) : "pas de valeur par défaut") + '</span>' : '') + '</label>';
    if (p.type === "choix") return lib + '<select data-k="' + p.k + '">' + (communs ? "" : '<option value="">Par défaut</option>') + p.opts.map(function (o) { return '<option value="' + o[0] + '"' + (v === o[0] ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>';
    if (p.type === "couleur") return lib + '<div style="display:flex;gap:10px;align-items:center">' + (communs ? "" : '<label style="display:flex;gap:6px;align-items:center;margin:0;font-size:14px"><input type="checkbox" data-kdef="' + p.k + '"' + (v ? "" : " checked") + ' style="width:18px;height:18px"> Par défaut</label>')
      + '<input type="color" data-k="' + p.k + '" value="' + esc(/^#[0-9a-f]{6}$/i.test(v) ? v : (/^#[0-9a-f]{6}$/i.test((AG.defauts || {})[p.k] || "") ? AG.defauts[p.k] : (p.defaut || "#1F3A2E"))) + '" data-defv="' + esc(/^#[0-9a-f]{6}$/i.test((AG.defauts || {})[p.k] || "") ? AG.defauts[p.k] : (p.defaut || "#1F3A2E")) + '" style="width:64px;height:40px;padding:2px;cursor:pointer"></div>';
    if (p.type === "lignes") return lib + '<textarea data-k="' + p.k + '" placeholder="' + (communs ? "" : "Vide : valeur par défaut") + '">' + esc(v.split(/\s*;\s*/).filter(Boolean).join("\n")) + '</textarea>';
    return lib + '<input type="' + (p.type === "heure" ? "time" : p.type === "nombre" ? "number" : "text") + '" data-k="' + p.k + '" value="' + esc(v) + '"' + (p.type === "nombre" ? ' min="5" step="5"' : "") + '>';
  }
  function blocIcone(src, libre) {
    return '<label><b>' + libre + '</b> <span class="agm-def">— PNG carré, 512 × 512 conseillé ; les autres tailles sont générées</span></label>'
      + '<div class="agm-ic">' + (src ? '<img src="' + esc(src) + '" alt="">' : '<span class="petit">Aucune</span>') + '<input type="file" accept="image/png" class="agm-icone">'
      + '<button type="button" class="second agm-prop" style="margin:0;padding:6px 10px;font-size:13px;width:auto">🔎 Proposer des icônes</button></div><div class="agm-gal"></div>';
  }
  function panneauReglages(c, a) {
    var p = a.parametres || {};
    return '<div class="agm-p" data-com="' + esc(c.commune) + '"><b>Réglages de l\'agenda de ' + esc(c.nom || c.commune) + '</b>'
      + '<p class="petit" style="margin:4px 0">Classeur de la commune, onglet Agenda_Parametres. Un réglage vide reprend la valeur commune.</p>'
      + '<label><b>Titre affiché</b></label><input type="text" class="agm-titre" value="' + esc(a.titre || "") + '" placeholder="Agenda — ' + esc(c.nom || c.commune) + '">'
      + '<label><b>Adresse du site</b> <span class="agm-def">— CNAME du dépôt agenda-' + esc(c.commune) + '</span></label><input type="text" class="agm-adresse" value="' + esc(a.adresse || "") + '" placeholder="agenda.mairie-' + esc(c.commune) + '.fr">'
      + blocIcone(a.icone || "", "Icône de l'appli")
      + PARAMS.map(function (x) { return champ(x, p[x.k], false); }).join("")
      + '<button class="principal" type="button" data-agm="regl-ok" style="margin-top:10px">Enregistrer et publier</button></div>';
  }
  /* Carte « Réglages » : un choix « Toutes les communes » (réglages communs) ou une commune déployée. */
  function dessinerReglages() {
    var sel = $("agm-choix"), box = $("agm-regl"); if (!sel || !box || !AG) return;
    var dep = communes().filter(function (c) { var a = agendaDe(c.commune); return a && a.actif !== "non"; });
    var non = communes().filter(function (c) { return dep.indexOf(c) < 0; });
    if (REGL !== "*" && !dep.some(function (c) { return c.commune === REGL; })) REGL = "*";
    sel.innerHTML = '<option value="*">Toutes les communes (réglages communs)</option>'
      + (dep.length ? '<optgroup label="Communes déployées">' + dep.map(function (c) { return '<option value="' + esc(c.commune) + '">' + esc(c.nom || c.commune) + '</option>'; }).join("") + '</optgroup>' : '')
      + (non.length ? '<optgroup label="Pas encore déployées">' + non.map(function (c) { return '<option value="' + esc(c.commune) + '" disabled>' + esc(c.nom || c.commune) + '</option>'; }).join("") + '</optgroup>' : '');
    sel.value = REGL;
    if (REGL === "*") {
      var d = AG.defauts || {};
      box.innerHTML = '<div class="agm-p" data-com="*"><b>Réglages communs à toutes les communes</b>' + blocIcone(d.icone_defaut || "", "Icône par défaut")
        + PARAMS.concat(PARAMS_COMMUNS).map(function (x) { return champ(x, d[x.k], true); }).join("")
        + '<button class="principal" type="button" data-agm="communs-ok" style="margin-top:10px"' + (AG.indisponible ? " disabled" : "") + '>Enregistrer les réglages communs</button>'
        + '<p class="petit" style="margin:6px 0 0">Les communes déjà déployées reprennent les nouvelles valeurs à la prochaine publication de leur configuration.</p></div>';
    } else {
      var c = dep.filter(function (x) { return x.commune === REGL; })[0];
      box.innerHTML = panneauReglages(c, agendaDe(REGL));
    }
    lierIcones(box);
  }

  /* ── Icônes : lecture du fichier, contrôle du format, aperçu ─────────────── */
  var ICONES = {};
  function lierIcones(racine) {
    Array.prototype.forEach.call(racine.querySelectorAll(".agm-prop"), function (b) { b.addEventListener("click", function () { proposerIcones(b.closest("[data-com]")); }); });
    Array.prototype.forEach.call(racine.querySelectorAll(".agm-icone"), function (inp) {
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0], cle = inp.closest("[data-com]").dataset.com; if (!f) return;
        if (f.type !== "image/png") { dire("L'icône doit être un fichier PNG.", "ko"); inp.value = ""; return; }
        if (f.size > 1024 * 1024) { dire("Icône trop lourde (1 Mo au plus).", "ko"); inp.value = ""; return; }
        var r = new FileReader();
        r.onload = function () {
          var im = new Image();
          im.onload = function () {
            if (im.width !== im.height) { dire("L'icône doit être carrée (" + im.width + " × " + im.height + ").", "ko"); inp.value = ""; return; }
            if (im.width < 192) { dire("Icône trop petite (" + im.width + " px) : 192 px au moins, 512 conseillé.", "ko"); inp.value = ""; return; }
            ICONES[cle] = { nom: f.name, type: f.type, base64: String(r.result).split(",")[1] };
            var vis = inp.parentNode.querySelector("img") || inp.parentNode.querySelector("span");
            var ni = document.createElement("img"); ni.src = r.result; ni.alt = ""; vis.replaceWith(ni);
            dire("Icône prête (" + im.width + " px) : elle sera envoyée à l'enregistrement.", "ok");
          };
          im.src = r.result;
        };
        r.readAsDataURL(f);
      });
    });
  }
  /* ── Icônes proposées : logo et blason de la commune (Wikidata / Wikimedia Commons, comme à la création
     d'une commune), plus des icônes « calendrier » dessinées ici aux couleurs choisies. Toutes remises au carré 512 px. ── */
  function icone512(dessin) {
    var c = document.createElement("canvas"); c.width = c.height = 512; var x = c.getContext("2d"); dessin(x); return c.toDataURL("image/png");
  }
  function calendrier(fond, texte) {
    return icone512(function (x) {
      x.fillStyle = fond; x.beginPath(); if (x.roundRect) x.roundRect(0, 0, 512, 512, 96); else x.rect(0, 0, 512, 512); x.fill();
      x.fillStyle = "#FFFFFF"; x.beginPath(); if (x.roundRect) x.roundRect(96, 120, 320, 300, 36); else x.rect(96, 120, 320, 300); x.fill();
      x.fillStyle = texte; x.fillRect(96, 120, 320, 78);
      x.fillStyle = "#FFFFFF"; [176, 336].forEach(function (cx) { x.fillRect(cx - 14, 92, 28, 70); });
      x.fillStyle = fond; [0, 1, 2, 3].forEach(function (i) { [0, 1, 2].forEach(function (j) { x.fillRect(132 + i * 66, 226 + j * 62, 42, 40); }); });
    });
  }
  function imageEnCarre(url) {
    return new Promise(function (ok, ko) {
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () {
        try { ok(icone512(function (x) { var r = Math.min(440 / im.width, 440 / im.height), w = im.width * r, h = im.height * r; x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, 512, 512); x.drawImage(im, (512 - w) / 2, (512 - h) / 2, w, h); })); }
        catch (e) { ko(e); }
      };
      im.onerror = function () { ko(new Error("image illisible")); };
      im.src = url;
    });
  }
  function logosWikidata(nom) {
    return fetch("https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(nom) + "&fields=code&boost=population&limit=1")
      .then(function (r) { return r.json(); }).then(function (l) {
        if (!l.length) return [];
        var q = 'SELECT ?logo ?blason WHERE { ?x wdt:P374 "' + l[0].code + '". OPTIONAL { ?x wdt:P154 ?logo } OPTIONAL { ?x wdt:P94 ?blason } }';
        return fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q)).then(function (r) { return r.json(); });
      }).then(function (j) {
        var vus = {}, f = [];
        ((j && j.results && j.results.bindings) || []).forEach(function (b) {
          [["logo", "Logo"], ["blason", "Blason"]].forEach(function (k) { if (!b[k[0]]) return; var n = decodeURIComponent(b[k[0]].value.split("/").pop()); if (!vus[n]) { vus[n] = 1; f.push({ titre: k[1], fichier: n }); } });
        });
        return Promise.all(f.map(function (x) {
          return fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=512&titles=" + encodeURIComponent("File:" + x.fichier))
            .then(function (r) { return r.json(); }).then(function (jj) { var p = Object.values(jj.query.pages)[0]; x.url = p.imageinfo && p.imageinfo[0].thumburl; return x; }).catch(function () { return x; });
        }));
      }).then(function (l) { return l.filter(function (x) { return x.url; }); }).catch(function () { return []; });
  }
  function proposerIcones(pan) {
    var gal = pan.querySelector(".agm-gal"), cle = pan.dataset.com, bt = pan.querySelector(".agm-prop");
    var c = cle === "*" ? null : communes().filter(function (x) { return x.commune === cle; })[0];
    var coul = (pan.querySelector('[data-k="couleur"]') || {}).value || (AG.defauts || {}).couleur || "#1F3A2E";
    if (!/^#[0-9a-f]{6}$/i.test(coul)) coul = "#1F3A2E";
    gal.innerHTML = '<span class="petit">Recherche…</span>'; bt.disabled = true;
    var props = [["Calendrier", calendrier(coul, "#C9752B")], ["Calendrier vert", calendrier("#1F6B3A", "#B3382C")], ["Calendrier bleu", calendrier("#2E5E9E", "#E0A526")], ["Calendrier clair", calendrier("#E8EAE6", "#1F3A2E")]]
      .map(function (p) { return { titre: p[0], data: p[1] }; });
    (c ? logosWikidata(c.nom || c.commune) : Promise.resolve([])).then(function (logos) {
      gal.innerHTML = "";
      logos.map(function (l) { return { titre: l.titre + " de " + (c.nom || c.commune), url: l.url }; }).concat(props).forEach(function (p) {
        var b = document.createElement("button"); b.type = "button"; b.className = "second";
        var im = document.createElement("img"); im.alt = ""; im.src = p.data || p.url; b.appendChild(im); b.appendChild(document.createTextNode(p.titre));
        b.addEventListener("click", function () {
          b.disabled = true;
          (p.data ? Promise.resolve(p.data) : imageEnCarre(p.url)).then(function (d) {
            ICONES[cle] = { nom: "icone.png", type: "image/png", base64: d.split(",")[1] };
            var vis = pan.querySelector(".agm-ic img") || pan.querySelector(".agm-ic span");
            var ni = document.createElement("img"); ni.src = d; ni.alt = ""; vis.replaceWith(ni);
            dire("Icône « " + p.titre + " » retenue : elle sera publiée à l'enregistrement.", "ok");
          }).catch(function () { dire("Image illisible : choisissez-en une autre ou déposez un fichier.", "ko"); }).then(function () { b.disabled = false; });
        });
        gal.appendChild(b);
      });
      var n = document.createElement("p"); n.className = "petit"; n.style.cssText = "flex-basis:100%;margin:2px 0 0";
      n.textContent = (logos.length ? "Logo et blason : Wikidata et Wikimedia Commons (à vérifier avec la mairie). " : (c ? "Aucun logo ni blason trouvé sur Wikidata pour cette commune. " : "")) + "Les calendriers sont dessinés ici" + (c ? " ; le premier reprend la couleur de l'agenda." : ".");
      gal.appendChild(n);
    }).then(function () { bt.disabled = false; });
  }

  /* Valeurs d'un panneau de réglages : chaîne vide = « par défaut ». */
  function lireReglages(pan, liste) {
    var o = {};
    liste.forEach(function (p) {
      var el = pan.querySelector('[data-k="' + p.k + '"]'); if (!el) return;
      var def = pan.querySelector('[data-kdef="' + p.k + '"]');
      var v = def && def.checked ? "" : el.value;
      if (p.type === "lignes") v = String(v).split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean).join("; ");
      o[p.k] = String(v == null ? "" : v).trim();
    });
    return o;
  }

  /* ── Actions ────────────────────────────────────────────────────────────── */
  $("agm-recharger").addEventListener("click", function () { dire("Chargement…"); charger(true).then(function () { PAV.cacher && PAV.cacher("agm-msg"); dessiner(); }); });
  $("agm-choix").addEventListener("change", function () { REGL = this.value; dessinerReglages(); });
  /* Couleurs : le sélecteur est toujours utilisable. Choisir une couleur décoche « Par défaut » ;
     cocher « Par défaut » remet la couleur par défaut. */
  function couleurChoisie(e) {
    var el = e.target, pan = el.closest(".agm-p"); if (!pan) return;
    if (el.type === "color" && el.dataset.k) { var d = pan.querySelector('[data-kdef="' + el.dataset.k + '"]'); if (d) d.checked = false; }
  }
  $("agm-regl").addEventListener("input", couleurChoisie);
  $("agm-regl").addEventListener("change", function (e) {
    couleurChoisie(e);
    if (e.target.dataset.kdef && e.target.checked) { var c = e.target.closest(".agm-p").querySelector('[data-k="' + e.target.dataset.kdef + '"]'); if (c && c.dataset.defv) c.value = c.dataset.defv; }
  });
  $("agm-regl").addEventListener("click", function (e) {
    var bt = e.target.closest("[data-agm]"); if (!bt) return;
    var pan = bt.closest(".agm-p");
    if (bt.dataset.agm === "communs-ok") {
      var par = lireReglages(pan, PARAMS.concat(PARAMS_COMMUNS));
      bt.disabled = true; dire("Enregistrement des réglages communs…");
      api("agenda-parametres", { commune: "*", parametres: par, icone: ICONES["*"] || null }).then(function () {
        delete ICONES["*"]; dire("Réglages communs enregistrés.", "ok"); return charger(true);
      }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
      return;
    }
    if (bt.dataset.agm !== "regl-ok") return;
    var com = pan.dataset.com, c = communes().filter(function (x) { return x.commune === com; })[0] || { commune: com };
    var ad2 = pan.querySelector(".agm-adresse").value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
    if (ad2 && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(ad2)) { dire("Adresse invalide.", "ko"); return; }
    bt.disabled = true; dire("Enregistrement des réglages de " + (c.nom || com) + "…");
    api("agenda-parametres", { commune: com, titre: pan.querySelector(".agm-titre").value.trim(), adresse: ad2, parametres: lireReglages(pan, PARAMS), icone: ICONES[com] || null }).then(function () {
      delete ICONES[com];
      dire("Réglages de " + (c.nom || com) + " enregistrés et publiés : l'agenda les prend en compte d'ici une à deux minutes.", "ok"); return charger(true);
    }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
  });
  $("agm-liste").addEventListener("click", function (e) {
    var bt = e.target.closest("[data-agm]"); if (!bt) return;
    var act = bt.dataset.agm;
    if (act === "urg") {
      var comU = (bt.closest("[data-com]") || {}).dataset ? bt.closest("[data-com]").dataset.com : "";
      if (!comU) return;
      if (!URG_CONF[comU]) { URG_CONF[comU] = true; dessiner(); setTimeout(function () { if (URG_CONF[comU]) { delete URG_CONF[comU]; dessiner(); } }, 6000); return; }
      delete URG_CONF[comU]; var on = URG[comU] !== true; bt.disabled = true;
      appliAgenda(comU, "urgence", { actif: on }).then(function () { URG[comU] = on; dire(on ? "🚨 Mode urgence activé pour " + comU + " : agenda en lecture seule." : "✅ Mode urgence levé pour " + comU + ".", "ok"); dessiner(); })
        .catch(function (er) { dire("Mode urgence : " + er.message, "ko"); dessiner(); });
      return;
    }
    if (act === "maj-tout") {
      bt.disabled = true; dire("Mise à jour des communes en retard…");
      api("agenda-mettre-a-jour", { commune: "*", version: AG.derniere }).then(function (r) {
        dire("Mise à jour lancée" + (r.lancees ? " pour " + r.lancees + " commune(s)" : "") + " : les sites suivent d'ici une à deux minutes.", "ok"); return charger(true);
      }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
      return;
    }
    var ligne = bt.closest("[data-com]"), com = ligne && ligne.dataset.com; if (!com) return;
    var c = communes().filter(function (x) { return x.commune === com; })[0] || { commune: com };
    if (act === "dep") { OUVERT[com] = OUVERT[com] === act ? null : act; dessiner(); return; }
    /* « Réglages » d'une ligne : choisit la commune dans la carte Réglages et y descend. */
    if (act === "regl") { REGL = com; dessinerReglages(); $("agm-regl-carte").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (act === "maj") {
      bt.disabled = true; dire("Mise à jour de l'agenda de " + (c.nom || com) + "…");
      api("agenda-mettre-a-jour", { commune: com, version: AG.derniere }).then(function () {
        dire("Mise à jour lancée pour " + (c.nom || com) + " : le site suit d'ici une à deux minutes.", "ok"); return charger(true);
      }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
      return;
    }
    if (act === "retirer") {
      var nomC = c.nom || com;
      var saisi = prompt("Retirer l'agenda de " + nomC + " ?\n\n• Le site de l'agenda est coupé et plus personne ne peut s'y connecter.\n• Les mises à jour ne lui sont plus envoyées.\n• Rien n'est effacé : événements, étiquettes et salles restent dans le classeur de la commune. « Déployer l'agenda » le remet en service tel quel.\n\nPour confirmer, saisissez le nom de la commune : " + nomC);
      if (saisi === null) return;
      if (saisi.trim().toLowerCase() !== String(nomC).toLowerCase() && saisi.trim().toLowerCase() !== com) { dire("Nom de la commune incorrect : rien n'a été retiré.", "ko"); return; }
      bt.disabled = true; dire("Retrait de l'agenda de " + nomC + "…");
      api("agenda-supprimer", { commune: com, confirmation: com }).then(function () {
        dire("Agenda de " + nomC + " retiré : site coupé, connexions refusées. Les données restent dans le classeur ; « Déployer l'agenda » le remet en service.", "ok");
        return charger(true);
      }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
      return;
    }
    var pan = bt.closest(".agm-p");
    if (act === "dep-ok") {
      var ad = pan.querySelector(".agm-adresse").value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
      if (ad && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(ad)) { dire("Adresse invalide : un nom de domaine, par exemple agenda.mairie-" + com + ".fr.", "ko"); return; }
      bt.disabled = true; dire("Déploiement de l'agenda de " + (c.nom || com) + "…");
      api("agenda-deployer", { commune: com, adresse: ad, titre: pan.querySelector(".agm-titre").value.trim() }).then(function (r) {
        OUVERT[com] = null;
        dire("Agenda de " + (c.nom || com) + " déployé" + (r.site ? " : " + r.site : "") + ". Le site est en ligne d'ici une à deux minutes. Cochez maintenant le droit Agenda des personnes concernées (onglet Agents).", "ok");
        return charger(true);
      }).then(dessiner).catch(function (er) { dire(er.message, "ko"); bt.disabled = false; });
      return;
    }
  });
})();
