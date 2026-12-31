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
    ["question", "Chatbot mairie", "tuile « Poser une question » : chatbot clé en main (il apprend le site de la commune, la mairie répond à ce qu'il ne sait pas) ou chatbot déjà présent sur le site"],
    ["site", "Web (site de la mairie)", "tuile vers le site"],
    ["suivre", "Suivre la mairie", "Facebook, Instagram, PanneauPocket"],
    ["mails", "Mes mails (élus et agents)", "tuile de « Mes outils » qui ouvre la boîte mairie de la personne (Gmail, Outlook, webmail OVH…), son adresse déjà remplie. Plus besoin de configurer les téléphones. Aucun mot de passe enregistré"]
  ];
  /* Mes mails (16/12, demande de sixtine) : messagerie de la commune. « Détecter » lit les serveurs de courrier (MX) du domaine
     dans le navigateur (DNS public de Google), sans passer par n8n. Webmail par défaut selon l'hébergeur ; « {email} » = adresse de la personne. */
  var HEBERGEURS = [["google", "Google (Gmail)"], ["microsoft", "Microsoft (Outlook)"], ["ovh", "OVH"], ["autre", "Autre"]];
  var WEBMAIL = { google: "", microsoft: "", ovh: "https://mail.ovh.net/", autre: "" };
  function domaineDe(r) { var u = (r && (r.alertes_site || r.actus_url)) || ""; var m = u.match(/^https?:\/\/(?:www\.)?([^\/:]+)/i); return m ? m[1].toLowerCase() : ""; }
  function blocMails(r) {
    var h = (r && r.mails_hebergeur) || "";
    return '<div class="po-bloc" data-bloc="mails"><p class="petit" style="margin:0 0 6px">La tuile s\'affiche pour chaque élu ou agent qui a une <b>adresse e-mail dans l\'onglet Agents</b>. Elle ouvre sa boîte mairie ; il tape son mot de passe la première fois, puis le téléphone s\'en souvient. Rien n\'est enregistré chez nous.</p>'
      + '<label class="petit">Domaine des adresses de la mairie</label><input type="text" data-ml-domaine placeholder="mairie-exemple.fr" value="' + esc(domaineDe(r)) + '"><button type="button" class="second" data-ml-detecter>Détecter</button><div data-ml-resultat class="petit"></div>'
      + '<p class="petit" style="margin:10px 0 4px"><b>Messagerie de la commune</b></p><div class="po-ags">' + HEBERGEURS.map(function (x) {
        return '<label class="po-ag"><input type="radio" name="ml-heb-' + esc((r && r.commune) || "") + '" data-ml-heb value="' + x[0] + '"' + (h === x[0] ? " checked" : "") + '>' + esc(x[1]) + '</label>'; }).join("") + '</div>'
      + '<label class="petit">Adresse du webmail (vide = celle de Google ou Microsoft, avec l\'adresse de la personne déjà remplie ; « {email} » = son adresse)</label>'
      + '<input type="url" data-ml-webmail placeholder="https://…" value="' + esc((r && r.mails_webmail) || (h ? WEBMAIL[h] : "")) + '"></div>';
  }
  function brancherBlocMails(d) {
    var bt = d.querySelector("[data-ml-detecter]"); if (!bt) return;
    Array.prototype.forEach.call(d.querySelectorAll("[data-ml-heb]"), function (x) { x.onchange = function () { var w = d.querySelector("[data-ml-webmail]"); if (!w.value || /mail\.ovh\.net/.test(w.value)) w.value = WEBMAIL[x.value] || ""; }; });
    bt.onclick = function () {
      var dom = d.querySelector("[data-ml-domaine]").value.trim().toLowerCase().replace(/^.*@/, "").replace(/^https?:\/\//, "").replace(/\/.*$/, ""), res = d.querySelector("[data-ml-resultat]");
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom)) { res.textContent = "Indiquez le domaine, par exemple mairie-albon.fr."; return; }
      bt.disabled = true; res.textContent = "Recherche…";
      fetch("https://dns.google/resolve?name=" + encodeURIComponent(dom) + "&type=MX").then(function (x) { return x.json(); }).then(function (j) {
        var mx = (j.Answer || []).filter(function (a) { return a.type === 15; }).map(function (a) { return String(a.data).split(" ").pop().replace(/\.$/, "").toLowerCase(); });
        if (!mx.length) { res.textContent = "Aucun serveur de courrier trouvé pour " + dom + "."; return; }
        var t = mx.join(" "), heb = /google\.com|googlemail/.test(t) ? "google" : /outlook\.com|office365|microsoft/.test(t) ? "microsoft" : /ovh\.net|ovh\.com/.test(t) ? "ovh" : "autre";
        var rb = d.querySelector('[data-ml-heb][value="' + heb + '"]'); rb.checked = true; rb.onchange();
        res.innerHTML = '<span class="po-ok">Trouvé : ' + esc(HEBERGEURS.filter(function (x) { return x[0] === heb; })[0][1]) + '</span> <span style="opacity:.6">(' + esc(mx[0]) + ')</span>' + (heb === "autre" ? " : indiquez l'adresse du webmail." : "");
      }).catch(function () { res.textContent = "Recherche impossible pour le moment : choisissez la messagerie à la main."; }).then(function () { bt.disabled = false; });
    };
  }
  /* Nom et icône des tuiles habitants, réglables par commune (15/12, demande de sixtine : « Météo des points de tri » → « Poubelles »). */
  var TUILES = ["signalements", "salles", "actualites", "meteo", "question", "site"], TUILE_ID = { signalements: "signaler" };
  var ICONES = [["", "icône d'origine"], ["poubelle", "poubelle"], ["tri", "tri / recyclage"], ["meteo", "conteneur et soleil"], ["salles", "calendrier"], ["actualites", "journal"], ["question", "bulle"], ["site", "globe"], ["signaler", "appareil photo"]];
  function blocTuile(m, r) {
    var id = TUILE_ID[m[0]] || m[0], o = (r && r.tuiles && r.tuiles[id]) || {};
    return '<details class="po-bloc po-tuile" data-bloc="' + m[0] + '-tuile"' + (o.titre || o.icone ? " open" : "") + '><summary class="petit">Nom et icône de la tuile' + (o.titre ? " : « " + esc(o.titre) + " »" : "") + '</summary>'
      + '<label class="petit">Nom affiché (vide = « ' + esc(m[1]) + ' »)</label><input type="text" maxlength="40" data-tu-titre="' + id + '" placeholder="' + esc(m[1]) + '" value="' + esc(o.titre || "") + '">'
      + '<label class="petit">Icône</label><select data-tu-icone="' + id + '">' + ICONES.map(function (x) { return '<option value="' + x[0] + '"' + ((o.icone || "") === x[0] ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select></details>";
  }
  /* Page de secours du site (31/12, demande de LAURENT) : si le site est en panne, l'appli ouvre cette page à sa place.
     Gardée avec la tuile « site » (tuiles.site.secours). Le bloc ne s'affiche que si le serveur sait l'enregistrer (page_secours). */
  function blocSecours(r) {
    var s = (r && r.tuiles && r.tuiles.site && r.tuiles.site.secours) || {}, m = s.mode || "auto";
    return '<div class="po-bloc" data-bloc="site-secours"><p class="petit" style="margin:0 0 6px"><b>Page de secours</b> : si le site de la mairie est en panne, l\'appli ouvre cette page à sa place (tuile, actualités, alertes, événements), puis revient toute seule au site.</p>'
      + '<label class="petit">Adresse de la page de secours (vide = le dossier « secours » de l\'appli s\'il existe, sinon rien ne change)</label><input type="url" data-se-url placeholder="https://…" value="' + esc(s.url || "") + '">'
      + '<label class="petit">Bascule</label><select data-se-mode>' + [["auto", "Automatique : quand le site ne répond plus"], ["maintenant", "Maintenant : même si le site répond (site piraté, travaux)"], ["jamais", "Jamais"]].map(function (x) {
        return '<option value="' + x[0] + '"' + (m === x[0] ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + '</select>'
      + '<button type="button" class="second" data-se-tester data-wp="' + (!s.mode ? "" : s.wordpress === false ? "non" : "oui") + '">Tester</button><div data-se-resultat class="petit"></div></div>';
  }
  /* Tester : depuis ce navigateur, sans passer par n8n. L'adresse du site est celle de l'appli de la commune (config.json). */
  function brancherSecours(d, c, pj) {
    var bt = d.querySelector("[data-se-tester]"); if (!bt) return;
    var ch = d.querySelector("[data-se-url]"), res = d.querySelector("[data-se-resultat]"), app = String((pj && pj.adresse) || "").replace(/\/?$/, "/");
    var lire = function (u, o) { var k = new AbortController(), t = setTimeout(function () { k.abort(); }, 10000); return fetch(u, Object.assign({ cache: "no-store", signal: k.signal }, o || {})).then(function (x) { clearTimeout(t); return x; }, function () { clearTimeout(t); return null; }); };
    bt.onclick = function () {
      var u = ch.value.trim(); if (u && !/^https:\/\//.test(u)) { res.textContent = "L'adresse doit commencer par https://"; return; }
      var p = u || app + "secours/", l = []; bt.disabled = true; res.textContent = "Vérification…";
      lire(p).then(function (x) { return x || lire(p, { mode: "no-cors" }); }).then(function (x) {
        l.push(x && (x.ok || x.type === "opaque") ? '<span class="po-ok">Page de secours trouvée</span> : ' + esc(p) : "Page de secours introuvable : " + esc(p));
        return lire(app + "config.json").then(function (y) { return y && y.ok ? y.json() : null; });
      }).then(function (cf) {
        var s = cf && cf.habitants && cf.habitants.site; if (!s) { l.push("L'appli de cette commune n'a pas d'adresse de site : la bascule ne sert à rien pour le moment."); return; }
        return lire(new URL("wp-json/?_fields=name", s).href).then(function (y) {
          if (y && y.ok) { bt.dataset.wp = "oui"; l.push('<span class="po-ok">Site WordPress</span> (' + esc(s) + ") : une page d'erreur et un arrêt complet seront vus."); return; }
          return lire(s, { mode: "no-cors" }).then(function (z) {
            if (z && bt.dataset.wp === "oui" && !confirm("Ce site était reconnu comme un site WordPress, et il ne répond plus comme tel.\n\nS'il est en panne en ce moment, touchez Annuler : rien ne change.\nS'il a été remplacé par un autre type de site, touchez OK.")) l.push("Site WordPress en erreur (" + esc(s) + ") : le réglage est gardé.");
            else if (z) { bt.dataset.wp = "non"; l.push("Site d'un autre type, ou WordPress en erreur (" + esc(s) + ") : seul un arrêt complet du site sera vu. Refaites « Tester » quand le site marche."); }
            else l.push("Le site ne répond pas en ce moment (" + esc(s) + ") : refaites « Tester » quand il marche.");
          });
        });
      }).then(function () { res.innerHTML = l.join("<br>"); }, function () { res.textContent = "Vérification impossible pour le moment."; }).then(function () { bt.disabled = false; });
    };
  }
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
  st.textContent = ".po-ac{position:relative}.po-ac-l{position:absolute;z-index:20;left:0;right:0;top:100%;margin:2px 0 0;padding:4px 0;list-style:none;background:#fff;border:1px solid var(--trait);border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.15);max-height:260px;overflow:auto}"
    + ".po-ac-l li{padding:8px 12px;cursor:pointer;font-size:14px}.po-ac-l li small{opacity:.6;margin-left:6px}.po-ac-l li.sel,.po-ac-l li:hover{background:#EAF2EC}"
    + ".po-ags{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;margin:0 0 8px}.po-ag{display:inline-flex;gap:6px;align-items:center;font-weight:400}.po-ag input{width:16px;height:16px;margin:0}.po-cat{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) auto;gap:6px;align-items:center;margin:0 0 6px}.po-cat input{margin:0}.po-x{border:0;background:none;font-size:16px;cursor:pointer;padding:6px;color:var(--ko,#B3261E)}"
    + ".po-grille{border-collapse:collapse;font-size:13px}.po-grille th{font-weight:600;padding:4px 10px;text-align:center;border-bottom:1px solid var(--trait)}.po-grille td{padding:3px 10px;border-bottom:1px solid var(--trait)}.po-grille td:not(:first-child){text-align:center}.po-grille input{width:16px;height:16px;margin:0}"
    + "[data-out-grille]{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}.po-grille{width:100%}.po-grille th{font-size:12px;line-height:1.2;padding:4px 6px;min-width:44px}.po-grille td{padding:3px 6px}"
    + ".po-grille td:first-child,.po-grille th:first-child{position:sticky;left:0;background:var(--carte,#fff);z-index:1;text-align:left;min-width:0;min-width:84px;max-width:40vw;overflow-wrap:break-word}.po-grille th:not(:first-child){hyphens:auto;-webkit-hyphens:auto;padding:4px 3px}.po-grille td:not(:first-child){padding:3px 3px}.po-ags[hidden]{display:none!important}.po-coul{display:flex;align-items:center;gap:10px;margin:6px 0;font-weight:400}.po-coul input[type=color]{width:46px!important;height:36px;padding:0;border:1px solid var(--trait);border-radius:8px;background:#fff;flex:none}.po-coul span{display:flex;flex-direction:column}.po-coul small{color:var(--doux)}.po-coul-ap{display:flex;gap:8px;align-items:center;margin:8px 0}.po-coul-t{color:#fff;font-weight:700;padding:8px 14px;border-radius:8px}.po-coul-tu{padding:14px 18px;border-radius:10px;font-weight:700;color:#17241D}.po-sep td{position:static!important;background:none!important;padding:12px 4px 4px!important;font-weight:700;color:var(--vert,#1F3A2E);text-align:left!important;border-bottom:2px solid var(--trait)}.po-ref td:first-child{background:#FFF8E1}.po-grille td small{display:block;font-size:11px;color:var(--doux,#666);font-weight:400}"
    + ".po-coches{display:flex;flex-direction:column;gap:6px;margin:4px 0 8px}.po-coche{display:flex!important;align-items:center;gap:8px;margin:0!important;color:var(--encre)}.po-coche input{width:18px!important;height:18px;flex:none;margin:0}"
    + ".po-renvoi{margin:12px 0 4px;padding:8px 10px;background:#F4F7F4;border-radius:8px}"
    + "#po-liste .po-l{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--trait)}"
    + "#po-liste .po-l b{font-size:15px}#po-liste .po-etat{flex:1 1 200px;font-size:13px;opacity:.8}"
    + "#po-liste .po-d{padding:10px 0 16px;border-bottom:1px solid var(--trait)}#po-liste .po-mod{display:flex;gap:10px;align-items:flex-start;padding:6px 0}"
    + "#po-liste .po-mod input{width:auto;margin-top:3px}#po-liste .po-mod small{display:block;opacity:.7}#po-liste .po-bloc{margin:8px 0 4px 28px;padding:10px;border-radius:10px;background:#F4F1EA}"
    + "#po-liste .po-bloc input[type=url]{margin:4px 0}#po-liste .po-ok{color:var(--vert);font-weight:700}#po-liste ul{margin:6px 0 0;padding-left:18px}#po-liste .po-sugg{display:inline-block;margin:2px 2px;padding:3px 9px;border-radius:14px;border:1px solid #2E7D4F;background:#EAF3EC;color:#1F3A2E;font-size:12.5px;cursor:pointer;width:auto}#po-liste .po-tuile{padding:6px 10px;background:none;border:1px dashed #D8D2C4}#po-liste .po-tuile summary{cursor:pointer}#po-liste .po-tuile[open]{background:#F4F1EA}#po-liste .po-tuile select{max-width:260px}";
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
    PO_CHARGE = api("portail-liste", {}).then(function (j) { PO = { portails: j.portails || [], secours: j.page_secours === true }; return PO; })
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
  /* Autres problèmes proposés (15/12, demande de sixtine) : un appui les ajoute ; au-delà des 6 premières, les catégories
     sont dans la liste « Autre problème » de l'appli. Chacune a son petit dessin (choisi d'après son nom). */
  // Numéros utiles proposés en un appui (17/12, sixtine : urgences + numéros quelconques saisis librement).
  var APPELS_SUGG = [["Pompiers", "18"], ["SAMU", "15"], ["Gendarmerie", "17"], ["Urgences (européen)", "112"], ["Urgence gaz GRDF", "0800473333"]];
  var CATS_SUGG = ["Stationnement gênant", "Tag, graffiti", "Mobilier urbain abîmé", "Fuite d'eau, inondation", "Signalisation, feu", "Animal errant ou mort", "Déjections canines", "Bruit, nuisance", "Neige, verglas"];
  function blocSignal(g) {
    g = g || {}; var s = g.seuils || [3, 5];
    var cats = g.categories && g.categories.length ? g.categories : CATS_DEFAUT.map(function (n) { return { nom: n, emails: "" }; });
    var num = function (cle, v, min, max, lib) { return '<label class="petit" style="display:inline-block;margin-right:14px">' + lib + ' <input type="number" data-sg="' + cle + '" min="' + min + '" max="' + max + '" value="' + esc(v) + '" style="width:5em"></label>'; };
    var mel = function (cle, v, ph) { return '<div class="po-ac"><input type="text" inputmode="email" autocomplete="off" spellcheck="false" data-sg="' + cle + '" data-emails placeholder="' + ph + '" value="' + esc(v || "") + '"></div>'; };
    return '<div class="po-bloc" data-bloc="signalements"><p class="petit" style="margin:0 0 6px">Les photos restent privées (dossier « photos privées » de la commune sur le Drive), jamais publiées. Les habitants ne donnent pas leur nom.</p>'
      + '<label class="petit">Catégories (20 au plus) et e-mails du service qui reçoit chacune (vide = e-mails par défaut). Les <b>6 premières</b> sont les grandes tuiles de l\'appli, les suivantes sont dans la liste « Autre problème ». Les adresses se complètent : tapez le début.</label>'
      + '<div data-sg-cats>' + cats.slice(0, 20).map(ligneCat).join("") + '</div>'
      + '<button type="button" class="second" data-sg-ajout style="padding:4px 10px;font-size:13px">+ Ajouter une catégorie</button>'
      + '<p class="petit" style="margin:8px 0 4px">Idées (un appui pour ajouter) : <span data-sg-sugg>' + CATS_SUGG.filter(function (n) { return !cats.some(function (k) { return String(k.nom).toLowerCase() === n.toLowerCase(); }); })
        .map(function (n) { return '<button type="button" class="po-sugg" data-sugg="' + esc(n) + '">+ ' + esc(n) + '</button>'; }).join(" ") + '</span></p>'
      /* Une seule façon de régler qui a accès (17/12, sixtine : « je ne comprends pas les cases cochées ») : la grille « Qui voit quoi ».
         La liste reste dans la page, cachée, synchronisée avec la grille (elle sert si la grille n'a pas encore la colonne). */
      + '<p class="petit po-renvoi">👉 Qui y a accès : grille <b>« Qui voit quoi dans Mes outils »</b> plus bas (colonne « Signalements »), ou pastilles de l\'onglet Agents. Le code administrateur commun y a toujours accès.</p>'
      + '<div data-sg-agents class="po-ags petit" hidden>Chargement des agents…</div>'
      + '<p class="petit" style="margin:12px 0 4px"><b>📞 Numéros à appeler par les agents</b> : quand un agent de la mairie signale un problème depuis l\'appli (connecté avec son code), ces boutons « Appeler » lui sont proposés. Un par ligne : <i>Libellé : numéro</i> (libellé libre, 20 numéros au plus, numéros courts acceptés). Jamais montrés aux habitants.</p>'
      + '<textarea data-sg-appels rows="4" style="width:100%" placeholder="le maire : 06 12 34 56 78&#10;le responsable technique : 06 98 76 54 32">' + esc((g.appels || []).map(function (a) { return a.nom + " : " + a.tel; }).join("\n")) + '</textarea>'
      + '<p class="petit" style="margin:4px 0 8px">Numéros utiles (un appui pour ajouter) : ' + APPELS_SUGG.filter(function (a) { return !(g.appels || []).some(function (k) { return String(k.tel) === a[1]; }); })
        .map(function (a) { return '<button type="button" class="po-sugg" data-sugg-appel="' + esc(a[0] + " : " + a[1]) + '">+ ' + esc(a[0]) + ' (' + esc(a[1]) + ')</button>'; }).join(" ") + '</p>'
      + '<label class="petit">E-mails par défaut (catégories sans e-mail)</label>' + mel("emails", g.emails, "mairie@exemple.fr, technique@exemple.fr")
      + '<label class="petit">Élus prévenus quand un problème devient urgent</label>' + mel("elus", g.elus, "maire@exemple.fr")
      + '<p class="petit" style="margin:10px 0 4px"><b>Signalé plusieurs fois</b> (même catégorie, moins de ' + esc(g.rayon || 50) + ' m, téléphones différents) : nouvel e-mail à chaque seuil.</p>'
      + num("haute", s[0], 2, 50, "Priorité haute à") + num("urgente", s[1], 3, 100, "Urgent à")
      + '<p class="petit" style="margin:10px 0 4px"><b>Effacement</b> des photos, commentaires et e-mails, et <b>limite</b> d\'envois par téléphone.</p>'
      + num("effacement", g.effacement || 3, 1, 24, "Mois après la clôture") + num("limite_jour", g.limite_jour || 100, 1, 500, "Limite anti-abus : signalements par jour et par téléphone")
      + '<p class="petit" style="margin:12px 0 4px"><b>Référents de quartier</b> : après chaque signalement, l\'habitant est invité à devenir référent (photos des poubelles pour la météo, signalements de son quartier). Son accès s\'ouvre tout de suite s\'il est dans la commune ; ses envois passent en priorité après 3 photos ou signalements utiles. Pour le retirer : « Gérer l\'équipe » dans l\'appli.</p>'
      + '<label class="petit" style="display:block"><input type="checkbox" data-sg-ref style="width:auto"' + (g.referents === false ? "" : " checked") + '> Proposer aux habitants de devenir référent</label>'
      + '<label class="petit" style="display:block"><input type="checkbox" data-sg-reftest style="width:auto"' + (g.referents_test === true ? " checked" : "") + '> Mode test : on peut redemander à devenir référent (à décocher à l\'ouverture)</label>'
      + num("rayon_referent", g.rayon_referent || 800, 100, 5000, "« Mon quartier » : rayon en mètres")
      + '<input type="hidden" data-sg="rayon" value="' + esc(g.rayon || 50) + '"></div>';
  }
  /* Chatbot (16/12) : clé en main par défaut, identique pour toutes les communes (décision de sixtine : Albon y passe aussi).
     Il relit chaque nuit le site de la commune (sans IA) + Salles et Agenda ; ce qu'il ne sait pas est transmis à la mairie,
     qui répond dans l'appli (« Questions des habitants », Mes outils). Un référent désigné par la mairie est obligatoire. */
  function blocChatbot(g, r) {
    g = g || {};
    var mode = g.mode || "cle", src = g.sources || {};
    var siteDef = g.site || (r && r.alertes_site) || (r && r.actus_url ? String(r.actus_url).replace(/^(https:\/\/[^\/]+).*$/, "$1/") : "");
    var num = function (cle, v, min, max, lib) { return '<label class="petit" style="display:inline-block;margin-right:14px">' + lib + ' <input type="number" data-cb="' + cle + '" min="' + min + '" max="' + max + '" value="' + esc(v) + '" style="width:6em"></label>'; };
    var coche = function (cle, on, lib) { return '<label class="petit po-coche"><input type="checkbox" data-cb-src="' + cle + '"' + (on !== false ? " checked" : "") + '> ' + lib + '</label>'; };
    return '<div class="po-bloc" data-bloc="question">'
      + '<label class="petit">Type de chatbot</label><select data-cb="mode">'
      + [["cle", "Clé en main (recommandé) : il apprend le site de la commune"], ["site", "Chatbot déjà présent sur le site de la mairie"], ["aucun", "Aucun : la tuile ouvre seulement son lien"]]
        .map(function (x) { return '<option value="' + x[0] + '"' + (mode === x[0] ? " selected" : "") + '>' + esc(x[1]) + '</option>'; }).join("") + '</select>'
      + '<div data-cb-zone="site"><label class="petit">Adresse du chatbot du site (webhook https://…)</label><input type="url" data-cb="endpoint_site" value="' + esc(g.endpoint_site || "") + '"></div>'
      + '<div data-cb-zone="cle">'
      + '<label class="petit">Site de la mairie (relu chaque nuit, sans IA)</label><input type="url" data-cb="site" placeholder="https://www.mairie-exemple.fr/" value="' + esc(siteDef) + '">'
      + '<label class="petit">Pages à ne pas lire (morceaux d\'adresse, séparés par des virgules, facultatif)</label><input type="text" data-cb="exclure" placeholder="/archives/, /mentions-legales/" value="' + esc((g.exclure || []).join(", ")) + '">'
      + '<p class="petit" style="margin:10px 0 4px"><b>Il apprend aussi</b> (décochez ce qu\'il ne doit pas connaître) :</p><div class="po-coches">' + coche("salles", src.salles, "les salles à louer (prix seulement s\'ils sont publics)") + coche("agenda", src.agenda, "les événements à venir") + coche("actus", src.actus, "les actualités du site") + '</div>'
      + '<label class="petit">Message d\'accueil (facultatif)</label><input type="text" data-cb="accueil" maxlength="300" placeholder="Bonjour ! Posez votre question sur la commune…" value="' + esc(g.accueil || "") + '">'
      + '<p class="petit" style="margin:12px 0 4px"><b>Référent désigné par la mairie (obligatoire)</b> : il reçoit les questions que le chatbot ne sait pas traiter et y répond dans l\'appli.</p>'
      + '<select data-cb="referent"><option value="">Choisir…</option></select>'
      + '<p class="petit po-renvoi">👉 Qui y a accès : grille <b>« Qui voit quoi dans Mes outils »</b> plus bas (colonne « Chatbot mairie »), ou pastilles de l\'onglet Agents. Le code administrateur commun et le référent y ont toujours accès.</p>'
      + '<div class="po-ags" data-cb-agents hidden>Lecture des agents…</div>'
      + '<label class="petit" style="display:block;margin-top:8px"><input type="checkbox" data-cb="ajouter"' + (g.ajouter !== false ? " checked" : "") + '> Les réponses de la mairie sont réutilisées par le chatbot (case cochée par défaut à chaque réponse)</label>'
      + '<p class="petit" style="margin:12px 0 4px"><b>Fonctionnement et facturation</b></p>'
      + '<label class="petit" style="display:inline-block;margin-right:14px">Modèle <select data-cb="modele"><option value="haiku"' + (g.modele !== "sonnet" ? " selected" : "") + '>Haiku (recommandé, ≈ 3 €/an d\'IA)</option><option value="sonnet"' + (g.modele === "sonnet" ? " selected" : "") + '>Sonnet (≈ 40 €/an)</option></select></label>'
      + num("limite_mois", g.limite_mois || 1000, 10, 20000, "Questions par mois au plus") + num("conservation", g.conservation || 6, 1, 12, "Questions gardées (mois)")
      + '<br>' + num("tarif", g.tarif == null ? 90 : g.tarif, 0, 10000, "Tarif € HT / an")
      + '<label class="petit" style="display:inline-block;margin-right:14px">Engagement <select data-cb="engagement"><option value="aucun"' + (g.engagement !== "6ans" ? " selected" : "") + '>Sans engagement</option><option value="6ans"' + (g.engagement === "6ans" ? " selected" : "") + '>6 ans</option></select></label>'
      + '<label class="petit" style="display:inline-block">Fin d\'engagement <input type="date" data-cb="engagement_fin" value="' + esc(g.engagement_fin || "") + '"></label>'
      + '<label class="petit" style="display:block;margin-top:8px">Page « Mentions légales » de la commune (lien sous le chatbot, facultatif)</label><input type="url" data-cb="mentions" value="' + esc(g.mentions || "") + '">'
      + '<div style="margin-top:8px"><button type="button" class="second" data-cb-relire>Relire le site maintenant</button> <span class="petit" data-cb-relu>' + (g.mode === "cle" ? "Relu chaque nuit vers 2 h 40." : "Enregistrez d\'abord les réglages.") + '</span></div>'
      + '</div></div>';
  }
  function brancherChatbot(d, com, g) {
    var sel = d.querySelector('[data-cb="mode"]'); if (!sel) return;
    var zones = function () { Array.prototype.forEach.call(d.querySelectorAll("[data-cb-zone]"), function (z) { z.hidden = z.dataset.cbZone !== sel.value; }); };
    sel.onchange = zones; zones();
    var choisis = ((g && g.agents) || []).map(function (x) { return String(x).toUpperCase(); }), ref = String((g && g.referent) || "").toUpperCase();
    var za = d.querySelector("[data-cb-agents]"), sr = d.querySelector('[data-cb="referent"]');
    agentsCommune(com).then(function (ags) {
      var actifs = ags.filter(function (a) { return !a.actif || a.actif === "oui"; });
      sr.innerHTML = '<option value="">Choisir…</option>' + actifs.map(function (a) { var c = String(a.code).toUpperCase(); return '<option value="' + esc(c) + '"' + (c === ref ? " selected" : "") + '>' + esc(a.nom || "(sans nom)") + '</option>'; }).join("");
      za.innerHTML = actifs.length ? actifs.map(function (a) { var c = String(a.code).toUpperCase(); return '<label class="po-ag"><input type="checkbox" data-cb-ag value="' + esc(c) + '"' + (choisis.indexOf(c) >= 0 ? " checked" : "") + '><span>' + esc(a.nom || "(sans nom)") + '</span></label>'; }).join("") : "Aucun agent pour cette commune (onglet Agents).";
      za.dataset.pret = "1";
    }).catch(function (e) { za.textContent = "Liste des agents indisponible (" + e.message + ") : les droits actuels sont gardés."; if (ref) sr.innerHTML = '<option value="' + esc(ref) + '" selected>Référent actuel</option>'; });
    d.querySelector("[data-cb-relire]").onclick = function () {
      var btn = this, out = d.querySelector("[data-cb-relu]"); btn.disabled = true; out.textContent = "Envoi…";
      if (!PAV.apiChatbotRelire) { out.textContent = "Console à recharger."; btn.disabled = false; return; }
      PAV.apiChatbotRelire({ commune: com }).then(function (j) { out.textContent = j.message || "Relecture lancée."; }, function (e) { out.textContent = e.message; }).then(function () { btn.disabled = false; });
    };
  }
  function lireChatbot(d) {
    var v = function (k) { var x = d.querySelector('[data-cb="' + k + '"]'); return !x ? "" : x.type === "checkbox" ? x.checked : String(x.value).trim(); };
    var o = { mode: v("mode"), endpoint_site: v("endpoint_site"), site: v("site"), exclure: v("exclure"), accueil: v("accueil"), referent: v("referent"), ajouter: v("ajouter"),
      modele: v("modele"), limite_mois: +v("limite_mois") || 1000, conservation: +v("conservation") || 6, tarif: +v("tarif"), engagement: v("engagement"), engagement_fin: v("engagement_fin"), mentions: v("mentions"), sources: {} };
    Array.prototype.forEach.call(d.querySelectorAll("[data-cb-src]"), function (x) { o.sources[x.dataset.cbSrc] = x.checked; });
    var za = d.querySelector("[data-cb-agents]");
    if (za && za.dataset.pret) o.agents = Array.prototype.filter.call(za.querySelectorAll("[data-cb-ag]"), function (x) { return x.checked; }).map(function (x) { return x.value; });
    return o;
  }
  function ligneCat(k) {
    return '<div class="po-cat" data-sg-cat><input type="text" data-sg-nom maxlength="40" placeholder="Catégorie" value="' + esc(k.nom || "") + '">'
      + '<div class="po-ac"><input type="text" inputmode="email" autocomplete="off" spellcheck="false" data-sg-mails data-emails placeholder="e-mails du service (facultatif)" value="' + esc(k.emails || "") + '"></div>'
      + '<button type="button" class="po-x" data-sg-suppr title="Retirer cette catégorie" aria-label="Retirer cette catégorie">✕</button></div>';
  }
  function lireSignal(d, pj) {
    var v = function (k) { var x = d.querySelector('[data-sg="' + k + '"]'); return x ? propre(x.value) : ""; };
    var cats = Array.prototype.map.call(d.querySelectorAll("[data-sg-cat]"), function (l) { return { nom: l.querySelector("[data-sg-nom]").value.trim(), emails: propre(l.querySelector("[data-sg-mails]").value) }; })
      .filter(function (k) { return k.nom; }).slice(0, 20);
    var za = d.querySelector("[data-sg-agents]"), agents;
    if (za && za.dataset.pret) agents = Array.prototype.filter.call(za.querySelectorAll("[data-sg-ag]"), function (x) { return x.checked; }).map(function (x) { return x.value; });
    var appels = String((d.querySelector("[data-sg-appels]") || {}).value || "").split("\n").map(function (l) { var m = l.split(":"); var tel = (m.pop() || "").replace(/[^\d+]/g, ""); return { nom: m.join(":").trim(), tel: tel }; })
      .filter(function (a) { return a.nom && /^\+?\d{2,15}$/.test(a.tel); }).slice(0, 20);
    return { appels: appels, agents: agents, categories: cats, emails: v("emails"), elus: v("elus"), seuils: [+v("haute") || 3, +v("urgente") || 5], rayon: +v("rayon") || 50, effacement: +v("effacement") || 3, limite_jour: +v("limite_jour") || 100,
      appli: (pj && /^https:\/\//.test(pj.adresse || "")) ? pj.adresse : "",
      referents: !!(d.querySelector("[data-sg-ref]") || {}).checked, referents_test: !!(d.querySelector("[data-sg-reftest]") || {}).checked, rayon_referent: +v("rayon_referent") || 800 };
  }
  /* Adresses : séparées par des virgules, nettoyées ; mauvaises adresses listées avant l'enregistrement. */
  var MAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;
  function propre(t) { return String(t || "").split(/[,;\s]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean).join(", "); }
  function mauvaises(sg) {
    var l = [sg.emails, sg.elus].concat(sg.categories.map(function (k) { return k.emails; })).join(",").split(/,\s*/).filter(Boolean);
    return l.filter(function (x) { return !MAIL.test(x); });
  }

  /* Complétion des adresses e-mail (demande de sixtine) : contacts de la commune (onglet Clients), adresses déjà saisies
     dans ce bloc et dans les autres communes, et, dès « @ », les domaines connus (ex. @mairie-albon.fr).
     ↑ ↓ pour choisir, Entrée ou Tab pour prendre, Échap pour fermer. Plusieurs adresses : séparées par des virgules. */
  var CONNUES = {}, AGENTS = {};
  function agentsCommune(com) {
    if (!AGENTS[com]) AGENTS[com] = PAV.api("agents", { commune: com }).then(function (j) { return j.agents || []; }).catch(function (e) { delete AGENTS[com]; throw e; });
    return AGENTS[com];
  }
  function dessinerAgents(d, com, choisis) {
    var za = d.querySelector("[data-sg-agents]"); if (!za) return;
    agentsCommune(com).then(function (ags) {
      if (!ags.length) { za.textContent = "Aucun agent pour cette commune (onglet Agents)."; za.dataset.pret = "1"; return; }
      za.innerHTML = ags.map(function (a) {
        var off = a.actif && a.actif !== "oui";
        return '<label class="po-ag"' + (off ? ' style="opacity:.55"' : "") + '><input type="checkbox" data-sg-ag value="' + esc(a.code) + '"' + (choisis.indexOf(String(a.code).toUpperCase()) >= 0 ? " checked" : "") + '>'
          + '<span>' + esc(a.nom || "(sans nom)") + (off ? " · suspendu" : "") + '</span></label>';
      }).join("") + '<button type="button" class="second" data-sg-tous style="padding:2px 10px;font-size:12px">Tout cocher</button>';
      za.dataset.pret = "1";
      za.querySelector("[data-sg-tous]").onclick = function () { var l = za.querySelectorAll("[data-sg-ag]"), tous = Array.prototype.every.call(l, function (x) { return x.checked; }); Array.prototype.forEach.call(l, function (x) { x.checked = !tous; }); this.textContent = tous ? "Tout cocher" : "Tout décocher"; };
    }).catch(function (e) { za.textContent = "Liste des agents indisponible (" + e.message + ") : les droits actuels sont gardés."; });
  }
  /* Onglet Agents : pastille « Signalements » de chaque agent (droit activable agent par agent, demande de sixtine du 15/12).
     Renvoie null si le module n'est pas ouvert dans la commune, sinon true / false. */
  PAV.portailSignalDroit = function (com, code) {
    return charger().then(function () { var r = reglage(com); if (!r || (r.modules || []).indexOf("signalements") < 0) return null;
      return ((r.signalements || {}).agents || []).indexOf(String(code).toUpperCase()) >= 0; });
  };
  PAV.portailSignalBasculer = function (com, code, on) {
    return charger(true).then(function () {
      var r = reglage(com); if (!r || (r.modules || []).indexOf("signalements") < 0) throw new Error("Module Signalements pas ouvert pour cette commune (onglet Appli mairie).");
      var sg = JSON.parse(JSON.stringify(r.signalements || {})), l = (sg.agents || []).filter(function (x) { return x !== String(code).toUpperCase(); });
      if (on) l.push(String(code).toUpperCase()); sg.agents = l;
      var corps = { commune: com, depot: r.depot, modules: r.modules, actus_type: r.actus_type || "", actus_url: r.actus_url || "", agenda_type: r.agenda_type || "", agenda_url: r.agenda_url || "",
        facebook: r.facebook || "", instagram: r.instagram || "", panneaupocket: r.panneaupocket || "", signalements: sg, tuiles: r.tuiles,
        alertes_site: r.alertes_site || "", alertes_identifiant: r.alertes_identifiant || "", alertes_motdepasse: "", alertes_facebook_page: r.alertes_facebook_page || "", alertes_instagram: r.alertes_instagram || "", alertes_panneaupocket: "",
        mails_hebergeur: r.mails_hebergeur || "", mails_webmail: r.mails_webmail || "" };
      return api("portail-enregistrer", corps).then(function () { return charger(true); }).then(function () { if (OUVERT === com) dessiner(); return on; });
    });
  };
  /* Tuiles de « Mes outils » réglables agent par agent (16/12, demande de sixtine : grille dans Appli mairie + cases dans Agents).
     Alertes et Mes mails : liste « outils » (colonne Q) ; sans liste, la règle d'avant (alertes : élus et agents de l'Agenda,
     gestionnaires des salles, administrateurs terrain ; mails : tout le monde). Signalements et Chatbot : leurs listes d'agents.
     On n'enregistre une liste que si elle diffère de la règle automatique : un nouvel agent garde alors les droits par défaut. */
  var OUTILS = [["alertes", "Lancer une alerte"], ["signalements", "Signalements"], ["chatbot", "Chatbot mairie"], ["mails", "Mes mails"], ["equipe", "Gérer l'équipe"]];
  function outilAuto(o, a) { return o === "equipe" ? !a.referent && !!(a.admin || a.agenda === "admin") : o === "mails" ? !a.referent : o === "alertes" ? !!(a.admin || a.agenda === "oui" || a.agenda === "admin" || a.salles === "gestion") : false; }
  function outilsDispo(r) {
    var m = (r && r.modules) || [];
    return OUTILS.filter(function (x) { return x[0] === "equipe" ? true : x[0] === "chatbot" ? m.indexOf("question") >= 0 && ((r.chatbot || {}).mode === "cle") : m.indexOf(x[0]) >= 0; });
  }
  function outilListe(r, o, ags) {   /* codes qui ont le droit aujourd'hui (liste enregistrée, sinon règle automatique) */
    var up = function (l) { return (l || []).map(function (x) { return String(x).toUpperCase(); }); };
    if (o === "signalements") return up((r.signalements || {}).agents);
    if (o === "chatbot") return up((r.chatbot || {}).agents).concat((r.chatbot || {}).referent ? [String(r.chatbot.referent).toUpperCase()] : []);
    var l = (r.outils || {})[o];
    return Array.isArray(l) ? up(l) : ags.filter(function (a) { return outilAuto(o, a); }).map(function (a) { return String(a.code).toUpperCase(); });
  }
  function outilAEnvoyer(o, codes, ags) {   /* null = règle automatique */
    var auto = ags.filter(function (a) { return outilAuto(o, a); }).map(function (a) { return String(a.code).toUpperCase(); }).sort().join();
    return codes.slice().sort().join() === auto ? null : codes;
  }
  function corpsDe(com, r) {
    return { commune: com, depot: r.depot, modules: r.modules, actus_type: r.actus_type || "", actus_url: r.actus_url || "", agenda_type: r.agenda_type || "", agenda_url: r.agenda_url || "",
      facebook: r.facebook || "", instagram: r.instagram || "", panneaupocket: r.panneaupocket || "", tuiles: r.tuiles,
      alertes_site: r.alertes_site || "", alertes_identifiant: r.alertes_identifiant || "", alertes_motdepasse: "", alertes_facebook_page: r.alertes_facebook_page || "", alertes_instagram: r.alertes_instagram || "", alertes_panneaupocket: "",
      mails_hebergeur: r.mails_hebergeur || "", mails_webmail: r.mails_webmail || "" };
  }
  /* Onglet Agents : droits de l'agent pour chaque tuile ouverte dans la commune → [{ id, nom, on, fixe }] (fixe = référent du chatbot). */
  PAV.portailOutilsAgent = function (com, code) {
    return charger().then(function () {
      var r = reglage(com); if (!r) return [];
      var dispo = outilsDispo(r); if (!dispo.length) return [];
      return agentsCommune(com).catch(function () { return []; }).then(function (ags) {
        var c = String(code).toUpperCase();
        var moi = ags.filter(function (a) { return String(a.code).toUpperCase() === c; })[0] || {};
        return dispo.filter(function (x) { return !((x[0] === "mails" || x[0] === "equipe") && moi.referent); }).map(function (x) { return { id: x[0], nom: x[1], on: outilListe(r, x[0], ags).indexOf(c) >= 0, fixe: x[0] === "chatbot" && String((r.chatbot || {}).referent || "").toUpperCase() === c }; });
      });
    });
  };
  /* Onglet Agents, vue « Qui a quoi » (17/12) : colonnes de Mes outils et droits de chacun → { cols, droits: { CODE: { id: { on, fixe, interdit } } } }. */
  PAV.portailOutilsTous = function (com) {
    /* Lecture ratée gardée en mémoire (serveur momentanément indisponible) : on relit, et si ça échoue encore on le signale
       au lieu de renvoyer « aucune colonne » (17/12 : les colonnes de la grille disparaissaient). */
    return charger().then(function () { return PO && PO.indisponible ? charger(true) : PO; }).then(function () {
      if (!PO || PO.indisponible) throw new Error("Réglages de l'appli de la mairie indisponibles");
      var r = reglage(com); if (!r) return { cols: [], droits: {} };
      var dispo = outilsDispo(r); if (!dispo.length) return { cols: [], droits: {} };
      return agentsCommune(com).then(function (ags) {
        var ref = String((r.chatbot || {}).referent || "").toUpperCase(), listes = {}, droits = {};
        dispo.forEach(function (x) { listes[x[0]] = outilListe(r, x[0], ags); });
        ags.forEach(function (a) {
          var c = String(a.code).toUpperCase(), d = droits[c] = {};
          dispo.forEach(function (x) { d[x[0]] = { on: listes[x[0]].indexOf(c) >= 0, fixe: x[0] === "chatbot" && c === ref, interdit: (x[0] === "mails" || x[0] === "equipe") && !!a.referent }; });
        });
        return { cols: dispo, droits: droits };
      });
    });
  };
  PAV.portailOublierAgents = function (com) { delete AGENTS[com]; };
  PAV.portailOutilBasculer = function (com, code, o, on) {
    if (o === "signalements") return PAV.portailSignalBasculer(com, code, on);
    return charger(true).then(function () { return agentsCommune(com); }).then(function (ags) {
      var r = reglage(com); if (!r) throw new Error("Appli mairie pas réglée pour cette commune.");
      var c = String(code).toUpperCase(), corps = corpsDe(com, r);
      var l = outilListe(r, o, ags).filter(function (x) { return x !== c; }); if (on) l.push(c);
      if (o === "chatbot") {
        var cb = JSON.parse(JSON.stringify(r.chatbot || {})), ref = String(cb.referent || "").toUpperCase();
        if (c === ref && !on) throw new Error("C'est le référent du chatbot : changez d'abord de référent (onglet Appli mairie).");
        cb.agents = l.filter(function (x) { return x !== ref; }); corps.chatbot = cb;
      } else { corps.outils = {}; corps.outils[o] = outilAEnvoyer(o, l, ags); }
      return api("portail-enregistrer", corps).then(function () { return charger(true); }).then(function () { if (OUVERT === com) dessiner(); return on; });
    });
  };
  /* Grille « Qui a quoi » (18/12, demande de sixtine) : les cases cochées sont gardées à l'écran puis enregistrées en UNE écriture
     (signalements, chatbot et listes d'outils dans le même envoi). agsApres = agents avec leurs nouveaux Agenda/Salles,
     pour que la règle automatique des alertes suive les changements faits dans le même lot. */
  PAV.portailOutilsEnregistrerTout = function (com, chg, agsApres) {
    if (!chg.length) return Promise.resolve(0);
    return charger(true).then(function () {
      if (!PO || PO.indisponible) throw new Error("Réglages de l'appli de la mairie indisponibles : réessayez dans une minute.");
      return agentsCommune(com);
    }).then(function (avant) {
      var r = reglage(com); if (!r) throw new Error("Appli mairie pas réglée pour cette commune.");
      var corps = corpsDe(com, r), parO = {};
      chg.forEach(function (x) { (parO[x.o] = parO[x.o] || []).push(x); });
      var appliquer = function (o) { var l = outilListe(r, o, avant); parO[o].forEach(function (x) { var c = String(x.code).toUpperCase(); l = l.filter(function (y) { return y !== c; }); if (x.on) l.push(c); }); return l; };
      if (parO.signalements) {
        if ((r.modules || []).indexOf("signalements") < 0) throw new Error("Module Signalements pas ouvert pour cette commune (onglet Appli mairie).");
        var sg = JSON.parse(JSON.stringify(r.signalements || {})); sg.agents = appliquer("signalements"); corps.signalements = sg;
      }
      if (parO.chatbot) {
        var cb = JSON.parse(JSON.stringify(r.chatbot || {})), ref = String(cb.referent || "").toUpperCase(), lc = appliquer("chatbot");
        if (ref && lc.indexOf(ref) < 0) throw new Error("Le référent du chatbot doit garder sa tuile : changez d'abord de référent (onglet Appli mairie).");
        cb.agents = lc.filter(function (x) { return x !== ref; }); corps.chatbot = cb;
      }
      ["alertes", "mails", "equipe"].forEach(function (o) { if (parO[o]) { corps.outils = corps.outils || {}; corps.outils[o] = outilAEnvoyer(o, appliquer(o), agsApres || avant); } });
      return api("portail-enregistrer", corps).then(function () { delete AGENTS[com]; return charger(true); }).then(function () { if (OUVERT === com) dessiner(); return chg.length; });
    });
  };
  /* Code d'agent changé (onglet Agents) : le droit suit le nouveau code (alertes, mails, chatbot ; signalements a déjà le sien). */
  PAV.portailOutilsRenommer = function (com, ancien, nouveau) {
    var a = String(ancien).toUpperCase(), n = String(nouveau).toUpperCase(); if (a === n) return Promise.resolve();
    return charger(true).then(function () {
      var r = reglage(com); if (!r) return;
      var corps = corpsDe(com, r), change = false, rep = function (l) { return (l || []).map(function (x) { x = String(x).toUpperCase(); if (x === a) { change = true; return n; } return x; }); };
      var out = {}; ["alertes", "mails", "equipe"].forEach(function (k) { if (Array.isArray((r.outils || {})[k])) out[k] = rep(r.outils[k]); }); corps.outils = out;
      if (r.chatbot && r.chatbot.mode) { var cb = JSON.parse(JSON.stringify(r.chatbot)); cb.agents = rep(cb.agents); if (String(cb.referent || "").toUpperCase() === a) { cb.referent = n; change = true; } corps.chatbot = cb; }
      if (!change) return;
      return api("portail-enregistrer", corps).then(function () { return charger(true); });
    });
  };
  /* 🎨 Couleurs de la commune (17/12, sixtine) : un seul réglage pour l'appli de la mairie, l'Agenda et les Salles. Enregistré tout de suite. */
  function blocCouleurs() {
    return '<div class="po-bloc" data-bloc="couleurs" style="margin-top:12px"><p class="petit" style="margin:0 0 6px"><b>🎨 Couleurs de la commune</b> : les mêmes pour l\'appli de la mairie, l\'Agenda et les Salles.</p>'
      + '<div data-coul class="petit">Chargement…</div></div>';
  }
  function brancherCouleurs(d, com) {
    var z = d.querySelector("[data-coul]"); if (!z || !PAV.couleursCommune) return;
    PAV.couleursCommune(com).then(function (c) {
      if (!c.agenda && !c.salles) { z.textContent = "Disponible quand la commune a l'Agenda ou les Salles (les couleurs y sont gardées)."; return; }
      var ligne = function (k, lib, aide, v) { return '<label class="po-coul"><input type="color" data-c="' + k + '" value="' + esc(v) + '"><span><b>' + lib + '</b><small>' + aide + '</small></span></label>'; };
      z.innerHTML = ligne("couleur", "Couleur principale", "en-tête de l'appli, boutons", c.couleur)
        + ligne("cadre", "Couleur d'accent", "tuiles de l'équipe, liseré, barre du téléphone", c.cadre)
        + '<div class="po-coul-ap" data-ap><span class="po-coul-t">Mairie</span><span class="po-coul-tu">Tuile</span></div>'
        + '<p class="petit" style="margin:6px 0">Pour rester lisible : principale foncée (texte blanc dessus), accent clair (texte foncé dessus). Sinon l\'appli de la mairie garde ses couleurs.</p>'
        + '<button type="button" class="second" data-coul-ok>Appliquer à toutes les applis</button><div class="petit" data-coul-msg></div>';
      var c1 = z.querySelector('[data-c="couleur"]'), c2 = z.querySelector('[data-c="cadre"]'), ap = z.querySelector("[data-ap]");
      var peindre = function () { ap.querySelector(".po-coul-t").style.cssText = "background:" + c1.value + ";border-bottom:5px solid " + c2.value; ap.querySelector(".po-coul-tu").style.background = c2.value; };
      c1.oninput = c2.oninput = peindre; peindre();
      z.querySelector("[data-coul-ok]").onclick = function () {
        var b = this, m = z.querySelector("[data-coul-msg]"); b.disabled = true; m.textContent = "Enregistrement et publication…";
        PAV.enregistrerCouleurs(com, c1.value, c2.value).then(function () { m.textContent = "✓ Enregistré : l'Agenda et les Salles sont republiés (une à deux minutes) ; l'appli de la mairie suit à sa prochaine ouverture."; })
          .catch(function (e) { m.textContent = e.message; }).then(function () { b.disabled = false; });
      };
    }).catch(function (e) { z.textContent = "Couleurs indisponibles : " + e.message; });
  }
  function blocOutils() {
    return '<div class="po-bloc" data-bloc="outils" style="margin-top:12px"><p class="petit" style="margin:0 0 6px"><b>Qui voit quoi dans « Mes outils »</b> (élus et agents). Le code administrateur commun voit tout. Se règle aussi agent par agent dans l\'onglet Agents. '
      + 'Les cases de départ reprennent les droits actuels.</p><div data-out-grille class="petit">Chargement des agents…</div></div>';
  }
  function dessinerOutils(d, com, r) {
    var z = d.querySelector("[data-out-grille]"); if (!z) return;
    agentsCommune(com).then(function (ags) {
      var cols = outilsDispo(Object.assign({}, r || {}, { modules: Array.prototype.filter.call(d.querySelectorAll("[data-mod]"), function (x) { return x.checked; }).map(function (x) { return x.dataset.mod; }),
        chatbot: Object.assign({}, (r && r.chatbot) || {}, { mode: (d.querySelector('[data-cb="mode"]') || {}).value || ((r && r.chatbot) || {}).mode }) }));
      d.querySelector('[data-bloc="outils"]').hidden = !cols.length;
      if (!cols.length) return;
      if (!ags.length) { z.textContent = "Aucun agent pour cette commune (onglet Agents)."; return; }
      var base = r || {}, avant = z.dataset.pret ? lireGrille(d) : null;
      var lst = {}; cols.forEach(function (x) { lst[x[0]] = avant && avant[x[0]] ? avant[x[0]] : outilListe(base, x[0], ags); });
      var ref = String(((d.querySelector('[data-cb="referent"]') || {}).value) || ((base.chatbot || {}).referent) || "").toUpperCase();
      z.innerHTML = '<table class="po-grille"><thead><tr><th></th>' + cols.map(function (x) { return '<th>' + esc(x[1]) + '</th>'; }).join("") + '</tr></thead><tbody>'
        /* Élus et agents d'abord, puis les référents de quartier à part, avec ⭐ et leur quartier (17/12, sixtine : « distinguer les référents »). */
        + (function () {
          var refs = ags.filter(function (a) { return a.referent; }), autres = ags.filter(function (a) { return !a.referent; });
          var titre = function (t) { return { __titre: t }; };
          return refs.length ? [titre("Élus et agents (" + autres.length + ")")].concat(autres, [titre("⭐ Référents de quartier (" + refs.length + ")")], refs) : autres;
        })().map(function (a) {
          if (a.__titre) return '<tr class="po-sep"><td colspan="' + (cols.length + 1) + '">' + esc(a.__titre) + '</td></tr>';
          var c = String(a.code).toUpperCase(), off = a.actif && a.actif !== "oui";
          var quartier = a.referent && a.quartier && a.quartier.adresse ? String(a.quartier.adresse).replace(/\s+\d{5}\s.*$/, "") : "";
          return '<tr' + (off ? ' style="opacity:.55"' : "") + (a.referent ? ' class="po-ref"' : "") + '><td>' + (a.referent ? "⭐ " : "") + esc(a.nom || "(sans nom)") + (off ? " · suspendu" : "")
            + (quartier ? '<small>' + esc(quartier) + '</small>' : "") + '</td>' + cols.map(function (x) {
            var fixe = x[0] === "chatbot" && c === ref, interdit = (x[0] === "mails" || x[0] === "equipe") && a.referent;   /* Mes mails : jamais pour un référent de quartier (16/12) */
            if (interdit) return '<td><input type="checkbox" disabled title="' + (x[0] === "equipe" ? "Pas de gestion de l'équipe pour un référent de quartier" : "Pas de messagerie mairie pour un référent de quartier") + '"></td>';
            return '<td><input type="checkbox" data-out="' + x[0] + '" value="' + esc(c) + '"' + (fixe || lst[x[0]].indexOf(c) >= 0 ? " checked" : "") + (fixe ? ' disabled title="Référent du chatbot"' : "") + '></td>'; }).join("") + '</tr>';
        }).join("") + '</tbody></table>';
      z.dataset.pret = "1"; z._ags = ags;
      /* Synchronisation avec les cases des blocs Signalements et Chatbot (mêmes droits). */
      var miroir = { signalements: "[data-sg-ag]", chatbot: "[data-cb-ag]" };
      Object.keys(miroir).forEach(function (o) {
        Array.prototype.forEach.call(d.querySelectorAll(miroir[o]), function (b) {
          var g = z.querySelector('[data-out="' + o + '"][value="' + String(b.value).toUpperCase() + '"]'); if (g && !g.disabled) g.checked = b.checked;
          b.onchange = function () { var g2 = z.querySelector('[data-out="' + o + '"][value="' + String(b.value).toUpperCase() + '"]'); if (g2 && !g2.disabled) g2.checked = b.checked; };
        });
      });
      z.onchange = function (e) { var x = e.target; if (!x.dataset || !miroir[x.dataset.out]) return;
        Array.prototype.forEach.call(d.querySelectorAll(miroir[x.dataset.out]), function (b) { if (String(b.value).toUpperCase() === x.value) b.checked = x.checked; }); };
    }).catch(function (e) { z.textContent = "Liste des agents indisponible (" + e.message + ") : les droits actuels sont gardés."; });
  }
  function lireGrille(d) {
    var z = d.querySelector("[data-out-grille]"), o = {}; if (!z || !z.dataset.pret) return null;
    Array.prototype.forEach.call(z.querySelectorAll("[data-out]"), function (x) { var k = x.dataset.out; o[k] = o[k] || []; if (x.checked && !x.disabled) o[k].push(x.value); });
    return o;
  }
  function sourcesMails(com) {
    var connues = [];
    (PO && PO.portails || []).forEach(function (p) { var g = p.signalements || {}; [g.emails, g.elus].concat((g.categories || []).map(function (k) { return k.emails; })).forEach(function (t) { connues = connues.concat(String(t || "").split(/[,;\s]+/)); }); });
    var c = CONNUES[com] ? Promise.resolve(CONNUES[com]) : (PAV.contactsCommune ? PAV.contactsCommune(com) : Promise.resolve([])).catch(function () { return []; })
      .then(function (l) { CONNUES[com] = l.map(function (k) { return { mail: String(k.email).trim().toLowerCase(), nom: [k.prenom, k.nom].filter(Boolean).join(" ") || k.fonction || "" }; }); return CONNUES[com]; });
    var ag = agentsCommune(com).then(function (l) { return l.filter(function (a) { return a.email; }).map(function (a) { return { mail: String(a.email).trim().toLowerCase(), nom: a.nom || "" }; }); }).catch(function () { return []; });
    return Promise.all([c, ag]).then(function (x) { return x[0].concat(x[1]); }).then(function (cts) {
      var vu = {}, out = [];
      cts.concat(connues.map(function (m) { return { mail: m.trim().toLowerCase(), nom: "" }; })).forEach(function (k) {
        String(k.mail).split(/[,;\s]+/).forEach(function (m) { if (MAIL.test(m) && !vu[m]) { vu[m] = 1; out.push({ mail: m, nom: k.nom }); } });
      });
      return out;
    });
  }
  function brancherMails(d, com) {
    var liste = [], pret = sourcesMails(com).then(function (l) { liste = l; });
    var deBloc = function () { var o = []; Array.prototype.forEach.call(d.querySelectorAll("[data-emails]"), function (x) { propre(x.value).split(", ").forEach(function (m) { if (MAIL.test(m)) o.push(m); }); }); return o; };
    var brancher = function (inp) {
      if (inp.dataset.acOk) return; inp.dataset.acOk = "1";
      var box = document.createElement("ul"); box.className = "po-ac-l"; box.hidden = true; box.setAttribute("role", "listbox"); inp.parentNode.appendChild(box);
      var sel = -1, props = [];
      var morceau = function () { var v = inp.value.slice(0, inp.selectionStart == null ? inp.value.length : inp.selectionStart); var i = Math.max(v.lastIndexOf(","), v.lastIndexOf(";"), v.lastIndexOf(" ")); return { debut: i + 1, t: v.slice(i + 1).trim().toLowerCase() }; };
      var dessiner = function () {
        var m = morceau(), t = m.t, deja = propre(inp.value).split(", ");
        if (!t) { box.hidden = true; return; }
        var tout = liste.concat(deBloc().map(function (x) { return { mail: x, nom: "" }; })), vu = {};
        props = tout.filter(function (k) { if (vu[k.mail] || deja.indexOf(k.mail) >= 0 && k.mail !== t) return false; vu[k.mail] = 1; return k.mail.indexOf(t) === 0 || k.mail.indexOf("." + t) > 0 || (k.nom && k.nom.toLowerCase().indexOf(t) >= 0); });
        if (t.indexOf("@") > 0) {
          var avant = t.split("@")[0], apres = t.split("@")[1], doms = {};
          tout.forEach(function (k) { var dm = k.mail.split("@")[1]; if (dm && dm.indexOf(apres) === 0) doms[dm] = 1; });
          Object.keys(doms).forEach(function (dm) { var x = avant + "@" + dm; if (!vu[x] && x !== t) { vu[x] = 1; props.push({ mail: x, nom: "domaine connu" }); } });
        }
        props = props.slice(0, 8); sel = props.length ? 0 : -1;
        if (!props.length || (props.length === 1 && props[0].mail === t)) { box.hidden = true; return; }
        box.innerHTML = props.map(function (k, i) { return '<li role="option" data-i="' + i + '"' + (i === sel ? ' class="sel"' : "") + '>' + esc(k.mail) + (k.nom ? ' <small>' + esc(k.nom) + '</small>' : "") + '</li>'; }).join("");
        box.hidden = false;
      };
      var prendre = function (i) {
        var k = props[i]; if (!k) return; var m = morceau(), fin = inp.value.slice(inp.selectionStart == null ? inp.value.length : inp.selectionStart).replace(/^[^,;]*/, "");
        inp.value = inp.value.slice(0, m.debut).replace(/\s*$/, m.debut ? " " : "") + k.mail + ", " + fin.replace(/^[,;\s]*/, "");
        box.hidden = true; inp.focus(); var p = inp.value.length - fin.replace(/^[,;\s]*/, "").length; try { inp.setSelectionRange(p, p); } catch (e) {}
      };
      inp.addEventListener("input", function () { pret.then(dessiner); });
      inp.addEventListener("focus", function () { pret.then(dessiner); });
      inp.addEventListener("keydown", function (e) {
        if (box.hidden) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : props.length - 1)) % props.length; Array.prototype.forEach.call(box.children, function (li, i) { li.className = i === sel ? "sel" : ""; }); }
        else if ((e.key === "Enter" || e.key === "Tab") && sel >= 0) { e.preventDefault(); prendre(sel); }
        else if (e.key === "Escape") { box.hidden = true; }
      });
      box.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); prendre(+li.dataset.i); } });
      inp.addEventListener("blur", function () { setTimeout(function () { box.hidden = true; }, 150); inp.value = propre(inp.value); });
    };
    Array.prototype.forEach.call(d.querySelectorAll("[data-emails]"), brancher);
    var zc = d.querySelector("[data-sg-cats]"); if (!zc) return;
    zc.addEventListener("click", function (e) { if (e.target.closest("[data-sg-suppr]")) e.target.closest("[data-sg-cat]").remove(); });
    d.querySelector("[data-sg-ajout]").onclick = function () {
      if (zc.querySelectorAll("[data-sg-cat]").length >= 20) { this.textContent = "20 catégories au plus"; return; }
      zc.insertAdjacentHTML("beforeend", ligneCat({})); var l = zc.lastElementChild; brancher(l.querySelector("[data-emails]")); l.querySelector("[data-sg-nom]").focus();
    };
    Array.prototype.forEach.call(d.querySelectorAll("[data-sugg-appel]"), function (b) { b.onclick = function () {
      var t = d.querySelector("[data-sg-appels]"); if (!t) return; t.value = (t.value.replace(/\s+$/, "") ? t.value.replace(/\s+$/, "") + "\n" : "") + b.dataset.suggAppel; b.remove();
    }; });
    Array.prototype.forEach.call(d.querySelectorAll("[data-sugg]"), function (b) { b.onclick = function () {
      if (zc.querySelectorAll("[data-sg-cat]").length >= 20) { b.textContent = "20 catégories au plus"; return; }
      zc.insertAdjacentHTML("beforeend", ligneCat({ nom: b.dataset.sugg })); brancher(zc.lastElementChild.querySelector("[data-emails]")); b.remove();
    }; });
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
          + (TUILES.indexOf(m[0]) >= 0 ? blocTuile(m, r) : "")
          + (m[0] === "site" && PO && PO.secours ? blocSecours(r) : "")
          + (m[0] === "actualites" ? '<div class="po-bloc" data-bloc="actualites"><label class="petit">Adresse du site, ou de sa page « Actualités », ou de son flux RSS</label>'
            + '<input type="url" data-actus placeholder="https://www.mairie-exemple.fr/actualites" value="' + esc((t && t.url) || "") + '"><button type="button" class="second" data-tester>Tester</button>'
            + '<div data-resultat class="petit">' + (t && t.type ? '<span class="po-ok">Source : ' + esc(TYPES[t.type] || t.type) + '</span>' : "") + '</div>'
            + '<label class="petit" style="display:block;margin-top:12px">Onglet « À venir » (facultatif) : adresse de l\'agenda du site, de sa page « Agenda » ou de son flux iCal</label>'
            + '<input type="url" data-agenda placeholder="https://www.mairie-exemple.fr/agenda" value="' + esc((ta && ta.url) || "") + '"><button type="button" class="second" data-tester-agenda>Tester</button>'
            + '<div data-resultat-agenda class="petit">' + (ta && ta.type ? '<span class="po-ok">Agenda : ' + esc(TYPES[ta.type] || ta.type) + '</span>' : "") + '</div></div>' : "")
          + (m[0] === "signalements" ? blocSignal(r && r.signalements) : "")
          + (m[0] === "question" ? blocChatbot(r && r.chatbot, r) : "")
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
            return '<label class="petit">' + x[1] + '</label><input type="url" data-res="' + x[0] + '" placeholder="https://…" value="' + esc((r && r[x[0]]) || "") + '">'; }).join("") + '<p class="petit" style="margin:4px 0 0">Un lien vide n\'est pas affiché.</p></div>' : "")
          + (m[0] === "mails" ? blocMails(r ? Object.assign({ commune: c.commune }, r) : { commune: c.commune }) : "");
      }).join("")
      + blocCouleurs()
      + blocOutils()
      + '<div style="margin-top:10px"><button type="button" class="principal" data-enregistrer>Enregistrer</button></div>';
    brancherMails(d, c.commune);
    dessinerAgents(d, c.commune, ((r && r.signalements && r.signalements.agents) || []).map(function (x) { return String(x).toUpperCase(); }));
    brancherBlocMails(d);
    brancherSecours(d, c, pj);
    brancherChatbot(d, c.commune, r && r.chatbot);
    dessinerOutils(d, c.commune, r);
    brancherCouleurs(d, c.commune);
    var majOutils = function () { dessinerOutils(d, c.commune, r); };
    var cbMode = d.querySelector('[data-cb="mode"]'); if (cbMode) cbMode.addEventListener("change", majOutils);
    var cbRef = d.querySelector('[data-cb="referent"]'); if (cbRef) cbRef.addEventListener("change", majOutils);
    var maj = function () { ["signalements", "alertes", "actualites", "suivre", "question", "mails"].concat(TUILES.map(function (k) { return k + "-tuile"; }), ["site-secours"]).forEach(function (k) { var bl = d.querySelector('[data-bloc="' + k + '"]'); if (bl) bl.hidden = !d.querySelector('[data-mod="' + k.replace(/-(tuile|secours)$/, "") + '"]').checked; }); };
    Array.prototype.forEach.call(d.querySelectorAll("[data-mod]"), function (x) { x.onchange = function () { maj(); majOutils(); }; }); maj();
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
      corps.tuiles = {}; Array.prototype.forEach.call(d.querySelectorAll("[data-tu-titre]"), function (x) { var id = x.dataset.tuTitre, ic = d.querySelector('[data-tu-icone="' + id + '"]').value, ti = x.value.trim();
        if (ti || ic) corps.tuiles[id] = { titre: ti, icone: ic }; });
      var seU = d.querySelector("[data-se-url]");
      if (seU) {
        var se = { url: seU.value.trim(), mode: d.querySelector("[data-se-mode]").value, wordpress: d.querySelector("[data-se-tester]").dataset.wp !== "non" };
        if (se.url && !/^https:\/\//.test(se.url)) { dire("Page de secours : l'adresse doit commencer par https://", "ko"); return; }
        if (se.mode !== "maintenant" && (se.url || se.mode !== "auto") && !d.querySelector("[data-se-tester]").dataset.wp) { dire("Page de secours : touchez « Tester » avant d'enregistrer, pendant que le site marche.", "ko"); return; }
        corps.tuiles.site = Object.assign(corps.tuiles.site || {}, { secours: se });
      }
      if (choisis.indexOf("alertes") >= 0) {
        var al = TESTAL[c.commune], ident = d.querySelector("[data-al-ident]").value.trim(), mdp = d.querySelector("[data-al-mdp]").value, sit = d.querySelector("[data-al-site]").value.trim();
        var change = mdp || ident !== ((r && r.alertes_identifiant) || "") || sit !== ((r && r.alertes_site) || "");
        if (change && !(al && al.site === sit && al.ident === ident && al.mdp === mdp)) { dire("Alertes : touchez « Tester » sous l'accès au site avant d'enregistrer.", "ko"); return; }
        if (!change && !(r && r.alertes_acces)) { dire("Alertes : indiquez l'accès au site (identifiant et mot de passe d'application) puis « Tester ».", "ko"); return; }
        corps.alertes_site = sit; corps.alertes_identifiant = ident; corps.alertes_motdepasse = mdp; corps.alertes_facebook_page = d.querySelector("[data-al-fb]").value.trim(); corps.alertes_instagram = d.querySelector("[data-al-ig]").value.trim(); corps.alertes_panneaupocket = d.querySelector("[data-al-pp]").value.trim();
        if ((corps.alertes_facebook_page && !/^\d{5,25}$/.test(corps.alertes_facebook_page)) || (corps.alertes_instagram && !/^\d{5,25}$/.test(corps.alertes_instagram))) { dire("Alertes : l'identifiant de la page Facebook et celui d'Instagram sont des nombres.", "ko"); return; }
      }
      if (choisis.indexOf("mails") >= 0) {
        var hb = d.querySelector("[data-ml-heb]:checked"), wm = d.querySelector("[data-ml-webmail]").value.trim();
        if (!hb) { dire("Mes mails : touchez « Détecter » ou choisissez la messagerie de la commune.", "ko"); return; }
        if (wm && !/^https:\/\//.test(wm)) { dire("Mes mails : l'adresse du webmail doit commencer par https://", "ko"); return; }
        if (!wm && (hb.value === "autre" || hb.value === "ovh")) { dire("Mes mails : indiquez l'adresse du webmail.", "ko"); return; }
        corps.mails_hebergeur = hb.value; corps.mails_webmail = wm;
      }
      if (choisis.indexOf("signalements") >= 0) {
        corps.signalements = lireSignal(d, pj);
        if (!corps.signalements.categories.length) { dire("Signalements : indiquez au moins une catégorie.", "ko"); return; }
        if (!corps.signalements.emails && corps.signalements.categories.some(function (k) { return !k.emails; })) { dire("Signalements : indiquez au moins les e-mails par défaut (qui reçoit les signalements).", "ko"); return; }
        if (corps.signalements.agents && !corps.signalements.agents.length && !confirm("Signalements : aucun agent coché. Seul le code administrateur commun verra les signalements. Enregistrer quand même ?")) return;
        var fx = mauvaises(corps.signalements); if (fx.length) { dire("Signalements : adresse(s) e-mail incomplète(s) : " + fx.join(", "), "ko"); return; }
      }
      // Chatbot : réglages envoyés à chaque enregistrement (module décoché = aucun chatbot).
      corps.chatbot = choisis.indexOf("question") >= 0 ? lireChatbot(d) : { mode: "aucun" };
      if (corps.chatbot.mode === "cle" && !corps.chatbot.referent) { dire("Chatbot : choisissez le référent désigné par la mairie (obligatoire).", "ko"); return; }
      if (corps.chatbot.mode === "cle" && !/^https:\/\//.test(corps.chatbot.site)) { dire("Chatbot : indiquez l'adresse du site de la mairie (https://…).", "ko"); return; }
      if (corps.chatbot.mode === "site" && !/^https:\/\//.test(corps.chatbot.endpoint_site)) { dire("Chatbot : indiquez l'adresse du chatbot du site (https://…).", "ko"); return; }
      var grille = lireGrille(d), agsG = (d.querySelector("[data-out-grille]") || {})._ags;
      if (grille && agsG) { corps.outils = {}; ["alertes", "mails", "equipe"].forEach(function (k) { if (grille[k]) corps.outils[k] = outilAEnvoyer(k, grille[k], agsG); }); }
      btn.disabled = true; dire("Enregistrement…");
      api("portail-enregistrer", corps).then(function (j) { dire(j.message || "Enregistré.", "ok"); return charger(true); })
        .then(dessiner).catch(function (e) { dire(e.message, "ko"); btn.disabled = false; });
    };
    return d;
  }
})();
