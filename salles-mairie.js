/* Console PAV — Salles : mise en service, mises à jour et retrait de l'appli Salles des communes.
   Même serveur que l'agenda (workflow n8n « PAV — agenda mairie », webhook pav-agenda-admin),
   actions salles-* : salles-communes, salles-deployer, salles-mettre-a-jour, salles-supprimer.
   Les couleurs (principale, pourtour) sont celles de l'agenda : onglet Agenda mairie → Réglages.
   La liste des salles est partagée avec l'agenda quand la commune a les deux applis. */
(function () {
  "use strict";
  if (!window.PAV) return;
  var $ = PAV.$, api = PAV.apiAgenda || PAV.api;
  var nav = document.querySelector("nav"), main = document.querySelector("main");
  if (!nav || !main) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var SA = null, SA_CHARGE = null, OUVERT = {}, RESULTAT = {}, EN_COURS = {}, URG = {}, URG_CONF = {};
  /* 🚨 Mode urgence des salles (24/12) : appelé directement sur l'API de l'appli Salles avec le code administrateur commun,
     sans passer par l'appli (utile si elle est cassée). État lu à l'ouverture de l'onglet. */
  var URL_SALLES = "https://n8n.srv1040760.hstgr.cloud/webhook/pav-salles";
  function appliSalles(com, action, d) {
    return fetch(URL_SALLES, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action: action, code: PAV.codeCollecte(), commune: com }, d || {})) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.motif) || "Refusé."); return j; });
  }
  function lireUrgences() {
    if (!SA || !PAV.codeCollecte || !PAV.codeCollecte()) return;
    (SA.communes || []).filter(function (a) { return a.depot; }).forEach(function (a) {
      appliSalles(a.commune, "secours-liste").then(function (j) { if (URG[a.commune] !== !!j.urgence) { URG[a.commune] = !!j.urgence; dessiner(); } }).catch(function () {});
    });
  }
  /* Blocs explicatifs des réglages */
  (function () { var st = document.createElement("style"); st.textContent = ".sal-aide{background:#EEF4FB;border-left:4px solid #2F6DB5;border-radius:8px;padding:9px 12px;margin:8px 0;font-size:13.5px;line-height:1.45}.sal-aide b{font-weight:700}#sal-regl textarea{width:100%;box-sizing:border-box}.sal-ed{border:1px solid var(--trait);border-radius:10px;padding:10px;margin:6px 0 10px}.sal-art{border-top:1px dashed var(--trait);padding:8px 0}.sal-ed input[type=text]{width:100%;box-sizing:border-box}.sal-logo{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:4px 0 10px}"; document.head.appendChild(st); })();

  /* Toute adresse affichée a son bouton « Copier » (délégation sur le document, réutilisable par les autres onglets). */
  if (!PAV.copiable) {
    PAV.copiable = function (texte, lib) {
      return '<span class="cp-l"><code>' + esc(texte) + '</code><button type="button" class="second cp-b" data-copier="' + esc(texte) + '" title="Copier">' + (lib || "📋 Copier") + '</button></span>';
    };
    document.addEventListener("click", function (e) {
      var bt = e.target.closest("[data-copier]"); if (!bt) return;
      var t = bt.dataset.copier, fini = function () { var o = bt.textContent; bt.textContent = "✓ Copié"; setTimeout(function () { bt.textContent = o; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(fini, function () { prompt("Copiez :", t); });
      else prompt("Copiez :", t);
    });
    var cs = document.createElement("style");
    cs.textContent = ".cp-l{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0}.cp-l code{background:#fff;border:1px solid var(--trait);border-radius:6px;padding:2px 6px;word-break:break-all}"
      + ".cp-b{padding:2px 8px!important;font-size:12px!important;margin:0!important;width:auto!important}"
      + ".jauge{margin:10px 0 4px;height:10px;border-radius:999px;background:#ECE8DF;overflow:hidden}.jauge i{display:block;height:100%;width:0;background:#1F6B3A;border-radius:999px;transition:width .8s ease}"
      + ".jauge-t{font-size:13px;opacity:.85}.dns{margin-top:6px;padding:8px 10px;background:#fff;border:1px dashed var(--trait);border-radius:8px}";
    document.head.appendChild(cs);
  }

  var b = document.createElement("button"); b.dataset.onglet = "salles"; b.textContent = "Salles";
  var apres = nav.querySelector('button[data-onglet="agmairie"]');
  if (apres && apres.nextSibling) nav.insertBefore(b, apres.nextSibling); else nav.appendChild(b);
  main.insertAdjacentHTML("beforeend",
    '<section id="salles">'
    + '<div class="carte"><h2>🏛️ Salles des communes <button class="second" id="sal-recharger" type="button" title="Relit l’état des communes sur le serveur" style="float:right;padding:4px 10px;font-size:13px">Actualiser</button></h2>'
    + '<p class="petit">L\'appli de gestion des salles municipales (planning par salle, réservations, séances répétées, options). Un site par commune, comme l\'agenda. '
    + 'Ses couleurs sont celles de l\'agenda ; elles se règlent ici (carte « Réglages » en bas) ou dans l\'onglet Agenda mairie. Quand la commune a aussi l\'agenda, la liste des salles est la même dans les deux applis. '
    + '« Ouvrir 🔑 » ouvre l\'appli en gestionnaire avec le code administrateur commun. Pour la personne qui gère les salles : colonne <b>salles</b> de l\'onglet Releveurs de la commune = <code>gestion</code> (consultation : <code>oui</code>).</p>'
    + '<div class="msg" id="sal-msg"></div><div id="sal-liste" class="petit">—</div></div>'
    + '<div class="carte" id="sal-regl-carte"><h2>Réglages de l\'appli Salles</h2>'
    + '<div class="sal-aide"><b>Ce qui se règle ici, et ce qui reste dans l\'appli</b><br>Ici, la console : ce qui se décide au déploiement et engage la commune (apparence, règles des demandes en ligne, page à mettre sur le site). Choisissez « Toutes les communes » pour le modèle commun : chaque commune le reprend, sauf ce qu\'elle règle elle-même.<br>Dans l\'appli Salles, la gestionnaire garde son travail quotidien : les salles et leurs tarifs, l\'ouverture des demandes en ligne, les salles proposées, l\'e-mail d\'alerte, les e-mails au demandeur, les réservations.</div>'
    + '<label for="sal-choix"><b>Réglages de</b></label><select id="sal-choix"></select>'
    + '<div id="sal-regl"></div><div class="msg" id="sal-regl-msg"></div></div>'
    + '</section>');

  Array.prototype.forEach.call(nav.querySelectorAll("button"), function (x) {
    x.addEventListener("click", function () {
      if (x.dataset.onglet !== "salles") return;
      Array.prototype.forEach.call(nav.querySelectorAll("button"), function (y) { y.classList.toggle("actif", y === x); });
      Array.prototype.forEach.call(document.querySelectorAll("main > section"), function (s) { s.classList.toggle("actif", s.id === "salles"); });
      charger(false).then(function () { dessiner(); lireUrgences(); });
    });
  });

  function charger(force) {
    if (SA_CHARGE && !force) return SA_CHARGE;
    SA_CHARGE = api("salles-communes", {}).then(function (j) {
      SA = { communes: j.communes || [], derniere: j.derniere_version || "", defauts: j.defauts || {} };
      return SA;
    }).catch(function (er) {
      SA = { indisponible: /inconnu|unknown|not found|404|action|inattendue/i.test(er.message || "") ? "Le serveur n8n ne gère pas encore l'appli Salles : mettez à jour le workflow « PAV — agenda mairie »." : er.message, communes: [] };
      SA_CHARGE = null; return SA;
    }).then(function (r) { if (PAV.redessinerAgents) PAV.redessinerAgents(); if (PAV.redessinerAcces) PAV.redessinerAcces(); if (PAV.redessinerOffre) PAV.redessinerOffre(); return r; });
    return SA_CHARGE;
  }
  function sallesDe(com) { return (SA && SA.communes || []).filter(function (x) { return x.commune === com; })[0] || null; }
  /* Pour les autres onglets : adresse de l'appli Salles d'une commune, "" si pas en service, null si pas encore chargé. */
  PAV.sallesSite = function (com) {
    if (!SA) { charger(false); return null; }
    var a = sallesDe(com); if (!a || a.actif === "non" || !a.site) return "";
    return String(a.site).replace(/\/+$/, "");
  };
  /* Même chose, mais attend la lecture des communes Salles (couleurs de la commune). */
  PAV.sallesSiteSur = function (com) { return charger(false).then(function () { return PAV.sallesSite(com) || ""; }, function () { return ""; }); };
  /* Onglet Accès : lien qui ouvre l'appli Salles en gestionnaire (code administrateur commun) ; "" si pas en service, null si pas encore chargé. */
  PAV.sallesLien = function (com) {
    if (!SA) { charger(false); return null; }
    var a = sallesDe(com); return a && a.actif !== "non" && a.site ? lienAdmin(a) : "";
  };
  function communes() {
    return (PAV.communes ? PAV.communes() : []).slice().sort(function (a, b) { return String(a.nom || a.commune).localeCompare(String(b.nom || b.commune), "fr"); });
  }
  function dire(t, genre) { PAV.msg("sal-msg", t, genre); }
  function lienAdmin(a) {
    var code = PAV.codeCollecte ? PAV.codeCollecte() : "";
    return String(a.site || "").replace(/\/+$/, "") + "/" + (code ? "#code=" + encodeURIComponent(code) : "");
  }
  function adresseProposee(c) {
    var s = String(c.site || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return /^collecte\./.test(s) ? s.replace(/^collecte\./, "salles.") : "";
  }

  /* Mise en service : le serveur ne répond qu'à la fin (20 à 40 s) ; la jauge suit les étapes à leur durée habituelle. */
  var ETAPES = [[0, "Préparation et vérifications"], [8, "Onglets du classeur de la commune"], [20, "Création du dépôt GitHub"], [35, "Activation du site"],
    [48, "Configuration et icônes de la commune"], [72, "Enregistrement dans le registre des communes"], [84, "Lancement de la diffusion de l'appli"], [93, "Finalisation"]];
  function jauge(com) {
    var e = EN_COURS[com]; if (!e) return "";
    var pc = e.fini ? 100 : Math.min(95, Math.round((Date.now() - e.t0) / 400)), et = ETAPES.filter(function (x) { return x[0] <= pc; }).pop();
    return '<div class="jauge"><i style="width:' + pc + '%"></i></div><div class="jauge-t">' + pc + ' % — ' + esc(e.fini ? "Terminé" : et[1]) + '…</div>';
  }
  function suivre(com) {
    var t = setInterval(function () {
      var e = EN_COURS[com]; if (!e) return clearInterval(t);
      var l = document.querySelector('#sal-liste [data-com="' + com.replace(/"/g, '') + '"] .sal-jauge'); if (l) l.innerHTML = jauge(com);
      if (e.fini) clearInterval(t);
    }, 500);
  }
  function blocResultat(com, a) {
    var r = RESULTAT[com]; if (!r) return "";
    var dom = String(r.site || "").replace(/^https?:\/\//, "").replace(/\/.*$/, ""), perso = dom && !/github\.io$/.test(dom);
    return '<div class="agm-p"><b>' + (r.ok ? "✅ Appli Salles en service" : "⚠️ " + esc(r.motif)) + '</b>'
      + (r.ok ? '<p class="petit" style="margin:6px 0 2px">Adresse de l\'appli :</p>' + PAV.copiable(r.site + "/")
        + (perso ? '<div class="dns"><b>À faire chez l\'hébergeur du domaine</b> (sinon l\'adresse ne répond pas) : un enregistrement DNS<br>'
          + 'Sous-domaine : ' + PAV.copiable(dom.split(".")[0]) + '<br>Type : <code>CNAME</code><br>Cible : ' + PAV.copiable("pav-collecte.github.io.")
          + '<p class="petit" style="margin:6px 0 0">Le point final de la cible est demandé par OVH ; sans lui, OVH ajoute le domaine à la suite. Comptez ensuite de quelques minutes à une heure (propagation et certificat HTTPS).</p></div>' : '<p class="petit" style="margin:4px 0">Le site est en ligne d\'ici deux ou trois minutes.</p>')
        + (a && PAV.codeCollecte && PAV.codeCollecte() ? '<p class="petit" style="margin:6px 0 2px">Lien gestionnaire (code administrateur commun, ne pas diffuser) :</p>' + PAV.copiable(lienAdmin(a)) : '')
      : '')
      + '<button class="second" type="button" data-sal="fermer-res" title="Masque ce compte rendu" style="margin-top:8px">Fermer</button></div>';
  }

  /* Reprise Teamup : aperçu (rien n'est écrit) puis import. Le lien de partage en lecture seule et les
     correspondances agenda Teamup → salle sont gardés dans le classeur de la commune (onglet Salles_Import) :
     pour relancer, « Aperçu » puis « Importer » suffisent. Les réservations reprises ont un identifiant « tu-… » :
     une relance met à jour les mêmes lignes ; celles modifiées depuis dans l'appli ne sont plus touchées. */
  var TU = {};
  function auj() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function blocTeamup(com) {
    var t = TU[com], r = t.res;
    var h = '<div class="agm-p sal-tu"><b>📥 Reprise data Teamup</b>'
      + '<p class="petit" style="margin:4px 0">Lien de partage Teamup <b>en lecture seule</b> (Teamup → Paramètres → Partager → Ajouter un utilisateur → Lien). '
      + 'Il est gardé après la première reprise : laissez vide pour relancer avec le même.</p>'
      + '<label><b>Lien Teamup</b></label><input type="text" class="tu-lien" value="' + esc(t.lien || "") + '" placeholder="' + (r && r.dernier ? "lien gardé — laisser vide" : "https://teamup.com/ks…") + '" autocomplete="off">'
      + '<label><b>Reprendre à partir du</b> <span class="agm-def">— vide : même début que la reprise précédente (aujourd\'hui la première fois) ; date ancienne = historique compris</span></label><input type="date" class="tu-du" value="' + esc(t.du || (r && r.du) || "") + '" style="max-width:200px">';
    if (r) {
      h += '<p class="petit" style="margin:10px 0 4px">' + (r.apercu ? "👁 <b>Aperçu</b> (rien n'est encore écrit) : " : "✅ <b>Reprise faite</b> : ") + 'du ' + esc(String(r.du || "").split("-").reverse().join("/")) + ' au ' + esc(String(r.au || "").split("-").reverse().join("/")) + ' — ' + esc(r.resume) + ' · ' + r.total + ' réservations dont ' + r.series + ' séries.</p>'
        + (r.dernier && r.apercu ? '<p class="petit" style="margin:0 0 4px">Dernière reprise : ' + esc(r.dernier.replace("T", " ").replace(/\.\d+Z/, " UTC")) + '</p>' : '')
        + '<table class="tu-corr" style="width:100%;border-collapse:collapse;font-size:13px;margin:6px 0"><tr><th style="text-align:left">Agenda Teamup</th><th style="text-align:left">Salle de l\'appli (vide = ignorer)</th><th>Résa</th></tr>'
        + r.agendas.map(function (a) { return '<tr><td style="padding:3px 6px 3px 0">' + esc(a.teamup) + '</td><td><input type="text" list="tu-salles-' + esc(com) + '" data-tu-agenda="' + esc(a.teamup) + '" value="' + esc(t.corr && t.corr[a.teamup] !== undefined ? t.corr[a.teamup] : a.salle) + '" style="margin:0;padding:5px 8px">'
          + (a.nouvelle ? '<span class="petit" style="color:#9A5B00"> nouvelle salle</span>' : '') + '</td><td style="text-align:center">' + (a.n || "—") + '</td></tr>'; }).join("") + '</table>'
        + '<datalist id="tu-salles-' + esc(com) + '">' + (r.sallesExistantes || []).map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '</datalist>'
        + (r.sallesExistantes && r.sallesExistantes.length ? '<p class="petit" style="margin:2px 0">Salles déjà dans l\'appli : ' + esc(r.sallesExistantes.join(", ")) + '. Choisissez-en une dans la liste pour éviter un doublon.</p>' : '')
        + (r.sallesCreees.length ? '<p class="petit" style="margin:2px 0">Salles ' + (r.apercu ? "qui seront créées" : "créées") + ' (non louables par défaut, à compléter dans l\'appli) : ' + esc(r.sallesCreees.join(", ")) + '</p>' : '')
        + (r.conflits.length ? '<div class="petit" style="margin:6px 0;padding:6px 8px;background:#FFF4E5;border-radius:8px"><b>⚠️ ' + r.conflits.length + ' chevauchement(s) avec des réservations faites dans l\'appli</b> (les deux sont gardées) :<br>'
          + r.conflits.map(function (x) { return esc(x.date.split("-").reverse().join("/") + " · " + x.salle + " : Teamup " + x.teamup + " / appli " + x.appli); }).join("<br>") + '</div>' : '');
    }
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="second" type="button" data-sal="tu-apercu" title="Lit Teamup et montre ce qui serait importé, salle par salle, sans rien écrire"' + (t.enCours ? " disabled" : "") + '>👁 Aperçu</button>'
      + (r && r.apercu ? '<button class="principal" type="button" data-sal="tu-importer" title="Écrit les réservations Teamup dans l’appli Salles. Relançable : met à jour sans créer de doublon." style="width:auto;margin:0"' + (t.enCours ? " disabled" : "") + '>📥 Importer ' + r.total + ' réservations</button>' : '')
      + (t.enCours ? '<span class="petit">' + esc(t.enCours) + '</span>' : '') + '</div>'
      + '<p class="petit" style="margin:8px 0 0">Les réservations reprises modifiées ensuite dans l\'appli ne sont plus écrasées par une relance ; celles supprimées dans Teamup sont retirées.</p></div>';
    return h;
  }
  function lancerTeamup(com, ligne, ecrire) {
    var t = TU[com], z = ligne.querySelector(".sal-tu");
    t.lien = z.querySelector(".tu-lien").value.trim(); t.du = z.querySelector(".tu-du").value || "";
    var corr = t.corr || null;
    Array.prototype.forEach.call(z.querySelectorAll("[data-tu-agenda]"), function (i) { corr = corr || {}; corr[i.dataset.tuAgenda] = i.value.trim(); });
    t.corr = corr; t.enCours = ecrire ? "Import en cours (jusqu'à une minute)…" : "Lecture de Teamup…"; dire(""); dessiner();
    var o = { commune: com, ecrire: !!ecrire }; if (t.du) o.du = t.du; if (t.lien) o.lien = t.lien; if (corr) o.correspondances = corr;
    api("salles-import-teamup", o).then(function (j) {
      t.res = j; if (ecrire) t.lien = "";
      dire(ecrire ? "Reprise Teamup faite : " + j.resume + "." : "Aperçu prêt : vérifiez les salles puis « Importer ».", "ok");
    }).catch(function (er) { dire(er.message, "ko"); }).then(function () { t.enCours = ""; dessiner(); });
  }

  function dessiner() {
    var box = $("sal-liste"); if (!box || !SA) return;
    if (SA.indisponible) dire(SA.indisponible, "ko");
    var l = communes();
    if (!l.length) { box.innerHTML = "Aucune commune."; return; }
    var retard = SA.communes.filter(function (a) { return a.actif !== "non" && SA.derniere && a.version && a.version !== SA.derniere; });
    var h = SA.derniere ? '<p class="petit" style="margin:2px 0 6px">Dernière version de l\'appli : <b>' + esc(SA.derniere) + '</b>'
      + (retard.length ? ' · <button class="second" type="button" data-sal="maj-tout" title="Installe la dernière version du moteur Salles dans toutes les communes en retard (données inchangées)" style="padding:4px 10px;font-size:13px">Mettre à jour ' + (retard.length > 1 ? "les " + retard.length + " communes en retard" : "la commune en retard") + '</button>' : '') + '</p>' : '';
    l.forEach(function (c) {
      var a = sallesDe(c.commune), dep = a && a.actif !== "non";
      var badge = !dep ? '<span class="agm-badge agm-non">Pas en service</span>'
        : (SA.derniere && a.version && a.version !== SA.derniere ? '<span class="agm-badge agm-maj">' + esc(a.version) + ' → ' + esc(SA.derniere) + '</span>' : '<span class="agm-badge agm-ok">En service' + (a.version ? " · " + esc(a.version) : "") + '</span>');
      var ad = adresseProposee(c);
      h += '<div class="agm-l" data-com="' + esc(c.commune) + '"><div style="min-width:0"><b>' + esc(c.nom || c.commune) + '</b>' + badge
        + '<span class="agm-s">' + (dep ? esc(String(a.site || "").replace(/^https?:\/\//, "")) + (a.titre ? " · " + esc(a.titre) : "") : "Pas d'appli Salles pour cette commune") + '</span>'
        + (dep ? '<span style="display:block;margin-top:2px">' + PAV.copiable(String(a.site || "").replace(/\/+$/, "") + "/") + '</span>' : '') + '</div>'
        + '<div class="agm-bt">'
        + (dep ? '<a href="' + esc(lienAdmin(a)) + '" target="_blank" rel="noopener">🏛️ Ouvrir' + (PAV.codeCollecte && PAV.codeCollecte() ? " 🔑" : "") + '</a>'
          + (SA.derniere && a.version !== SA.derniere ? '<button class="second" type="button" data-sal="maj" title="Installe la dernière version du moteur Salles sur le site de cette commune (données inchangées)">Mettre à jour</button>' : '')
          + (PAV.codeCollecte && PAV.codeCollecte() ? '<button class="second" type="button" data-sal="urg" title="Mode urgence (piratage) : l’appli Salles de la commune passe en lecture seule, demandes en ligne suspendues. Indépendant de l’appli." style="' + (URG[c.commune] === true ? 'background:#b00020;color:#fff' : 'color:#b00020') + '">' + (URG[c.commune] === true ? (URG_CONF[c.commune] ? "Confirmer : lever l'urgence" : "🚨 Urgence ACTIVE · lever") : URG_CONF[c.commune] ? "Confirmer : lecture seule" : "🚨 Mode urgence") + '</button>' : '')
          + '<button class="second" type="button" data-sal="tu" title="Reprend les réservations d\'un calendrier Teamup (relançable : met à jour sans doublon)">' + (TU[c.commune] ? "Fermer la reprise Teamup" : "📥 Reprise data Teamup") + '</button>'
          + '<button class="second" type="button" data-sal="retirer" style="color:var(--ko)" title="Met l\'appli Salles de la commune hors service : le site est coupé, plus de mises à jour, les codes sont refusés. Rien n\'est effacé ; « Mettre en service » la remet en route avec ses salles et réservations.">Retirer</button>'
          : '<button class="second" type="button" data-sal="dep" title="Ouvre le formulaire de mise en service de l’appli Salles pour cette commune"' + (SA.indisponible ? " disabled" : "") + '>' + (OUVERT[c.commune] ? "Fermer" : "Mettre en service") + '</button>')
        + '</div>'
        + (OUVERT[c.commune] && !dep ? '<div class="agm-p"><b>Mettre en service l\'appli Salles de ' + esc(c.nom || c.commune) + '</b>'
          + '<p class="petit" style="margin:4px 0">Crée le site <code>pav-collecte/salles-' + esc(c.commune) + '</code>, et dans le classeur de la commune les onglets Agenda_Salles (si l\'agenda ne l\'a pas déjà) et Salles_Reservations, et la colonne « salles » de Releveurs.</p>'
          + '<label><b>Adresse du site</b> <span class="agm-def">— vide : adresse provisoire pav-collecte.github.io/salles-' + esc(c.commune) + '</span></label>'
          + '<input type="text" class="sal-adresse" value="' + esc(ad) + '" placeholder="salles.mairie-' + esc(c.commune) + '.fr">'
          + (ad ? '<p class="petit" style="margin:4px 0">Il faudra un enregistrement DNS chez l\'hébergeur du domaine : sous-domaine ' + PAV.copiable(ad.split(".")[0]) + ', type CNAME, cible ' + PAV.copiable("pav-collecte.github.io.") + '</p>' : '')
          + '<label><b>Titre affiché</b></label><input type="text" class="sal-titre" value="Salles — ' + esc(c.nom || c.commune) + '">'
          + '<button class="principal" type="button" data-sal="dep-ok" title="Crée le site de la commune, ses onglets dans le classeur et la colonne « salles » des agents. Compter une à deux minutes." style="margin-top:10px"' + (EN_COURS[c.commune] ? " disabled" : "") + '>' + (EN_COURS[c.commune] ? "Mise en service en cours…" : "Mettre en service") + '</button>'
          + '<div class="sal-jauge">' + jauge(c.commune) + '</div></div>' : '')
        + blocResultat(c.commune, a)
        + (dep && TU[c.commune] ? blocTeamup(c.commune) : '')
        + '</div>';
    });
    box.innerHTML = h;
    dessinerReglages();
  }

  /* ── Réglages (onglet Agenda_Parametres de la commune, Agenda_Defauts pour les réglages communs) ── */
  var REG_SA = [
    { sec: "🎨 Apparence et planning", aide: "Valeurs à l'ouverture de l'appli Salles. Chaque personne peut ensuite changer la vue et l'affichage sur son appareil (menu ☰). Les couleurs sont celles de l'agenda quand la commune a les deux applis." },
    { k: "couleur", lib: "Couleur principale (boutons, éléments mis en avant)", type: "couleur", defaut: "#1F3A2E", aide: "Boutons, onglet actif et éléments mis en avant dans l'appli Salles. C'est aussi la couleur de la page de demande en ligne. Quand la commune a l'agenda, la même couleur s'applique aux deux applis." },
    { k: "couleur_cadre", lib: "Couleur du pourtour de l'appli (barres du téléphone et de la fenêtre)", type: "couleur", defaut: "#E8B000", aide: "Couleur de la barre du haut du téléphone et du bord de la fenêtre quand l'appli est installée. Elle aide à reconnaître l'appli de la commune." },
    { k: "salles_vue_bureau", lib: "Vue à l'ouverture sur ordinateur", type: "choix", opts: [["jour", "Jour"], ["semaine", "Semaine"], ["mois", "Mois"]], aide: "Ce que voit la gestionnaire en ouvrant l'appli sur un ordinateur. Chacun peut changer de vue ensuite ; son choix est gardé sur son appareil." },
    { k: "salles_vue_mobile", lib: "Vue à l'ouverture sur téléphone", type: "choix", opts: [["jour", "Jour"], ["semaine", "Semaine"], ["mois", "Mois"]], aide: "Même chose sur téléphone. « Jour » est le plus lisible sur un petit écran." },
    { k: "salles_affichage", lib: "Affichage du planning", type: "choix", opts: [["colonnes", "Une colonne par salle"], ["chevauchement", "Salles ensemble (chevauchement)"]], aide: "Une colonne par salle : on voit d'un coup d'œil quelle salle est libre. Salles ensemble : toutes les réservations sur une même colonne, plus compact quand il y a peu de salles." },
    { k: "salles_heure_debut", lib: "Heure proposée pour une nouvelle réservation", type: "heure", aide: "Heure déjà remplie quand on crée une réservation. Elle se change à chaque fois." },
    { k: "salles_duree_min", lib: "Durée proposée (minutes)", type: "nombre", aide: "Durée déjà remplie pour une nouvelle réservation, par exemple 120 = 2 heures." },
    { sec: "🌐 Demandes de réservation en ligne", aide: "Une page publique, sans code, où les habitants et associations demandent une salle. La demande arrive dans l'appli Salles, où la gestionnaire l'accepte ou la refuse ; le demandeur reçoit la réponse par e-mail.<br>Ici, les règles fixées par la mairie. <b>Restent dans l'appli Salles</b> (travail de la gestionnaire) : l'ouverture des demandes, les salles proposées, l'e-mail d'alerte et le texte des e-mails envoyés au demandeur." },
    { k: "salles_demande_calendrier", lib: "Montrer au public le calendrier des créneaux déjà pris", type: "ouinon", defaut: "oui", aide: "Oui : les créneaux pris s'affichent sans aucun nom (rouge = réservé, orange = demande en cours). Non : le demandeur propose un horaire et la mairie lui dit s'il est libre ; rien de l'occupation des salles n'est visible du public." },
    { k: "salles_demande_verifier", lib: "Vérifier la disponibilité quand le demandeur envoie", type: "ouinon", defaut: "oui", aide: "Oui : si le créneau est déjà pris, le demandeur en est averti tout de suite et choisit un autre horaire. Non : la demande part toujours, le demandeur ne sait pas si la salle est libre ; la gestionnaire voit la demande marquée « ⛔ Créneau déjà pris » et la refuse en proposant une autre date, ou déplace l'autre réservation. À choisir avec le calendrier masqué si la commune ne veut rien dévoiler de l'occupation des salles." },
    { k: "salles_demande_delai", lib: "Délai minimum avant la date (jours)", type: "nombre", min: 0, max: 180, pas: 1, defaut: "7", aide: "Le temps de traiter la demande et de préparer la convention. 0 : la veille pour le lendemain." },
    { k: "salles_demande_horizon", lib: "Demandes possibles jusqu'à (mois)", type: "nombre", min: 1, max: 24, pas: 1, defaut: "12", aide: "Au-delà, le calendrier de la page est fermé. Exemple : 12 = un an à l'avance au plus." },
    { k: "salles_demande_association", lib: "Demander l'association ou l'organisme", type: "ouinon", defaut: "oui", aide: "Oui : le formulaire propose un champ facultatif « Association ou organisme ». S'il est rempli, c'est ce nom qui apparaît sur la réservation dans le planning (sinon le nom de la personne), et la fiche contact créée à l'acceptation est de type association. Non : seul le nom de la personne est demandé, utile si les salles sont réservées aux particuliers." },
    { k: "salles_demande_personnes", lib: "Demander le nombre de personnes", type: "ouinon", defaut: "oui", aide: "Le nombre est contrôlé avec la capacité de la salle (fiche de la salle dans l'appli)." },
    { k: "salles_demande_reglement", lib: "Lien du règlement des salles (facultatif)", type: "lien", aide: "Le plus simple : la gestionnaire dépose le PDF du règlement dans l'appli Salles (⚙️ Paramètres → Documents) ; il est alors mis en ligne et utilisé partout (page de demande, e-mail d'acceptation, dépôt des pièces, convention), et il passe avant ce lien. Ce lien ne sert que si aucun PDF n'est déposé (règlement publié sur le site de la commune, par exemple). Rempli ou PDF déposé : le demandeur doit cocher « J'ai lu le règlement ». Aucun des deux : pas de case." },
    { k: "salles_demande_accueil", lib: "Message d'accueil en haut de la page", type: "zone", aide: "Par exemple : « Les salles sont prêtées aux associations de la commune. Pour un mariage, appelez la mairie. »" },
    { sec: "📄 Logo et modèles de documents", aide: "<b>Ici, ce qui se règle à l'installation</b> : le logo de la commune (fiche de chaque commune) et les modèles de départ communs à toutes les communes (convention type, pièces à fournir).<br><b>Dans l'appli Salles</b>, la mairie adapte ensuite sa convention et sa liste de pièces, et dépose son règlement en PDF : ce sont des documents vivants qu'elle met à jour elle-même. Tant qu'elle n'a rien modifié, l'appli reprend le modèle d'ici." },
    { k: "logo_commune", lib: "Logo de la commune", type: "logo", seul: "commune", aide: "En-tête des e-mails, des états des lieux et des conventions, et des pages publiques (demande, dépôt des pièces). Image PNG, JPEG ou WebP ; elle est réduite automatiquement. Il remplace le logo choisi autrefois dans l'appli (réglages de l'état des lieux)." },
    { k: "salles_modele_convention", lib: "Convention type (modèle de départ)", type: "modconv", seul: "commun", aide: "Proposée à chaque commune tant qu'elle n'a pas écrit la sienne dans l'appli (⚙️ Paramètres → Modèle de convention ; son bouton « Revenir au modèle de départ » reprend ce modèle). Mots remplacés : {commune} {salle} {lieu} {capacite} {date} {debut} {fin} {horaires} {objet} {demandeur} {contact} {adresse} {telephone} {email} {tarif} {options} {caution} {reglement} {aujourdhui}." },
    { k: "salles_modele_pieces", lib: "Pièces à fournir (liste de départ)", type: "modpieces", seul: "commun", aide: "Proposée à chaque commune tant qu'elle n'a pas réglé sa liste dans l'appli (⚙️ Paramètres → Pièces à fournir). Pour chaque pièce : les types de demandeurs concernés et le délai (jours avant la réservation)." }
  ];
  var CONV_ORIGINE = {
    titre: "Convention de mise à disposition d'une salle municipale",
    parties: "Entre la commune de {commune}, représentée par son maire ou son représentant, ci-après « la commune »,\net {demandeur}, représenté(e) par {contact}, domicilié(e) {adresse}, téléphone {telephone}, e-mail {email}, ci-après « l'utilisateur »,\nil est convenu ce qui suit.",
    articles: [
      { titre: "Objet", texte: "La commune met à la disposition de l'utilisateur la salle « {salle} » ({lieu}) le {date}, de {debut} à {fin}, pour l'usage suivant : {objet}." },
      { titre: "Capacité et usage", texte: "L'utilisateur s'engage à ne pas dépasser la capacité de la salle ({capacite}) et à l'utiliser uniquement pour l'usage prévu. La sous-location ou le prêt à un tiers sont interdits." },
      { titre: "Conditions financières", texte: "Le montant de la mise à disposition est de : {tarif}.\nOptions retenues : {options}.\nUne caution de {caution} est remise à la commune. Elle est rendue après l'état des lieux de sortie, déduction faite des éventuels dégâts, frais de nettoyage ou pertes de clés." },
      { titre: "Clés et état des lieux", texte: "Les clés sont remises après un état des lieux d'entrée établi contradictoirement. Un état des lieux de sortie est établi au retour des clés. L'utilisateur signale sans délai tout dommage constaté." },
      { titre: "Assurance", texte: "L'utilisateur fournit une attestation d'assurance responsabilité civile couvrant les risques liés à l'utilisation de la salle pendant toute la durée de la mise à disposition." },
      { titre: "Règlement intérieur", texte: "L'utilisateur déclare avoir pris connaissance de {reglement} et s'engage à le respecter, ainsi que les personnes qu'il accueille." },
      { titre: "Sécurité", texte: "L'utilisateur prend connaissance des consignes de sécurité et des issues de secours, qu'il laisse dégagées. Il est interdit de fumer et de vapoter dans la salle, d'utiliser des appareils à flamme ou de modifier les installations électriques." },
      { titre: "Tranquillité du voisinage", texte: "L'utilisateur veille à la tranquillité du voisinage, en particulier en soirée : musique modérée, portes et fenêtres fermées, départ dans le calme. Il respecte les arrêtés municipaux en vigueur." },
      { titre: "Rangement et propreté", texte: "La salle, le mobilier et le matériel sont rendus rangés et propres. Les déchets sont triés et déposés aux endroits prévus." },
      { titre: "Responsabilité", texte: "L'utilisateur est responsable des dommages causés aux locaux, au mobilier et au matériel pendant la mise à disposition. La commune n'est pas responsable des vols ou pertes d'objets appartenant à l'utilisateur ou à ses invités." },
      { titre: "Annulation", texte: "L'utilisateur prévient la commune au plus tôt en cas d'annulation. La commune peut retirer la mise à disposition en cas de force majeure, de nécessité de service ou de non-respect de la présente convention." },
      { titre: "Litiges", texte: "En cas de désaccord, les parties recherchent d'abord une solution amiable. À défaut, le litige est porté devant la juridiction compétente." },
    ],
    final: "Fait en deux exemplaires à {commune}, le {aujourdhui}.",
  };
  var TOUS_SA = ["association", "particulier", "entreprise", "ecole", "autre"];
  var PIECES_ORIGINE = [
    { id: "convention", nom: "Convention signée", types: TOUS_SA, delai: 15 },
    { id: "assurance", nom: "Attestation d'assurance", types: TOUS_SA, delai: 15 },
    { id: "caution", nom: "Chèque de caution", types: ["particulier", "entreprise"], delai: 7 },
    { id: "reglement", nom: "Règlement de la location", types: ["particulier"], delai: 7 }
  ];
  var TYPES_SA = [["association", "Association"], ["particulier", "Particulier"], ["entreprise", "Entreprise"], ["ecole", "École"], ["service", "Service municipal"], ["autre", "Autre"]];
  function lireJ(v, d) { try { var o = JSON.parse(v || ""); return o == null ? d : o; } catch (e) { return d; } }
  function idPiece(nom, pris) { var b = String(nom || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "piece", id = b, n = 2; while (pris[id]) id = b + "-" + (n++); pris[id] = 1; return id; }
  /* Éditeurs des modèles (convention, pièces) : le JSON est gardé dans un champ caché data-k, vide = modèle d'origine. */
  function edConv(val) {
    var m = lireJ(val, null); if (!m || !m.articles) m = CONV_ORIGINE;
    return '<div class="sal-ed" data-ed="conv"><label class="petit">Titre</label><input type="text" data-mc="titre" maxlength="150" value="' + esc(m.titre) + '">'
      + '<label class="petit">Parties (en tête)</label><textarea data-mc="parties" rows="3" maxlength="2000">' + esc(m.parties) + '</textarea>'
      + m.articles.map(function (a, i) { return '<div class="sal-art"><div style="display:flex;gap:6px;align-items:center"><b class="petit">Article ' + (i + 1) + '</b><input type="text" data-ma="' + i + '" data-mt="titre" maxlength="120" value="' + esc(a.titre) + '" style="flex:1;margin:0">'
        + (i ? '<button type="button" class="second" data-mup="' + i + '" title="Monter cet article" style="padding:4px 8px">↑</button>' : '') + '<button type="button" class="second" data-mdel="' + i + '" title="Retirer cet article" style="padding:4px 8px">✕</button></div>'
        + '<textarea data-ma="' + i + '" data-mt="texte" rows="2" maxlength="3000">' + esc(a.texte) + '</textarea></div>'; }).join("")
      + '<button type="button" class="second" data-madd="conv" title="Ajouter un article à la fin">+ Ajouter un article</button>'
      + '<label class="petit">Mention finale</label><textarea data-mc="final" rows="2" maxlength="1500">' + esc(m.final) + '</textarea>'
      + '<button type="button" class="second" data-morig="conv" title="Revenir au texte livré avec l\'appli" style="margin-top:6px">Remettre le modèle d\'origine</button></div>';
  }
  function edPieces(val) {
    var l = lireJ(val, null); if (!Array.isArray(l) || !l.length) l = PIECES_ORIGINE;
    return '<div class="sal-ed" data-ed="pieces">' + l.map(function (p, i) {
      return '<div class="sal-art" data-pi="' + i + '" data-pid="' + esc(p.id) + '"><div style="display:flex;gap:6px;align-items:center"><input type="text" data-pn maxlength="80" value="' + esc(p.nom) + '" placeholder="Nom de la pièce" style="flex:1;margin:0">'
        + '<label class="petit" style="display:flex;gap:4px;align-items:center;margin:0;white-space:nowrap" title="Jours avant la réservation">délai <input type="number" data-pd min="0" max="365" value="' + esc(p.delai || 0) + '" style="width:70px;margin:0"> j</label>'
        + '<button type="button" class="second" data-pdel="' + i + '" title="Retirer cette pièce" style="padding:4px 8px">✕</button></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px">' + TYPES_SA.map(function (t) { return '<label class="petit" style="display:flex;gap:4px;align-items:center;margin:0"><input type="checkbox" data-pt="' + t[0] + '"' + ((p.types || []).indexOf(t[0]) >= 0 ? " checked" : "") + ' style="width:16px;height:16px;margin:0"> ' + t[1] + '</label>'; }).join("") + '</div></div>';
    }).join("") + '<button type="button" class="second" data-madd="pieces" title="Ajouter une pièce à fournir">+ Ajouter une pièce</button> '
      + '<button type="button" class="second" data-morig="pieces" title="Revenir à la liste livrée avec l\'appli">Remettre la liste d\'origine</button></div>';
  }
  function lireConv(ed) {
    var m = { titre: ed.querySelector('[data-mc="titre"]').value.trim(), parties: ed.querySelector('[data-mc="parties"]').value.trim(), final: ed.querySelector('[data-mc="final"]').value.trim(), articles: [] };
    ed.querySelectorAll('input[data-mt="titre"]').forEach(function (t) { var i = t.dataset.ma, x = ed.querySelector('textarea[data-ma="' + i + '"]'); m.articles.push({ titre: t.value.trim(), texte: x ? x.value.trim() : "" }); });
    m.articles = m.articles.filter(function (a) { return a.titre || a.texte; });
    return m;
  }
  function lirePieces(ed) {
    var pris = {}, l = [];
    ed.querySelectorAll("[data-pi]").forEach(function (r) { var nom = r.querySelector("[data-pn]").value.trim(); if (!nom) return;
      var id = r.dataset.pid && !pris[r.dataset.pid] ? (pris[r.dataset.pid] = 1, r.dataset.pid) : idPiece(nom, pris);
      l.push({ id: id, nom: nom, types: [].slice.call(r.querySelectorAll("[data-pt]:checked")).map(function (c) { return c.dataset.pt; }), delai: Math.max(0, Math.min(365, Math.round(Number(r.querySelector("[data-pd]").value) || 0))) }); });
    return l;
  }
  /* Champ caché du modèle : vide s'il est identique à l'origine (la commune suit alors l'appli si le texte d'origine évolue). */
  function syncModele(ed) {
    var cache = ed.parentNode.querySelector("input[data-k]"); if (!cache) return;
    var v = ed.dataset.ed === "conv" ? lireConv(ed) : lirePieces(ed), orig = ed.dataset.ed === "conv" ? CONV_ORIGINE : PIECES_ORIGINE;
    cache.value = JSON.stringify(v) === JSON.stringify(orig) ? "" : JSON.stringify(v);
  }
  /* Recherche du logo (comme la console Collecte) : logo déjà utilisé par l'appli Collecte de la commune, puis logo et
     blason trouvés sur Wikidata (code INSEE) avec leurs images Wikimedia Commons. L'administrateur choisit. */
  function logosCommune(c) {
    var l = [], dep = String(c.depot || "");
    if (/^pav-collecte\/[a-z0-9._-]+$/i.test(dep)) l.push({ titre: "Logo de l'appli Collecte", url: "https://raw.githubusercontent.com/" + dep + "/main/logo.png" });
    var verif = Promise.all(l.map(function (x) { return fetch(x.url, { method: "HEAD" }).then(function (r) { return r.ok ? x : null; }).catch(function () { return null; }); }));
    var wd = fetch("https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(c.nom || c.commune) + "&fields=code&boost=population&limit=1")
      .then(function (r) { return r.json(); }).then(function (g) {
        if (!g.length) return [];
        var q = 'SELECT ?logo ?blason WHERE { ?x wdt:P374 "' + g[0].code + '". OPTIONAL { ?x wdt:P154 ?logo } OPTIONAL { ?x wdt:P94 ?blason } }';
        return fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) {
          var vus = {}, f = [];
          ((j.results && j.results.bindings) || []).forEach(function (b) { [["logo", "Logo"], ["blason", "Blason"]].forEach(function (k) { if (!b[k[0]]) return; var n = decodeURIComponent(b[k[0]].value.split("/").pop()); if (!vus[n]) { vus[n] = 1; f.push({ titre: k[1] + " (Wikimedia Commons)", fichier: n }); } }); });
          return Promise.all(f.map(function (x) {
            return fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=512&titles=" + encodeURIComponent("File:" + x.fichier))
              .then(function (r) { return r.json(); }).then(function (jj) { var p = Object.values(jj.query.pages)[0]; x.url = p.imageinfo && p.imageinfo[0].thumburl; return x; }).catch(function () { return x; });
          }));
        });
      }).catch(function () { return []; });
    return Promise.all([verif, wd]).then(function (r) { return r[0].concat(r[1]).filter(function (x) { return x && x.url; }); });
  }
  function poserLogo(bloc, d) {
    var k = bloc.querySelector("input[data-k]").dataset.k, p = CHAMPS_SA.filter(function (x) { return x.k === k; })[0];
    bloc.outerHTML = champSa(p, d, false).replace(/^[\s\S]*?(<div class="sal-logo">)/, "$1");
  }
  /* Logo : réduit à 360 × 180 au plus et à moins de 40 000 caractères (PNG, sinon JPEG sur fond blanc). */
  function logoReduit(fichier) {
    return new Promise(function (ok, ko) {
      var u = URL.createObjectURL(fichier), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 360 / im.width, 180 / im.height), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        var g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height); var d = c.toDataURL("image/png");
        if (d.length > 40000) { var c2 = document.createElement("canvas"); c2.width = c.width; c2.height = c.height; var g2 = c2.getContext("2d"); g2.fillStyle = "#fff"; g2.fillRect(0, 0, c2.width, c2.height); g2.drawImage(c, 0, 0);
          for (var q = 0.85; q >= 0.4 && d.length > 40000; q -= 0.15) d = c2.toDataURL("image/jpeg", q); }
        URL.revokeObjectURL(u); if (d.length > 40000) ko(new Error("Logo trop détaillé : choisissez une image plus simple.")); else ok(d);
      };
      im.onerror = function () { URL.revokeObjectURL(u); ko(new Error("Image illisible.")); }; im.src = u;
    });
  }
  var CHAMPS_SA = REG_SA.filter(function (p) { return p.k; });
  var REGL_SA = "*";
  function defSa(k) { var p = CHAMPS_SA.filter(function (x) { return x.k === k; })[0], v = (SA && SA.defauts || {})[k]; return v != null && v !== "" ? String(v) : (p && p.defaut) || ""; }
  function libVal(p, v) { var o = (p.opts || []).filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : v; }
  function champSa(p, val, communs) {
    if (p.sec) return '<h3 style="margin:22px 0 6px;padding-top:12px;border-top:1px solid var(--trait);font-size:16px">' + esc(p.sec) + '</h3>' + (p.aide ? '<div class="sal-aide">' + p.aide + '</div>' : '');
    var v = val == null ? "" : String(val), def = defSa(p.k);
    var aide = p.aide ? '<p class="petit" style="margin:2px 0 4px;opacity:.8">' + esc(p.aide) + '</p>' : '';
    if (p.seul && (p.seul === "commun") !== !!communs) return "";
    if (p.type === "logo") return '<label><b>' + esc(p.lib) + '</b></label>' + aide + '<div class="sal-logo"><input type="hidden" data-k="' + p.k + '" value="' + esc(v) + '">'
      + (v ? '<img src="' + esc(v) + '" alt="Logo" style="max-height:70px;max-width:200px;background:#fff;border:1px solid var(--trait);border-radius:8px;padding:4px">' : '<span class="petit">Aucun logo.</span>')
      + ' <label class="second" style="display:inline-block;cursor:pointer;padding:6px 10px;border-radius:8px" title="Choisir l\'image du logo (PNG, JPEG ou WebP)">🖼️ ' + (v ? "Changer" : "Choisir une image") + '<input type="file" data-logof accept="image/png,image/jpeg,image/webp" hidden></label>'
      + (v ? ' <button type="button" class="second" data-logox title="Ne plus utiliser de logo pour cette commune">Retirer</button>' : '')
      + ' <button type="button" class="second" data-logoq title="Chercher le logo et le blason de la commune (Wikidata, Wikimedia Commons) et le logo déjà utilisé par l\'appli Collecte">🔎 Chercher le logo</button>'
      + '<div class="sal-gal" style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px"></div></div>';
    if (p.type === "modconv" || p.type === "modpieces") return '<label><b>' + esc(p.lib) + '</b>' + (v ? '' : ' <span class="agm-def">— modèle d\'origine de l\'appli</span>') + '</label>' + aide
      + '<div><input type="hidden" data-k="' + p.k + '" value="' + esc(v) + '">' + (p.type === "modconv" ? edConv(v) : edPieces(v)) + '</div>';
    if (p.type === "ouinon") return champSa({ k: p.k, lib: p.lib, aide: p.aide, type: "choix", opts: [["oui", "Oui"], ["non", "Non"]] }, val, communs);
    if (p.type === "lien" || p.type === "zone") {
      var libz = '<label><b>' + esc(p.lib) + '</b>' + (communs ? '' : ' <span class="agm-def">— commun : ' + esc(def || "vide") + '</span>') + '</label>' + aide;
      var ph = communs ? "" : (def ? "Vide : valeur commune" : "");
      return libz + (p.type === "zone" ? '<textarea data-k="' + p.k + '" rows="3" maxlength="1500" placeholder="' + esc(ph) + '">' + esc(v) + '</textarea>'
        : '<input type="text" inputmode="url" data-k="' + p.k + '" maxlength="300" value="' + esc(v) + '" placeholder="' + esc(ph || "https://…") + '">');
    }
    var lib = '<label><b>' + esc(p.lib) + '</b>' + (communs ? '' : ' <span class="agm-def">— par défaut : ' + esc(def ? libVal(p, def) : "—") + '</span>') + '</label>';
    if (p.type === "choix") return lib + aide + '<select data-k="' + p.k + '">' + (communs ? "" : '<option value="">Par défaut</option>') + p.opts.map(function (o) { return '<option value="' + o[0] + '"' + ((v || (communs ? def : "")) === o[0] ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>';
    if (p.type === "couleur") { var dv = /^#[0-9a-f]{6}$/i.test(def) ? def : p.defaut;
      return lib + aide + '<div style="display:flex;gap:10px;align-items:center">' + (communs ? "" : '<label style="display:flex;gap:6px;align-items:center;margin:0;font-size:14px"><input type="checkbox" data-kdef="' + p.k + '"' + (v ? "" : " checked") + ' style="width:18px;height:18px"> Par défaut</label>')
        + '<input type="color" data-k="' + p.k + '" value="' + esc(/^#[0-9a-f]{6}$/i.test(v) ? v : dv) + '" style="width:64px;height:40px;padding:2px;margin:0"></div>'; }
    return lib + aide + '<input type="' + (p.type === "heure" ? "time" : "number") + '" data-k="' + p.k + '" value="' + esc(v || (communs ? def : "")) + '"' + (p.type === "nombre" ? ' min="' + (p.min != null ? p.min : 15) + '" step="' + (p.pas || 15) + '"' + (p.max ? ' max="' + p.max + '"' : '') : "") + (communs ? "" : ' placeholder="' + esc(def) + '"') + '>';
  }
  function lireRegSa(box, communs) {
    var par = {};
    CHAMPS_SA.forEach(function (p) {
      var el = box.querySelector('[data-k="' + p.k + '"]'); if (!el) return;
      var d = box.querySelector('[data-kdef="' + p.k + '"]');
      par[p.k] = d && d.checked ? "" : el.value.trim();
    });
    return par;
  }
  /* Page publique de demande de la commune : lien, code à coller sur le site, QR code. */
  function blocPageDemande(c, a) {
    var site = String(a.site || "").replace(/\/+$/, ""); if (!site) return "";
    var lien = site + "/demande.html";
    var integ = '<iframe src="' + lien + '?integre" title="Demande de réservation de salle" style="width:100%;min-height:900px;border:0" loading="lazy"></iframe>\n<script>addEventListener("message",function(e){if(e.data&&e.data.pavSallesHauteur)document.querySelectorAll(\'iframe[src^="' + lien + '"]\').forEach(function(f){f.style.height=e.data.pavSallesHauteur+"px"})})</' + 'script>';
    return '<h3 style="margin:22px 0 6px;padding-top:12px;border-top:1px solid var(--trait);font-size:16px">🔗 Mettre la page sur le site de ' + esc(c.nom || c.commune) + '</h3>'
      + '<div class="sal-aide">Trois façons, au choix : <b>un lien</b> (bouton « Réserver une salle » sur le site), <b>la page intégrée</b> dans une page du site (bloc HTML, la hauteur s\'ajuste toute seule), ou <b>le QR code</b> à afficher en mairie ou dans les salles. La page reste fermée tant que la gestionnaire n\'a pas ouvert les demandes dans l\'appli Salles.</div>'
      + '<label><b>Adresse de la page</b></label><p style="margin:4px 0">' + PAV.copiable(lien) + ' <a href="' + esc(lien) + '" target="_blank" rel="noopener">Ouvrir</a></p>'
      + '<label><b>Code à coller dans une page du site (bloc HTML)</b></label><p style="margin:4px 0">' + PAV.copiable(integ) + '</p>'
      + '<label><b>QR code, partage et affiche</b></label><div class="sal-diff" style="margin-top:6px"><svg class="sal-qr" role="img" aria-label="QR code de la page de demande" style="width:150px;height:150px;background:#fff;border-radius:10px;padding:6px;border:1px solid var(--trait)"></svg></div>'
      + '<p class="petit">La gestionnaire retrouve le même bloc dans l\'appli Salles (⚙️ Paramètres → Demandes en ligne → « Faire connaître la page »).</p>';
  }
  function dessinerReglages() {
    var sel = $("sal-choix"), box = $("sal-regl"); if (!sel || !box || !SA) return;
    var dep = communes().filter(function (c) { var a = sallesDe(c.commune); return a && a.actif !== "non"; });
    if (REGL_SA !== "*" && !dep.some(function (c) { return c.commune === REGL_SA; })) REGL_SA = "*";
    sel.innerHTML = '<option value="*">Toutes les communes (réglages communs)</option>'
      + (dep.length ? '<optgroup label="Appli Salles en service">' + dep.map(function (c) { return '<option value="' + esc(c.commune) + '">' + esc(c.nom || c.commune) + '</option>'; }).join("") + '</optgroup>' : '');
    sel.value = REGL_SA;
    if (REGL_SA === "*") {
      box.innerHTML = '<div class="agm-p" data-com="*"><b>Réglages communs à toutes les communes</b>'
        + REG_SA.map(function (p) { return champSa(p, (SA.defauts || {})[p.k], true); }).join("")
        + '<button class="principal" type="button" data-salr="ok" title="Enregistre le modèle commun : chaque commune le reprend, sauf ce qu’elle a réglé elle-même. Les applis en service sont republiées." style="margin-top:10px"' + (SA.indisponible ? " disabled" : "") + '>Enregistrer les réglages communs</button>'
        + '<p class="petit" style="margin:6px 0 0">Les applis déjà en service (Salles et agenda) sont republiées avec les nouvelles valeurs.</p></div>';
    } else {
      var c = dep.filter(function (x) { return x.commune === REGL_SA; })[0], a = sallesDe(REGL_SA), p0 = a.parametres || {};
      box.innerHTML = '<div class="agm-p" data-com="' + esc(c.commune) + '"><b>Réglages de l\'appli Salles de ' + esc(c.nom || c.commune) + '</b>'
        + '<div class="sal-aide"><b>Légende</b><br>« Par défaut » (ou champ vide) : la commune reprend le <b>modèle commun</b>, indiqué en gris à côté de chaque réglage (« par défaut : … »). Si le modèle commun change, la commune suit.<br>Une valeur choisie ici ne vaut que pour cette commune et prend le pas sur le modèle commun.<br>Sous chaque réglage, une ligne explique son effet. Les réglages sont enregistrés dans le classeur de la commune (onglet Agenda_Parametres).</div>'
        + '<label><b>Titre affiché</b></label><input type="text" class="sal-r-titre" value="' + esc(a.titre || "") + '" placeholder="Salles — ' + esc(c.nom || c.commune) + '">'
        + REG_SA.map(function (p) { return champSa(p, p0[p.k], false); }).join("")
        + blocPageDemande(c, a)
        + '<button class="principal" type="button" data-salr="ok" title="Enregistre les réglages de cette commune et republie son appli : pris en compte à la prochaine ouverture." style="margin-top:10px">Enregistrer et publier</button></div>';
      var svg = box.querySelector(".sal-qr"), site = String(a.site || "").replace(/\/+$/, "");
      if (svg && site) {
        var dl = box.querySelector(".sal-diff"), ofs = { url: site + "/demande.html", commune: c.nom || c.commune, logo: (p0.logo_commune || ""), couleur: p0.couleur || (SA.defauts || {}).couleur || "",
          classe: "second", msg: function (t, g) { PAV.msg("sal-regl-msg", t, g === "err" ? "ko" : "ok"); } };
        // Module de diffusion (QR agrandissable, partage, affiche, image) publié avec l'appli ; à défaut, le QR seul
        import(site + "/partage-qr.js").then(function (m) { m.barre(dl, ofs); })
          .catch(function () { return import(site + "/qr.js").then(function (m) { if (!m.dessiner(svg, site + "/demande.html")) throw 0; }); })
          .catch(function () { svg.outerHTML = '<p class="petit">QR code indisponible (site pas encore en ligne).</p>'; });
      }
    }
  }
  $("sal-choix").addEventListener("change", function () { REGL_SA = $("sal-choix").value; PAV.msg("sal-regl-msg", ""); dessinerReglages(); });
  $("sal-regl").addEventListener("change", function (e) { var d = e.target.closest("[data-kdef]"); if (!d) { var k = e.target.dataset && e.target.dataset.k, cb = k && $("sal-regl").querySelector('[data-kdef="' + k + '"]'); if (cb && e.target.type === "color") cb.checked = false; } });
  /* Logo et modèles : saisie, ajout, retrait, ordre ; le champ caché suit chaque modification. */
  $("sal-regl").addEventListener("input", function (e) { var ed = e.target.closest(".sal-ed"); if (ed) syncModele(ed); });
  $("sal-regl").addEventListener("change", function (e) {
    var ed = e.target.closest(".sal-ed"); if (ed) syncModele(ed);
    var f = e.target.closest("[data-logof]"); if (!f || !f.files[0]) return;
    var bloc = f.closest(".sal-logo"), k = bloc.querySelector("input[data-k]").dataset.k;
    logoReduit(f.files[0]).then(function (d) { poserLogo(bloc, d); PAV.msg("sal-regl-msg", "Logo prêt : enregistrez pour l'utiliser.", "ok"); })
      .catch(function (er) { PAV.msg("sal-regl-msg", er.message, "ko"); });
  });
  $("sal-regl").addEventListener("click", function (e) {
    var t = e.target, ed = t.closest(".sal-ed");
    var bq = t.closest("[data-logoq]");
    if (bq) {
      var blq = bq.closest(".sal-logo"), gal = blq.querySelector(".sal-gal"), com = bq.closest("[data-com]").dataset.com, c = communes().filter(function (x) { return x.commune === com; })[0] || { commune: com };
      bq.disabled = true; gal.innerHTML = '<span class="petit">Recherche du logo de ' + esc(c.nom || com) + '…</span>';
      logosCommune(c).then(function (l) {
        gal.innerHTML = l.length ? "" : '<span class="petit">Rien trouvé : déposez le fichier fourni par la mairie (« Choisir une image »).</span>';
        l.forEach(function (x) {
          var b = document.createElement("button"); b.type = "button"; b.className = "second"; b.title = "Utiliser cette image comme logo de la commune";
          b.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;font-size:12px;max-width:140px";
          var im = document.createElement("img"); im.src = x.url; im.alt = x.titre; im.style.cssText = "width:96px;height:96px;object-fit:contain;background:#fff;border-radius:6px";
          b.appendChild(im); b.appendChild(document.createTextNode(x.titre));
          b.addEventListener("click", function () {
            b.disabled = true;
            fetch(x.url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(logoReduit).then(function (d) { poserLogo(blq, d); PAV.msg("sal-regl-msg", x.titre + " retenu : enregistrez pour l'utiliser (à vérifier avec la mairie).", "ok"); })
              .catch(function () { b.disabled = false; PAV.msg("sal-regl-msg", "Image illisible : choisissez-en une autre ou déposez un fichier.", "ko"); });
          });
          gal.appendChild(b);
        });
        if (l.length) { var n = document.createElement("p"); n.className = "petit"; n.style.cssText = "flex-basis:100%;margin:2px 0 0"; n.textContent = "Sources : appli Collecte de la commune, Wikidata et Wikimedia Commons. Le blason n'est pas forcément le logo actuel de la mairie : vérifiez avec elle."; gal.appendChild(n); }
      }).then(function () { bq.disabled = false; });
      return;
    }
    if (t.closest("[data-logox]")) { poserLogo(t.closest(".sal-logo"), ""); PAV.msg("sal-regl-msg", "Logo retiré : enregistrez pour confirmer.", "ok"); return; }
    if (!ed) return;
    var conv = ed.dataset.ed === "conv", cache = ed.parentNode.querySelector("input[data-k]"), v = conv ? lireConv(ed) : lirePieces(ed);
    if (t.closest("[data-morig]")) v = conv ? JSON.parse(JSON.stringify(CONV_ORIGINE)) : JSON.parse(JSON.stringify(PIECES_ORIGINE));
    else if (t.closest("[data-madd]")) { if (conv) v.articles.push({ titre: "Nouvel article", texte: "" }); else v.push({ id: "", nom: "Nouvelle pièce", types: TOUS_SA.slice(), delai: 7 }); }
    else if (t.closest("[data-mdel]")) v.articles.splice(+t.closest("[data-mdel]").dataset.mdel, 1);
    else if (t.closest("[data-mup]")) { var i = +t.closest("[data-mup]").dataset.mup, x = v.articles.splice(i, 1)[0]; v.articles.splice(i - 1, 0, x); }
    else if (t.closest("[data-pdel]")) v.splice(+t.closest("[data-pdel]").dataset.pdel, 1);
    else return;
    var js = JSON.stringify(v); cache.value = js; ed.outerHTML = conv ? edConv(js) : edPieces(js); syncModele(cache.parentNode.querySelector(".sal-ed"));
  });
  $("sal-regl").addEventListener("click", function (e) {
    var bt = e.target.closest('[data-salr="ok"]'); if (!bt) return;
    var pan = bt.closest("[data-com]"), com = pan.dataset.com, par = lireRegSa(pan, com === "*");
    if (par.salles_demande_reglement && !/^https:\/\/\S{4,}$/.test(par.salles_demande_reglement)) { PAV.msg("sal-regl-msg", "Le lien du règlement doit commencer par https://", "ko"); return; }
    var o = { commune: com, parametres: par }; if (com !== "*") o.titre = pan.querySelector(".sal-r-titre").value.trim();
    bt.disabled = true; PAV.msg("sal-regl-msg", "Enregistrement et publication…");
    api("salles-parametres", o).then(function () {
      PAV.msg("sal-regl-msg", com === "*" ? "Réglages communs enregistrés : les applis en service sont republiées (une à deux minutes)." : "Réglages enregistrés et publiés : l'appli de la commune les prend à sa prochaine ouverture.", "ok");
      return charger(true);
    }).catch(function (er) { PAV.msg("sal-regl-msg", er.message, "ko"); }).then(function () { bt.disabled = false; dessinerReglages(); });
  });

  function apres(promesse, ok) {
    return promesse.then(function (j) { dire(ok(j), "ok"); return charger(true); }).catch(function (er) { dire(er.message, "ko"); }).then(dessiner);
  }
  $("sal-recharger").addEventListener("click", function () { dire(""); charger(true).then(dessiner); });
  $("sal-liste").addEventListener("click", function (e) {
    var bt = e.target.closest("[data-sal]"); if (!bt) return;
    var act = bt.dataset.sal, ligne = bt.closest("[data-com]"), com = ligne ? ligne.dataset.com : "";
    if (act === "dep") { OUVERT[com] = !OUVERT[com]; dessiner(); return; }
    if (act === "urg") {
      if (!URG_CONF[com]) { URG_CONF[com] = true; dessiner(); setTimeout(function () { if (URG_CONF[com]) { delete URG_CONF[com]; dessiner(); } }, 6000); return; }
      delete URG_CONF[com]; var on = URG[com] !== true; bt.disabled = true;
      appliSalles(com, "urgence", { actif: on }).then(function () { URG[com] = on; dire(on ? "🚨 Mode urgence activé pour " + com + " : appli Salles en lecture seule, demandes en ligne suspendues." : "✅ Mode urgence levé pour " + com + ".", "ok"); dessiner(); })
        .catch(function (e) { dire("Mode urgence : " + e.message, "ko"); dessiner(); });
      return;
    }
    if (act === "fermer-res") { delete RESULTAT[com]; dessiner(); return; }
    if (act === "tu") { if (TU[com]) delete TU[com]; else TU[com] = {}; dessiner(); return; }
    if (act === "tu-apercu") { lancerTeamup(com, ligne, false); return; }
    if (act === "tu-importer") {
      var r0 = TU[com] && TU[com].res;
      if (!confirm("Importer " + (r0 ? r0.total : "les") + " réservations Teamup dans l'appli Salles ?" + (r0 && r0.sallesCreees.length ? "\nSalles créées : " + r0.sallesCreees.join(", ") + "." : "") + "\nUne relance plus tard mettra à jour les mêmes lignes, sans doublon.")) return;
      lancerTeamup(com, ligne, true); return;
    }
    if (act === "dep-ok") {
      if (EN_COURS[com]) return;
      var adr = ligne.querySelector(".sal-adresse").value.trim(), tit = ligne.querySelector(".sal-titre").value.trim();
      EN_COURS[com] = { t0: Date.now() }; dire(""); dessiner(); suivre(com);
      /* Garde-fou : sans réponse au bout de 2 min, on recharge l'état depuis le serveur (la mise en service a pu aboutir). */
      var delai = new Promise(function (ok, ko) { setTimeout(function () { ko(new Error("Pas de réponse du serveur au bout de 2 minutes : vérification de l'état…")); }, 120000); });
      Promise.race([api("salles-deployer", { commune: com, adresse: adr, titre: tit }), delai]).then(function (j) {
        RESULTAT[com] = { ok: true, site: String(j.site || "").replace(/\/+$/, "") }; OUVERT[com] = false;
      }).catch(function (er) {
        RESULTAT[com] = { ok: false, motif: er.message };
      }).then(function () {
        EN_COURS[com].fini = true;
        return new Promise(function (ok) { setTimeout(ok, 700); });
      }).then(function () { return charger(true); }).then(function () {
        delete EN_COURS[com];
        /* Le serveur a pu répondre par une erreur alors que la commune est bien en service : l'état du registre fait foi. */
        var a = sallesDe(com);
        if (a && a.actif !== "non" && !RESULTAT[com].ok) RESULTAT[com] = { ok: true, site: String(a.site || "").replace(/\/+$/, "") };
        if (RESULTAT[com].ok) OUVERT[com] = false;
        dessiner();
      });
      return;
    }
    if (act === "maj" || act === "maj-tout") {
      bt.disabled = true;
      apres(api("salles-mettre-a-jour", { commune: act === "maj" ? com : "*" }), function (j) { return "Mise à jour lancée (" + (j.lancees || 1) + " commune(s), " + (j.version || "") + ")."; });
      return;
    }
    if (act === "retirer") {
      var nom = prompt("Retirer l'appli Salles de cette commune ? Le site est coupé ; les salles et réservations restent dans le classeur.\nPour confirmer, saisissez le nom de la commune :");
      if (!nom) return;
      apres(api("salles-supprimer", { commune: com, confirmation: nom }), function () { return "Appli Salles retirée."; });
    }
  });
})();
