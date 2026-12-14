/* Console PAV — onglet « Appli mairie » : l'appli unique de chaque commune (le portail).
   Pour chaque commune en service : modules affichés (un interrupteur chacun, avec sa date d'activation, base de la
   facturation), source des actualités (WordPress, RSS ou page du site, détectée par « Tester ») et réseaux
   « Suivre la mairie ». Serveur : workflow n8n « PAV — appli mairie (console et actualités) », webhook
   pav-portail-admin (même code administrateur). Registre : onglet Portail_Communes du classeur commun.
   Une commune est « en service » quand son site Collecte a un portail.json (posé à la mise en service). */
(function () {
  "use strict";
  if (!window.PAV) return;
  var $ = PAV.$, api = PAV.apiPortail;
  var nav = document.querySelector("nav"), main = document.querySelector("main");
  if (!nav || !main || !api) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var MODULES = [
    ["signalements", "Signaler un problème", "grande tuile pour les habitants : une photo, la position prise toute seule, la catégorie = envoyé. L'équipe suit les signalements (liste, carte, fiche) dans « Mes outils » ; plusieurs habitants pour le même problème = priorité qui monte"],
    ["alertes", "Alertes", "bandeau en tête de l'appli (inondation, tempête, route fermée…). Le site est la source : les élus et agents publient depuis l'appli dans la rubrique « Alerte » du site WordPress"],
    ["salles", "Réserver une salle communale", "tuile pour les habitants (demande en ligne)"],
    ["actualites", "Actualités", "tuile qui ouvre « À la une » (articles) et « À venir » (agenda), lus sur le site de la commune"],
    ["meteo", "Météo des points de tri", "tuile pour les habitants"],
    ["question", "Poser une question à la mairie", "chatbot du site de la mairie"],
    ["site", "Web (site de la mairie)", "tuile vers le site"],
    ["suivre", "Suivre la mairie", "Facebook, Instagram, PanneauPocket"]
  ];
  var RESEAUX = [["facebook", "Facebook"], ["instagram", "Instagram"], ["panneaupocket", "PanneauPocket"]];
  var TYPES = { wordpress: "site WordPress", rss: "flux RSS", page: "lecture de la page du site", tribe: "agenda WordPress (The Events Calendar)", ical: "flux iCal" };
  var PO = null, PO_CHARGE = null, PJ = {}, OUVERT = "", TEST = {}, TESTAG = {}, TESTAL = {};

  var b = document.createElement("button"); b.dataset.onglet = "appli"; b.textContent = "Appli mairie";
  var apres = nav.querySelector('button[data-onglet="salles"]') || nav.querySelector('button[data-onglet="agmairie"]');
  if (apres && apres.nextSibling) nav.insertBefore(b, apres.nextSibling); else nav.appendChild(b);
  main.insertAdjacentHTML("beforeend",
    '<section id="appli">'
    + '<div class="carte"><h2>🏠 Appli de la mairie <button class="second" id="po-recharger" type="button" style="float:right;padding:4px 10px;font-size:13px">Actualiser</button></h2>'
    + '<p class="petit">L\'appli unique de chaque commune : les services pour les habitants, et « Mes outils » pour les élus et agents (Collecte, Agenda, Salles selon leurs droits). '
    + 'Ici : les <b>modules</b> affichés dans l\'appli de la commune (la date d\'activation de chacun est gardée pour la facturation), la source des <b>actualités</b> et les liens <b>Suivre la mairie</b>. '
    + 'Les modules « Mes outils » suivent les applis en service (onglets Agenda mairie et Salles) et les droits de l\'onglet Agents.</p>'
    + '<div class="msg" id="po-msg"></div><div id="po-liste" class="petit">—</div></div>'
    + '</section>');
  var st = document.createElement("style");
  st.textContent = "#po-liste .po-l{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--trait)}"
    + "#po-liste .po-l b{font-size:15px}#po-liste .po-etat{flex:1 1 200px;font-size:13px;opacity:.8}"
    + "#po-liste .po-d{padding:10px 0 16px;border-bottom:1px solid var(--trait)}#po-liste .po-mod{display:flex;gap:10px;align-items:flex-start;padding:6px 0}"
    + "#po-liste .po-mod input{width:auto;margin-top:3px}#po-liste .po-mod small{display:block;opacity:.7}#po-liste .po-bloc{margin:8px 0 4px 28px;padding:10px;border-radius:10px;background:#F4F1EA}"
    + "#po-liste .po-bloc input[type=url]{margin:4px 0}#po-liste .po-ok{color:var(--vert);font-weight:700}#po-liste ul{margin:6px 0 0;padding-left:18px}";
  document.head.appendChild(st);

  Array.prototype.forEach.call(nav.querySelectorAll("button"), function (x) {
    x.addEventListener("click", function () {
      if (x.dataset.onglet !== "appli") return;
      Array.prototype.forEach.call(nav.querySelectorAll("button"), function (y) { y.classList.toggle("actif", y === x); });
      Array.prototype.forEach.call(document.querySelectorAll("main > section"), function (s) { s.classList.toggle("actif", s.id === "appli"); });
      charger(false).then(dessiner);
    });
  });
  $("po-recharger").addEventListener("click", function () { PJ = {}; charger(true).then(dessiner); });

  function dire(t, genre) { PAV.msg("po-msg", t, genre); }
  function communes() { return (PAV.communes ? PAV.communes() : []).slice().sort(function (a, c) { return String(a.nom || a.commune).localeCompare(String(c.nom || c.commune), "fr"); }); }
  function charger(force) {
    if (PO_CHARGE && !force) return PO_CHARGE;
    PO_CHARGE = api("portail-liste", {}).then(function (j) { PO = { portails: j.portails || [] }; return PO; })
      .catch(function (er) { PO = { indisponible: /inattendue|404|inconnue/i.test(er.message || "") ? "Le serveur n8n ne gère pas encore l'appli de la mairie : importez et publiez le workflow « PAV — appli mairie (console et actualités) »." : er.message, portails: [] }; PO_CHARGE = null; return PO; });
    return PO_CHARGE;
  }
  /* portail.json du site Collecte de la commune : { adresse, nom } si l'appli de la mairie est en service. */
  function portailJson(c) {
    if (PJ[c.commune] !== undefined) return Promise.resolve(PJ[c.commune]);
    var s = String(c.site || "").replace(/\/+$/, "");
    if (!s) { PJ[c.commune] = ""; return Promise.resolve(""); }
    return fetch(s + "/portail.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (p) { PJ[c.commune] = p && /^https:\/\//.test(p.adresse || "") ? p : ""; return PJ[c.commune]; })
      .catch(function () { PJ[c.commune] = ""; return ""; });
  }
  function reglage(com) { return (PO && PO.portails || []).filter(function (p) { return p.commune === com; })[0] || null; }
  function dateFR(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; }

  function dessiner() {
    var box = $("po-liste"); if (!box) return;
    if (PO && PO.indisponible) { box.innerHTML = '<p class="petit">' + esc(PO.indisponible) + '</p>'; return; }
    var l = communes(); if (!l.length) { box.innerHTML = "Aucune commune."; return; }
    Promise.all(l.map(portailJson)).then(function () {
      box.innerHTML = "";
      l.forEach(function (c) {
        var pj = PJ[c.commune], r = reglage(c.commune), lg = document.createElement("div"); lg.className = "po-l";
        var mods = r ? r.modules : null;
        lg.innerHTML = '<b>' + esc(c.nom || c.commune) + '</b><span class="po-etat">' + (pj
          ? "En service · " + esc(String(pj.adresse).replace(/^https:\/\//, "").replace(/\/$/, "")) + " · " + (mods ? mods.length + " module" + (mods.length > 1 ? "s" : "") : "tous les modules (pas encore réglée)")
          : "Pas encore en service (la mise en service se fait encore à la main)") + '</span>';
        if (pj) {
          var ou = document.createElement("a"); ou.href = pj.adresse; ou.target = "_blank"; ou.rel = "noopener"; ou.textContent = "Ouvrir"; ou.style.cssText = "padding:6px 12px;border-radius:9px;text-decoration:none;border:1px solid var(--trait);background:#fff;color:var(--vert);font:600 14px system-ui";
          var bt = document.createElement("button"); bt.type = "button"; bt.className = "second"; bt.textContent = OUVERT === c.commune ? "Fermer" : "Régler"; bt.style.cssText = "padding:6px 14px";
          bt.onclick = function () { OUVERT = OUVERT === c.commune ? "" : c.commune; dessiner(); };
          lg.appendChild(ou); lg.appendChild(bt);
        }
        box.appendChild(lg);
        if (pj && OUVERT === c.commune) box.appendChild(detail(c, r, pj));
      });
    });
  }

  /* Signalements (14/12) : une ligne par catégorie « Nom : e-mails du service » ; sans e-mail, ce sont ceux par défaut. */
  var CATS_DEFAUT = ["Route, trottoir", "Éclairage", "Dépôt sauvage", "Point de tri", "Arbre, végétation", "Autre"];
  function blocSignal(g) {
    g = g || {}; var s = g.seuils || [3, 5];
    var cats = (g.categories && g.categories.length ? g.categories : CATS_DEFAUT.map(function (n) { return { nom: n, emails: "" }; }))
      .map(function (k) { return k.nom + (k.emails ? " : " + k.emails : ""); }).join("\n");
    var num = function (cle, v, min, max, lib) { return '<label class="petit" style="display:inline-block;margin-right:14px">' + lib + ' <input type="number" data-sg="' + cle + '" min="' + min + '" max="' + max + '" value="' + esc(v) + '" style="width:5em"></label>'; };
    return '<div class="po-bloc" data-bloc="signalements"><p class="petit" style="margin:0 0 6px">Les photos restent privées (dossier « photos privées » de la commune sur le Drive), jamais publiées. Les habitants ne donnent pas leur nom.</p>'
      + '<label class="petit">Catégories (une par ligne, 8 au plus). Après « : », les e-mails du service qui reçoit cette catégorie.</label>'
      + '<textarea data-sg="categories" rows="6" style="width:100%;font:inherit">' + esc(cats) + '</textarea>'
      + '<label class="petit">E-mails par défaut (catégories sans e-mail)</label><input type="text" data-sg="emails" placeholder="mairie@exemple.fr, technique@exemple.fr" value="' + esc(g.emails || "") + '">'
      + '<label class="petit">Élus prévenus quand un problème devient urgent</label><input type="text" data-sg="elus" placeholder="maire@exemple.fr" value="' + esc(g.elus || "") + '">'
      + '<p class="petit" style="margin:10px 0 4px"><b>Signalé plusieurs fois</b> (même catégorie, moins de ' + esc(g.rayon || 50) + ' m, téléphones différents) : nouvel e-mail à chaque seuil.</p>'
      + num("haute", s[0], 2, 50, "Priorité haute à") + num("urgente", s[1], 3, 100, "Urgent à")
      + '<p class="petit" style="margin:10px 0 4px"><b>Effacement</b> des photos, commentaires et e-mails, et <b>limite</b> d\'envois par téléphone.</p>'
      + num("effacement", g.effacement || 3, 1, 24, "Mois après la clôture") + num("limite", g.limite || 5, 1, 50, "Signalements par jour")
      + '<input type="hidden" data-sg="rayon" value="' + esc(g.rayon || 50) + '"></div>';
  }
  function lireSignal(d, pj) {
    var v = function (k) { var x = d.querySelector('[data-sg="' + k + '"]'); return x ? x.value.trim() : ""; };
    var cats = v("categories").split(/\n+/).map(function (l) { var i = l.indexOf(":"); return { nom: (i >= 0 ? l.slice(0, i) : l).trim(), emails: i >= 0 ? l.slice(i + 1).trim() : "" }; })
      .filter(function (k) { return k.nom; }).slice(0, 8);
    return { categories: cats, emails: v("emails"), elus: v("elus"), seuils: [+v("haute") || 3, +v("urgente") || 5], rayon: +v("rayon") || 50, effacement: +v("effacement") || 3, limite: +v("limite") || 5,
      appli: (pj && /^https:\/\//.test(pj.adresse || "")) ? pj.adresse : "" };
  }

  function detail(c, r, pj) {
    var d = document.createElement("div"); d.className = "po-d";
    var mods = r ? r.modules : MODULES.map(function (m) { return m[0]; }), dates = (r && r.dates) || {};
    var t = TEST[c.commune] || (r && r.actus_url ? { type: r.actus_type, url: r.actus_url } : null);
    var ta = TESTAG[c.commune] || (r && r.agenda_url ? { type: r.agenda_type, url: r.agenda_url } : null);
    d.innerHTML = '<p class="petit" style="margin:0 0 6px"><b>Modules affichés dans l\'appli de ' + esc(c.nom || c.commune) + '</b></p>'
      + MODULES.map(function (m) {
        var on = mods.indexOf(m[0]) >= 0;
        return '<label class="po-mod"><input type="checkbox" data-mod="' + m[0] + '"' + (on ? " checked" : "") + '><span>' + esc(m[1]) + '<small>' + esc(m[2])
          + (on && dates[m[0]] ? " · activé le " + dateFR(dates[m[0]]) : "") + '</small></span></label>'
          + (m[0] === "actualites" ? '<div class="po-bloc" data-bloc="actualites"><label class="petit">Adresse du site, ou de sa page « Actualités », ou de son flux RSS</label>'
            + '<input type="url" data-actus placeholder="https://www.mairie-exemple.fr/actualites" value="' + esc((t && t.url) || "") + '"><button type="button" class="second" data-tester>Tester</button>'
            + '<div data-resultat class="petit">' + (t && t.type ? '<span class="po-ok">Source : ' + esc(TYPES[t.type] || t.type) + '</span>' : "") + '</div>'
            + '<label class="petit" style="display:block;margin-top:12px">Onglet « À venir » (facultatif) : adresse de l\'agenda du site, de sa page « Agenda » ou de son flux iCal</label>'
            + '<input type="url" data-agenda placeholder="https://www.mairie-exemple.fr/agenda" value="' + esc((ta && ta.url) || "") + '"><button type="button" class="second" data-tester-agenda>Tester</button>'
            + '<div data-resultat-agenda class="petit">' + (ta && ta.type ? '<span class="po-ok">Agenda : ' + esc(TYPES[ta.type] || ta.type) + '</span>' : "") + '</div></div>' : "")
          + (m[0] === "signalements" ? blocSignal(r && r.signalements) : "")
          + (m[0] === "alertes" ? '<div class="po-bloc" data-bloc="alertes"><p class="petit" style="margin:0 0 6px">Accès pour publier sur le site : un compte WordPress (rôle Éditeur) et un <b>mot de passe d\'application</b> (WordPress → Utilisateurs → Profil → Mots de passe d\'application). Il reste sur le serveur et n\'est jamais réaffiché. Le site doit avoir une rubrique « Alerte ».</p>'
            + '<label class="petit">Adresse du site</label><input type="url" data-al-site placeholder="https://www.mairie-exemple.fr" value="' + esc((r && r.alertes_site) || (t && t.url ? t.url.replace(/^(https:\/\/[^\/]+).*$/, "$1") : "")) + '">'
            + '<label class="petit">Identifiant WordPress</label><input type="text" autocomplete="off" data-al-ident value="' + esc((r && r.alertes_identifiant) || "") + '">'
            + '<label class="petit">Mot de passe d\'application</label><input type="password" autocomplete="new-password" data-al-mdp placeholder="' + (r && r.alertes_acces ? "déjà enregistré : laisser vide pour le garder" : "xxxx xxxx xxxx xxxx xxxx xxxx") + '">'
            + '<button type="button" class="second" data-tester-alertes>Tester</button><div data-resultat-alertes class="petit">' + (r && r.alertes_acces ? '<span class="po-ok">Accès enregistré' + (r.alertes_site ? " pour " + esc(r.alertes_site) : "") + '</span>' : "") + '</div>'
            + '<p class="petit" style="margin:12px 0 4px"><b>Diffuser les alertes sur les réseaux de la commune</b> (texte tel quel, facultatif). Facebook : la mairie vous ajoute comme gestionnaire de sa page ; Instagram suit la page s\'il y est relié.</p>'
            + '<label class="petit">Identifiant de la page Facebook (nombre)</label><input type="text" inputmode="numeric" data-al-fb placeholder="ex. 109519000787649" value="' + esc((r && r.alertes_facebook_page) || "") + '">'
            + '<label class="petit">Compte Instagram (facultatif : sinon celui relié à la page)</label><input type="text" inputmode="numeric" data-al-ig value="' + esc((r && r.alertes_instagram) || "") + '">'
            + '<label class="petit">Clé API PanneauPocket</label><input type="password" autocomplete="new-password" data-al-pp placeholder="' + (r && r.alertes_panneaupocket ? "déjà enregistrée : laisser vide pour la garder" : "clé donnée par PanneauPocket") + '">'
            + '</div>' : "")
          + (m[0] === "suivre" ? '<div class="po-bloc" data-bloc="suivre">' + RESEAUX.map(function (x) {
            return '<label class="petit">' + x[1] + '</label><input type="url" data-res="' + x[0] + '" placeholder="https://…" value="' + esc((r && r[x[0]]) || "") + '">'; }).join("") + '<p class="petit" style="margin:4px 0 0">Un lien vide n\'est pas affiché.</p></div>' : "");
      }).join("")
      + '<div style="margin-top:10px"><button type="button" class="principal" data-enregistrer>Enregistrer</button></div>';
    var maj = function () { ["signalements", "alertes", "actualites", "suivre"].forEach(function (k) { var bl = d.querySelector('[data-bloc="' + k + '"]'); if (bl) bl.hidden = !d.querySelector('[data-mod="' + k + '"]').checked; }); };
    Array.prototype.forEach.call(d.querySelectorAll("[data-mod]"), function (x) { x.onchange = maj; }); maj();
    d.querySelector("[data-tester]").onclick = function () {
      var u = d.querySelector("[data-actus]").value.trim(), res = d.querySelector("[data-resultat]"), btn = this;
      if (!u) { res.textContent = "Collez d'abord une adresse."; return; }
      btn.disabled = true; res.textContent = "Lecture du site…";
      api("portail-tester", { url: u }).then(function (j) {
        TEST[c.commune] = { type: j.type, url: j.url };
        d.querySelector("[data-actus]").value = j.url;
        res.innerHTML = '<span class="po-ok">Source trouvée : ' + esc(TYPES[j.type] || j.type) + '</span><ul>' + (j.articles || []).map(function (a) { return "<li>" + esc(a.titre) + (a.date ? " <span style=\"opacity:.6\">(" + dateFR(a.date) + ")</span>" : "") + "</li>"; }).join("") + "</ul>";
      }).catch(function (e) { delete TEST[c.commune]; res.textContent = e.message; }).then(function () { btn.disabled = false; });
    };
    d.querySelector("[data-tester-agenda]").onclick = function () {
      var u = d.querySelector("[data-agenda]").value.trim(), res = d.querySelector("[data-resultat-agenda]"), btn = this;
      if (!u) { delete TESTAG[c.commune]; res.textContent = "Pas d'agenda : l'onglet « À venir » ne s'affiche pas."; return; }
      btn.disabled = true; res.textContent = "Lecture de l'agenda du site…";
      api("portail-tester", { url: u, quoi: "agenda" }).then(function (j) {
        TESTAG[c.commune] = { type: j.type, url: j.url };
        d.querySelector("[data-agenda]").value = j.url;
        res.innerHTML = '<span class="po-ok">Agenda trouvé : ' + esc(TYPES[j.type] || j.type) + '</span><ul>' + (j.articles || []).map(function (a) { return "<li>" + esc(a.titre) + ' <span style="opacity:.6">(' + dateFR(a.debut) + ")</span></li>"; }).join("") + "</ul>";
      }).catch(function (e) { delete TESTAG[c.commune]; res.textContent = e.message; }).then(function () { btn.disabled = false; });
    };
    d.querySelector("[data-tester-alertes]").onclick = function () {
      var res = d.querySelector("[data-resultat-alertes]"), btn = this, u = d.querySelector("[data-al-site]").value.trim();
      if (!u) { res.textContent = "Indiquez l'adresse du site."; return; }
      btn.disabled = true; res.textContent = "Connexion au site…";
      api("portail-tester", { url: u, quoi: "alertes", commune: c.commune, identifiant: d.querySelector("[data-al-ident]").value.trim(), motdepasse: d.querySelector("[data-al-mdp]").value })
        .then(function (j) { TESTAL[c.commune] = { site: j.site, ident: d.querySelector("[data-al-ident]").value.trim(), mdp: d.querySelector("[data-al-mdp]").value };
          d.querySelector("[data-al-site]").value = j.site;
          res.innerHTML = '<span class="po-ok">Accès vérifié : ' + esc(j.utilisateur) + ' peut publier sur ' + esc(j.site) + '. Rubrique : ' + esc(j.rubrique) + '.</span>'; })
        .catch(function (e) { delete TESTAL[c.commune]; res.textContent = e.message; }).then(function () { btn.disabled = false; });
    };
    d.querySelector("[data-enregistrer]").onclick = function () {
      var btn = this, choisis = Array.prototype.filter.call(d.querySelectorAll("[data-mod]"), function (x) { return x.checked; }).map(function (x) { return x.dataset.mod; });
      var tt = TEST[c.commune] || (r && r.actus_url ? { type: r.actus_type, url: r.actus_url } : null);
      if (tt && d.querySelector("[data-actus]").value.trim() !== tt.url) tt = null;
      if (choisis.indexOf("actualites") >= 0 && !tt) { dire("Actualités : collez l'adresse puis touchez « Tester » avant d'enregistrer.", "ko"); return; }
      var ag = TESTAG[c.commune] || (r && r.agenda_url ? { type: r.agenda_type, url: r.agenda_url } : null), agv = d.querySelector("[data-agenda]").value.trim();
      if (ag && agv !== ag.url) ag = null;
      if (agv && !ag) { dire("Agenda du site : touchez « Tester » à côté de son adresse avant d'enregistrer (ou videz le champ).", "ko"); return; }
      var corps = { commune: c.commune, modules: choisis, actus_type: tt ? tt.type : "", actus_url: tt ? tt.url : "", agenda_type: ag ? ag.type : "", agenda_url: ag ? ag.url : "" };
      RESEAUX.forEach(function (x) { corps[x[0]] = d.querySelector('[data-res="' + x[0] + '"]').value.trim(); });
      if (choisis.indexOf("alertes") >= 0) {
        var al = TESTAL[c.commune], ident = d.querySelector("[data-al-ident]").value.trim(), mdp = d.querySelector("[data-al-mdp]").value, sit = d.querySelector("[data-al-site]").value.trim();
        var change = mdp || ident !== ((r && r.alertes_identifiant) || "") || sit !== ((r && r.alertes_site) || "");
        if (change && !(al && al.site === sit && al.ident === ident && al.mdp === mdp)) { dire("Alertes : touchez « Tester » sous l'accès au site avant d'enregistrer.", "ko"); return; }
        if (!change && !(r && r.alertes_acces)) { dire("Alertes : indiquez l'accès au site (identifiant et mot de passe d'application) puis « Tester ».", "ko"); return; }
        corps.alertes_site = sit; corps.alertes_identifiant = ident; corps.alertes_motdepasse = mdp; corps.alertes_facebook_page = d.querySelector("[data-al-fb]").value.trim(); corps.alertes_instagram = d.querySelector("[data-al-ig]").value.trim(); corps.alertes_panneaupocket = d.querySelector("[data-al-pp]").value.trim();
        if ((corps.alertes_facebook_page && !/^\d{5,25}$/.test(corps.alertes_facebook_page)) || (corps.alertes_instagram && !/^\d{5,25}$/.test(corps.alertes_instagram))) { dire("Alertes : l'identifiant de la page Facebook et celui d'Instagram sont des nombres.", "ko"); return; }
      }
      if (choisis.indexOf("signalements") >= 0) {
        corps.signalements = lireSignal(d, pj);
        if (!corps.signalements.categories.length) { dire("Signalements : indiquez au moins une catégorie.", "ko"); return; }
        if (!corps.signalements.emails && corps.signalements.categories.some(function (k) { return !k.emails; })) { dire("Signalements : indiquez au moins les e-mails par défaut (qui reçoit les signalements).", "ko"); return; }
      }
      btn.disabled = true; dire("Enregistrement…");
      api("portail-enregistrer", corps).then(function (j) { dire(j.message || "Enregistré.", "ok"); return charger(true); })
        .then(dessiner).catch(function (e) { dire(e.message, "ko"); btn.disabled = false; });
    };
    return d;
  }
})();
