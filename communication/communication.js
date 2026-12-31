/* Console PAV — onglet « Communication » : kit de communication d'une commune (31/12/2026, demande de Laurent).
   Images Facebook et Instagram avec QR code, affiches A3, A4 et A5, textes à copier. La mairie télécharge, relit et publie elle-même.
   Rien n'est envoyé ni enregistré : le kit est fabriqué dans ce navigateur, d'après les fichiers publics des sites de la commune
   (config.json, portail.json, météo). Il n'annonce donc que ce que les habitants voient vraiment. Textes : modeles.js. */
import { MODELES, PHOTOS, RAPPEL_STORY } from "./modeles.js";
import { FORMATS, dessiner, fichier, zip, chargerImage } from "./dessin.js";

const nav = document.querySelector("nav"), main = document.querySelector("main"), PAV = window.PAV;
if (PAV && nav && main) installer();

function installer() {
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const couleur = (v, d) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : d;
  const DONNEES = {}, PHOTO = {}; let MODELE = "", TOUR = 0, ETAT = null;

  const b = document.createElement("button"); b.dataset.onglet = "communication"; b.textContent = "Communication";
  const apres = nav.querySelector('button[data-onglet="appli"]'); if (apres) apres.after(b); else nav.append(b);
  main.insertAdjacentHTML("beforeend", `<section id="communication"><div class="carte"><h2>Kit de communication</h2>
    <p class="petit">Images, affiches et textes prêts pour annoncer les services d’une commune. La mairie relit et publie elle-même : rien n’est envoyé d’ici. Le kit n’annonce que ce que les habitants de la commune voient aujourd’hui.</p>
    <label for="kc-commune">Commune</label><select id="kc-commune" class="choix-commune"></select>
    <div id="kc-modeles" class="kc-choix" role="group" aria-label="Campagne"></div><p class="petit" id="kc-non"></p><div class="msg" id="kc-msg" role="status"></div></div><div id="kc-corps"></div></section>`);
  const st = document.createElement("style");
  st.textContent = `.kc-choix{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    .kc-images{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;align-items:end}.kc-images figure{margin:0;text-align:center}
    .kc-images canvas{display:block;margin:0 auto 8px;max-width:100%;width:auto;height:auto;max-height:290px;border:1px solid var(--trait);border-radius:8px}.kc-images figcaption{font-weight:600;font-size:14px;margin-bottom:6px}
    .kc-bt{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.kc-photo{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-bottom:14px}.kc-photo label{margin:0}.kc-photo input[type=range]{width:130px;padding:0;vertical-align:middle}
    .kc-texte{margin:0 0 16px}.kc-texte div{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px}.kc-texte label{margin:0;font-weight:700}.kc-texte textarea{font-size:14px;line-height:1.45}
    .kc-rappels{margin:0;padding-left:20px;font-size:14px;line-height:1.5}.kc-rappels li{overflow-wrap:anywhere;margin-bottom:4px}.kc-photo label{white-space:nowrap}[data-reglages]:not([hidden]){display:flex;flex-wrap:wrap;gap:8px 16px;align-items:end}`;
  document.head.append(st);
  const $ = i => document.getElementById(i), sel = $("kc-commune"), corps = $("kc-corps"), dire = (t, g) => t ? PAV.msg("kc-msg", t, g) : PAV.cacher("kc-msg");

  b.addEventListener("click", () => {
    nav.querySelectorAll("button").forEach(y => y.classList.toggle("actif", y === b));
    document.querySelectorAll("main > section").forEach(s => s.classList.toggle("actif", s.id === "communication"));
    ouvrir();
  });
  sel.addEventListener("change", ouvrir);

  const json = u => fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const deNom = n => /^le /i.test(n) ? "du " + n.slice(3) : /^les /i.test(n) ? "des " + n.slice(4) : /^[aeiouyhâàéèêëîïôûü]/i.test(n) ? "d’" + n : "de " + n;
  const sur = u => /^https:\/\//.test(u || "");

  /* Ce que la commune a vraiment. Les règles d'affichage des tuiles sont celles de l'appli (tuiles.js, habitantsVisibles). */
  async function lire(c) {
    const site = String(c.site || "").replace(/\/+$/, ""); if (!site) throw new Error("Cette commune n’a pas encore de site.");
    const [conf, pj] = await Promise.all([json(site + "/config.json"), json(site + "/portail.json")]);
    if (!conf) throw new Error("Le site de cette commune ne répond pas : réessayez dans un moment.");
    const nom = String((conf.commune && conf.commune.nom) || c.nom || c.commune).replace(/'/g, "’"), app = pj && sur(pj.adresse) ? pj.adresse.replace(/\/*$/, "/") : "";
    const d = { id: c.commune, nom, de: deNom(nom), portail: !!app, adresse: app, nomMeteo: "Météo des poubelles", tuiles: [], couleur: "#1F3A2E", cadre: couleur(conf.apparence && conf.apparence.couleurCadre, "#E8B000"), titreAppli: "Mairie " + deNom(nom), accroche: "" };
    const a = new Set(), icones = [];
    if (app) {
      const [p, nv, av] = await Promise.all([json(app + "config.json"), json(app + "nouvelles.json"), json(app + "avenir.json")]);
      if (!p) throw new Error("L’appli de cette commune ne répond pas : réessayez dans un moment.");
      const mod = i => !Array.isArray(p.modules) || p.modules.includes(i), h = p.habitants || {}, po = p.portail || {}, sg = p.signalements || {}, cb = p.chatbot || {};
      const actus = !!(p.nouvelles && p.nouvelles.actif), une = !!(nv && (nv.articles || []).length), venir = !!(av && (av.evenements || []).length);
      if (mod("alertes")) a.add("alertes");
      if (mod("actualites") && actus && (une || venir)) { a.add("actualites"); if (venir) a.add("agenda"); }
      if (mod("signalements") && sur(sg.endpoint)) { a.add("signaler"); if (sg.referents !== false) a.add("referents"); }
      if (mod("salles") && sur(h.salles)) a.add("salles");
      if (mod("question") && (sur(h.question) || sur(cb.endpoint))) { a.add("question"); if (sur(cb.endpoint)) a.add("assistant"); }
      if (mod("meteo") && sur(h.meteo)) a.add("meteo");
      if (a.has("meteo") && conf.podium && conf.podium.actif === "oui") a.add("podium");
      d.modeTest = sg.referents_test === true; d.couleur = couleur(po.couleur, d.couleur); d.cadre = couleur(po.couleur_cadre, d.cadre);
      d.titreAppli = String(po.titre || d.titreAppli).replace(/'/g, "’"); d.accroche = String(po.accroche || "").replace(/'/g, "’");
      const TITRES = [["signaler", "Signaler un problème"], ["salles", "Réserver une salle communale"], ["actualites", "Actualités"], ["meteo", "Météo des poubelles"], ["question", "Chatbot mairie"], ["site", "Site de la mairie"]];
      if (mod("site") && sur(h.site)) a.add("site");
      d.tuiles = TITRES.filter(t => a.has(t[0])).map(([id, titre]) => { const o = (p.tuiles || {})[id] || {}; return { id, titre: String(o.titre || "").trim().slice(0, 40) || titre, icone: ["poubelle", "tri", "meteo", "salles", "actualites", "question", "site"].includes(o.icone) ? o.icone : id }; });
      const m = d.tuiles.find(t => t.id === "meteo"), w = d.tuiles.find(t => t.id === "site"); if (m) d.nomMeteo = m.titre;
      if (w) w.titre = "Web\n" + new URL(h.site).hostname.replace(/^www\./, "");   // comme dans l'appli (portail.js)
      icones.push(app + "icon-512.png");
    } else {
      const adr = conf.adresses || {}, me = sur(adr.meteo) ? adr.meteo : site + "/meteo/", rel = await json(new URL("donnees.json", me).href);
      if (rel && (rel.referentiel || []).length) a.add("meteo");
      d.adresseMeteo = me; d.releves = ((rel && rel.observations) || []).length;
    }
    d.a = i => a.has(i);
    for (const u of [...icones, site + "/icon-512.png", site + "/logo.png"]) { d.logo = await chargerImage(u).catch(() => null); if (d.logo) break; }
    return d;
  }

  /* La console remplit les menus « choix-commune » dès que la liste arrive ; si c'était avant le chargement de ce fichier, on le fait ici. */
  function remplir() {
    const l = PAV.communes(); if (sel.options.length || !l.length) return;
    sel.innerHTML = l.map(c => `<option value="${esc(c.commune)}">${esc(c.nom || c.commune)}</option>`).join("");
    let v = ""; try { v = localStorage.getItem("pav-console-commune") || ""; } catch {} if (l.some(c => c.commune === v)) sel.value = v;
  }
  async function ouvrir() {
    remplir();
    const tour = ++TOUR, com = sel.value, c = (PAV.communes() || []).find(x => x.commune === com);
    corps.innerHTML = ""; $("kc-modeles").innerHTML = $("kc-non").innerHTML = ""; ETAT = null;
    if (!c) { dire("Choisissez une commune.", "info"); return; }
    dire("Lecture des sites de la commune…", "info");
    try {
      const d = DONNEES[com] || (DONNEES[com] = await lire(c));
      if (!(com in PHOTO)) PHOTO[com] = PHOTOS[com] ? { img: await chargerImage(PHOTOS[com]).catch(() => null), x: .5, y: .5 } : null;
      if (PHOTO[com] && !PHOTO[com].img) PHOTO[com] = null;
      if (tour !== TOUR) return;
      dire("");
      const choix = MODELES.map(m => ({ m, non: m.possible(d) })), libres = choix.filter(x => !x.non);
      $("kc-modeles").innerHTML = choix.map(({ m, non }) => `<button type="button" class="second" data-m="${m.id}"${non ? ` disabled title="${esc(non)}"` : ""}>${esc(m.nom)}</button>`).join("");
      if (!libres.length) { corps.innerHTML = `<div class="carte"><p class="petit">Rien à annoncer pour le moment.</p><ul class="kc-rappels">${choix.map(x => `<li><b>${esc(x.m.nom)}</b> : ${esc(x.non)}</li>`).join("")}</ul></div>`; return; }
      $("kc-non").innerHTML = choix.filter(x => x.non).map(x => `${esc(x.m.nom)} : ${esc(x.non)}`).join("<br>");
      $("kc-modeles").onclick = e => { const x = e.target.closest("[data-m]"); if (x && !x.disabled) { MODELE = x.dataset.m; monter(d); } };
      if (!libres.some(x => x.m.id === MODELE)) MODELE = libres[0].m.id;
      monter(d);
    } catch (e) { if (tour === TOUR) { delete DONNEES[com]; dire(e.message, "ko"); } }
  }

  function monter(d) {
    const m = MODELES.find(x => x.id === MODELE), lien = m.lien(d), dd = { ...d, lien, court: lien.replace(/^https:\/\//, "").replace(/\/$/, "") }, im = m.image(dd), avecPhoto = im.type === "telephone";
    ETAT = { d: dd, im, m, base: `${d.id}-${m.id}` }; const etat = ETAT;
    $("kc-modeles").querySelectorAll("[data-m]").forEach(x => { x.classList.toggle("actif", x.dataset.m === m.id); x.setAttribute("aria-pressed", x.dataset.m === m.id); });
    const vues = [["publication", ["publication"]], ["story", ["story"]], ["A4", ["A3", "A4", "A5"]]], rappels = [...m.rappels(dd), RAPPEL_STORY].filter(Boolean);
    corps.innerHTML = `<div class="carte"><h2>Images et affiches</h2><p class="petit">Pour ${esc(m.pour)}. Le QR code ouvre ${esc(lien)}</p>
      ${avecPhoto ? `<div class="kc-photo"><button type="button" class="second" data-photo>${PHOTO[d.id] ? "Changer la photo" : "Ajouter une photo de la commune"}</button><input type="file" accept="image/*" hidden data-fichier>
        <span data-reglages${PHOTO[d.id] ? "" : " hidden"}><label>Gauche, droite <input type="range" min="0" max="1" step=".02" data-axe="x"></label> <label>Haut, bas <input type="range" min="0" max="1" step=".02" data-axe="y"></label> <button type="button" class="second" data-sans>Sans photo</button></span>
        <span class="petit">Paysage de préférence, 2 000 pixels de large pour les affiches. Elle reste sur cet appareil.</span></div>` : ""}
      <div class="kc-images">${vues.map(([v, l]) => `<figure><canvas data-vue="${v}" role="img" aria-label="Aperçu : ${esc(v === "A4" ? "affiche" : FORMATS[v].nom)}"></canvas><figcaption>${esc(v === "A4" ? "Affiche (PDF)" : FORMATS[v].nom)}</figcaption><div class="kc-bt">${l.map(f => `<button type="button" class="second" data-f="${f}">${v === "A4" ? f : "Télécharger"}</button>`).join("")}</div></figure>`).join("")}</div></div>
      <div class="carte"><h2>Textes</h2><p class="petit">Vous pouvez les corriger ici avant de les copier : vos corrections partent aussi dans le kit complet, mais ne sont pas gardées.</p>
      ${m.textes(dd).map(([t, x], i) => `<div class="kc-texte"><div><label for="kc-t${i}">${esc(t)}</label><button type="button" class="second" data-copier="${i}">Copier</button></div><textarea id="kc-t${i}" data-titre="${esc(t)}" rows="${Math.min(34, x.split("\n").length + Math.ceil(x.length / 160) + 1)}">${esc(x)}</textarea></div>`).join("")}</div>
      <div class="carte"><h2>Avant de publier</h2><ul class="kc-rappels">${rappels.map(r => `<li>${esc(r)}</li>`).join("")}</ul></div>
      <div class="carte"><h2>Tout pour la mairie</h2><p class="petit">Un seul fichier ZIP à envoyer à la mairie : les deux images, les trois affiches, les textes et les rappels.</p><button type="button" id="kc-tout" class="principal">Télécharger le kit complet</button></div>`;

    let enCours = false, encore = false;
    const apercu = async () => {   // une seule fabrication à la fois : les réglages de la photo en demandent beaucoup
      if (enCours) { encore = true; return; } enCours = true;
      try { do { encore = false; for (const cv of corps.querySelectorAll("canvas[data-vue]")) { const s = await dessiner(cv.dataset.vue, im, reglages(), 640); if (ETAT !== etat) return; cv.width = s.width; cv.height = s.height; cv.getContext("2d").drawImage(s, 0, 0); } } while (encore); }
      catch (e) { if (ETAT === etat) dire("Aperçu impossible : " + e.message, "ko"); } finally { enCours = false; }
    };
    const reglages = () => ({ ...dd, photo: PHOTO[d.id] });
    const nomDe = f => `${ETAT.base}-${f === "publication" || f === "story" ? f : "affiche-" + f}.${FORMATS[f].ext}`, titreDoc = im.titre.replace(/\n/g, " ");
    const occuper = async (bt, action) => { const t = bt.textContent; bt.disabled = true; bt.textContent = "Préparation…"; dire(""); try { await action(); } catch (e) { dire("Fichier non créé : " + e.message, "ko"); } bt.disabled = false; bt.textContent = t; };

    corps.querySelectorAll("[data-f]").forEach(x => { x.onclick = () => occuper(x, async () => donner(await fichier(x.dataset.f, im, reglages(), titreDoc), nomDe(x.dataset.f))); });
    corps.querySelectorAll("[data-copier]").forEach(x => { x.onclick = async () => {
      const z = $("kc-t" + x.dataset.copier); try { await navigator.clipboard.writeText(z.value); } catch { z.select(); document.execCommand("copy"); }
      x.textContent = "Copié"; setTimeout(() => { x.textContent = "Copier"; }, 1500); }; });
    $("kc-tout").onclick = e => occuper(e.currentTarget, async () => {
      const l = []; for (const f of Object.keys(FORMATS)) l.push([nomDe(f), await fichier(f, im, reglages(), titreDoc)]);
      const t = [...corps.querySelectorAll("textarea")].map(z => `=== ${z.dataset.titre} ===\n\n${z.value}`).join("\n\n\n") + "\n\n\n=== Avant de publier ===\n\n" + rappels.map(r => "- " + r).join("\n") + "\n";
      l.push([`${etat.base}-textes.txt`, new Blob(["\ufeff" + t.replace(/\r?\n/g, "\r\n")], { type: "text/plain" })]);
      donner(await zip(l), `kit-communication-${etat.base}.zip`);
    });
    if (avecPhoto) {
      const inp = corps.querySelector("[data-fichier]"), axes = corps.querySelectorAll("[data-axe]");
      const poser = () => { const p = PHOTO[d.id]; corps.querySelector("[data-reglages]").hidden = !p; corps.querySelector("[data-photo]").textContent = p ? "Changer la photo" : "Ajouter une photo de la commune"; if (p) axes.forEach(x => { x.value = p[x.dataset.axe]; }); apercu(); };
      corps.querySelector("[data-photo]").onclick = () => inp.click();
      corps.querySelector("[data-sans]").onclick = () => { PHOTO[d.id] = null; poser(); };
      axes.forEach(x => { x.oninput = () => { PHOTO[d.id][x.dataset.axe] = +x.value; apercu(); }; });
      inp.onchange = async () => { const f = inp.files[0]; inp.value = ""; if (!f) return; const u = URL.createObjectURL(f);
        try { PHOTO[d.id] = { img: await chargerImage(u), x: .5, y: .5 }; dire(""); if (ETAT === etat) poser(); } catch { dire("Cette photo n’est pas lisible par le navigateur : prenez un fichier JPG ou PNG.", "ko"); } finally { URL.revokeObjectURL(u); } };
      poser();
    } else apercu();
  }
  function donner(blob, nom) { const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
}
