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
  var SA = null, SA_CHARGE = null, OUVERT = {}, RESULTAT = {}, EN_COURS = {};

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
    + '<div class="carte"><h2>🏛️ Salles des communes <button class="second" id="sal-recharger" type="button" style="float:right;padding:4px 10px;font-size:13px">Actualiser</button></h2>'
    + '<p class="petit">L\'appli de gestion des salles municipales (planning par salle, réservations, séances répétées, options). Un site par commune, comme l\'agenda. '
    + 'Ses couleurs sont celles de l\'agenda (onglet Agenda mairie → Réglages). Quand la commune a aussi l\'agenda, la liste des salles est la même dans les deux applis. '
    + '« Ouvrir 🔑 » ouvre l\'appli en gestionnaire avec le code administrateur commun. Pour la personne qui gère les salles : colonne <b>salles</b> de l\'onglet Releveurs de la commune = <code>gestion</code> (consultation : <code>oui</code>).</p>'
    + '<div class="msg" id="sal-msg"></div><div id="sal-liste" class="petit">—</div></div>'
    + '</section>');

  Array.prototype.forEach.call(nav.querySelectorAll("button"), function (x) {
    x.addEventListener("click", function () {
      if (x.dataset.onglet !== "salles") return;
      Array.prototype.forEach.call(nav.querySelectorAll("button"), function (y) { y.classList.toggle("actif", y === x); });
      Array.prototype.forEach.call(document.querySelectorAll("main > section"), function (s) { s.classList.toggle("actif", s.id === "salles"); });
      charger(false).then(dessiner);
    });
  });

  function charger(force) {
    if (SA_CHARGE && !force) return SA_CHARGE;
    SA_CHARGE = api("salles-communes", {}).then(function (j) {
      SA = { communes: j.communes || [], derniere: j.derniere_version || "" };
      return SA;
    }).catch(function (er) {
      SA = { indisponible: /inconnu|unknown|not found|404|action|inattendue/i.test(er.message || "") ? "Le serveur n8n ne gère pas encore l'appli Salles : mettez à jour le workflow « PAV — agenda mairie »." : er.message, communes: [] };
      SA_CHARGE = null; return SA;
    }).then(function (r) { if (PAV.redessinerAgents) PAV.redessinerAgents(); return r; });
    return SA_CHARGE;
  }
  function sallesDe(com) { return (SA && SA.communes || []).filter(function (x) { return x.commune === com; })[0] || null; }
  /* Pour les autres onglets : adresse de l'appli Salles d'une commune, "" si pas en service, null si pas encore chargé. */
  PAV.sallesSite = function (com) {
    if (!SA) { charger(false); return null; }
    var a = sallesDe(com); if (!a || a.actif === "non" || !a.site) return "";
    return String(a.site).replace(/\/+$/, "");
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
      + '<button class="second" type="button" data-sal="fermer-res" style="margin-top:8px">Fermer</button></div>';
  }

  function dessiner() {
    var box = $("sal-liste"); if (!box || !SA) return;
    if (SA.indisponible) dire(SA.indisponible, "ko");
    var l = communes();
    if (!l.length) { box.innerHTML = "Aucune commune."; return; }
    var retard = SA.communes.filter(function (a) { return a.actif !== "non" && SA.derniere && a.version && a.version !== SA.derniere; });
    var h = SA.derniere ? '<p class="petit" style="margin:2px 0 6px">Dernière version de l\'appli : <b>' + esc(SA.derniere) + '</b>'
      + (retard.length ? ' · <button class="second" type="button" data-sal="maj-tout" style="padding:4px 10px;font-size:13px">Mettre à jour ' + (retard.length > 1 ? "les " + retard.length + " communes en retard" : "la commune en retard") + '</button>' : '') + '</p>' : '';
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
          + (SA.derniere && a.version !== SA.derniere ? '<button class="second" type="button" data-sal="maj">Mettre à jour</button>' : '')
          + '<button class="second" type="button" data-sal="retirer" style="color:var(--ko)" title="Coupe le site ; les réservations restent dans le classeur">Retirer</button>'
          : '<button class="second" type="button" data-sal="dep"' + (SA.indisponible ? " disabled" : "") + '>' + (OUVERT[c.commune] ? "Fermer" : "Mettre en service") + '</button>')
        + '</div>'
        + (OUVERT[c.commune] && !dep ? '<div class="agm-p"><b>Mettre en service l\'appli Salles de ' + esc(c.nom || c.commune) + '</b>'
          + '<p class="petit" style="margin:4px 0">Crée le site <code>pav-collecte/salles-' + esc(c.commune) + '</code>, et dans le classeur de la commune les onglets Agenda_Salles (si l\'agenda ne l\'a pas déjà) et Salles_Reservations, et la colonne « salles » de Releveurs.</p>'
          + '<label><b>Adresse du site</b> <span class="agm-def">— vide : adresse provisoire pav-collecte.github.io/salles-' + esc(c.commune) + '</span></label>'
          + '<input type="text" class="sal-adresse" value="' + esc(ad) + '" placeholder="salles.mairie-' + esc(c.commune) + '.fr">'
          + (ad ? '<p class="petit" style="margin:4px 0">Il faudra un enregistrement DNS chez l\'hébergeur du domaine : sous-domaine ' + PAV.copiable(ad.split(".")[0]) + ', type CNAME, cible ' + PAV.copiable("pav-collecte.github.io.") + '</p>' : '')
          + '<label><b>Titre affiché</b></label><input type="text" class="sal-titre" value="Salles — ' + esc(c.nom || c.commune) + '">'
          + '<button class="principal" type="button" data-sal="dep-ok" style="margin-top:10px"' + (EN_COURS[c.commune] ? " disabled" : "") + '>' + (EN_COURS[c.commune] ? "Mise en service en cours…" : "Mettre en service") + '</button>'
          + '<div class="sal-jauge">' + jauge(c.commune) + '</div></div>' : '')
        + blocResultat(c.commune, a)
        + '</div>';
    });
    box.innerHTML = h;
  }

  function apres(promesse, ok) {
    return promesse.then(function (j) { dire(ok(j), "ok"); return charger(true); }).catch(function (er) { dire(er.message, "ko"); }).then(dessiner);
  }
  $("sal-recharger").addEventListener("click", function () { dire(""); charger(true).then(dessiner); });
  $("sal-liste").addEventListener("click", function (e) {
    var bt = e.target.closest("[data-sal]"); if (!bt) return;
    var act = bt.dataset.sal, ligne = bt.closest("[data-com]"), com = ligne ? ligne.dataset.com : "";
    if (act === "dep") { OUVERT[com] = !OUVERT[com]; dessiner(); return; }
    if (act === "fermer-res") { delete RESULTAT[com]; dessiner(); return; }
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
