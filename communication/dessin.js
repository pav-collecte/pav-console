/* Console PAV — kit de communication : mise en page des images et des affiches (canvas), PDF et ZIP.
   Aucun texte de campagne ici : ils sont dans modeles.js. Tout se fabrique dans le navigateur, rien n'est envoyé. */
import { encoder } from "./qr.js";

/* px : largeur réelle du fichier. A3 à 3 400 px (290 points par pouce) : un canvas plus grand est refusé sur iPhone. */
export const FORMATS = {
  publication: { nom: "Publication", w: 1080, h: 1350, px: 2160, ext: "png" },
  story: { nom: "Story", w: 1080, h: 1920, px: 2160, ext: "png" },
  A3: { nom: "Affiche A3", w: 1240, h: 1240 * 420 / 297, px: 3400, ext: "pdf", mm: [297, 420] },
  A4: { nom: "Affiche A4", w: 1240, h: 1240 * 297 / 210, px: 2480, ext: "pdf", mm: [210, 297] },
  A5: { nom: "Affiche A5", w: 1240, h: 1240 * 210 / 148, px: 1748, ext: "pdf", mm: [148, 210] },
};
const T = {   // mesures par famille de format
  publication: { m: 64, haut: 570, titreY: 56, titre: 104, telW: 430, telY: 300, liste: 590, pied: 340, qr: 264, logo: 150, t1: 46, t2: 35, t3: 27 },
  story: { m: 72, haut: 900, titreY: 270, titre: 112, telW: 440, telY: 560, liste: 926, pied: 560, t1: 46, t2: 44, t3: 30 },
  affiche: { m: 84, haut: 760, titreY: 84, titre: 132, telW: 480, telY: 420, liste: 796, pied: 454, qr: 346, logo: 180, t1: 60, t2: 44, t3: 31 },
};
const CREME = "#F4F1EA", NUIT = "#14251D", JOST = "KitJost", INTER = "KitInter";

/* ── Couleurs ── */
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const [r, v, b] = rvb(h).map(c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * v + .0722 * b; };
export const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const encre = fond => contraste("#FFFFFF", fond) >= 4.5 || contraste("#FFFFFF", fond) >= contraste(NUIT, fond) ? "#FFFFFF" : NUIT;
const alpha = (h, a) => `rgba(${rvb(h).join()},${a})`;
/* Couleur de la commune lisible sur fond clair, sinon le vert foncé des applis. */
const foncee = c => contraste(c, CREME) >= 4.5 ? c : "#1F3A2E";

/* ── Pictogrammes (les mêmes que l'appli : tuiles.js de portail-moteur) ── */
const PICTOS = {
  alerte: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
  salles: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
  meteo: '<g transform="translate(-1.5 3) scale(.8)"><path d="M3.5 7.2h17v2.3h-17z"/><path d="M10 5.6h4"/><path d="M5 9.5h14l-1.3 10h-11.4z"/><path d="M9 13h6"/><circle cx="8" cy="21" r="1.2"/><circle cx="16" cy="21" r="1.2"/></g><g stroke="SOLEIL"><circle cx="18" cy="6" r="3" fill="SOLEIL" stroke="none"/><path d="M18 .8v1.2M23.2 6H22M12.8 6H14M21.7 2.3l-.8.8M14.3 2.3l.8.8M21.7 9.7l-.8-.8" stroke-width="1.7"/></g>',
  question: '<path d="M4 5h16v11H9l-5 4z"/><g fill="TRAIT" stroke="none"><circle cx="8.5" cy="10.5" r="1.3"/><circle cx="12" cy="10.5" r="1.3"/><circle cx="15.5" cy="10.5" r="1.3"/></g>',
  site: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  actualites: '<path d="M4 5h13v14a1.5 1.5 0 0 0 1.5 1.5H6A2 2 0 0 1 4 18.5z"/><path d="M17 9h3v9.5a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.5h7M7 16h4"/>',
  signaler: '<path d="M3 8h3l2-3h8l2 3h3v11H3z"/><circle cx="12" cy="13" r="4"/>',
  poubelle: '<path d="M4 6.5h16"/><path d="M9.5 6.5V4.5h5v2"/><path d="M5.5 6.5l1.3 13h10.4l1.3-13"/><path d="M10 10.5v6M14 10.5v6"/><circle cx="8" cy="21.3" r="1.1"/><circle cx="16" cy="21.3" r="1.1"/>',
  tri: '<path d="M7.5 10.5L10.3 5.6a2 2 0 0 1 3.4 0l1.4 2.4"/><path d="M13.3 8.3l1.8-.3.4-1.9"/><path d="M17.8 11.6l2.6 4.6a2 2 0 0 1-1.7 3H16"/><path d="M17.5 17.4l-1.5 1.8 1.5 1.6"/><path d="M10.5 19.2H5.3a2 2 0 0 1-1.7-3l1.4-2.4"/><path d="M3.4 14.6l1.6-.8 1.6 1.2"/>',
  repere: '<path d="M12 21.5s7-6.2 7-11.8a7 7 0 0 0-14 0c0 5.6 7 11.8 7 11.8z"/><circle cx="12" cy="9.7" r="2.6" fill="SOLEIL" stroke="SOLEIL"/>',
};
const cache = {};
function charger(src) {
  return cache[src] || (cache[src] = new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => { delete cache[src]; ko(new Error("image illisible")); }; i.src = src; }));
}
export const chargerImage = charger;
/* 512 px d'office : net même sur l'A3, et Firefox refuse un SVG sans dimensions. */
const picto = (nom, trait, soleil) => charger("data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 24 24" fill="none" stroke="${trait}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PICTOS[nom].replaceAll("SOLEIL", soleil).replaceAll("TRAIT", trait)}</svg>`));

let polices;
export const chargerPolices = () => polices || (polices = Promise.all([[JOST, "Jost-VariableFont-wght"], [INTER, "Inter-VariableFont-slnt-wght"]]
  .map(([n, f]) => new FontFace(n, `url(polices/${f}.woff2)`, { weight: "100 900" }).load().then(p => document.fonts.add(p)))).catch(e => { polices = null; throw e; }));

/* ── Texte ── */
const police = (c, taille, famille, gras) => { c.font = `${gras || 400} ${taille}px ${famille}, sans-serif`; };
function couper(c, texte, larg) {
  const out = [];
  for (const par of texte.split("\n")) {
    let l = "";
    for (const mot of par.split(" ")) { const e = l ? l + " " + mot : mot; if (l && c.measureText(e).width > larg) { out.push(l); l = mot; } else l = e; }
    out.push(l);
  }
  return out;
}
/* Écrit dans un cadre : réduit la taille jusqu'à tenir en largeur et en nombre de lignes. Renvoie la hauteur prise. */
function ecrire(c, texte, x, y, o) {
  let t = o.taille, l;
  const inter = o.inter || 1.1;
  for (;; t *= .96) {
    police(c, t, o.famille || INTER, o.gras); l = couper(c, texte, o.larg);
    if (t < 8 || (l.length <= (o.lignes || 1) && l.every(s => c.measureText(s).width <= o.larg) && (!o.haut || l.length * t * inter <= o.haut))) break;
  }
  /* Titre sur deux lignes : on évite un mot seul sur la dernière. */
  if (o.equilibre && l.length > 1) { let g = o.larg; while (g > 100) { const e = couper(c, texte, g - 10); if (e.length > l.length || e.some(s => c.measureText(s).width > o.larg)) break; g -= 10; l = e; } }
  c.fillStyle = o.couleur; c.textAlign = o.centre ? "center" : "left"; c.textBaseline = "alphabetic";
  if (o.mesure) return { h: l.length * t * inter, t };
  l.forEach((s, i) => c.fillText(s, x, y + t * (inter / 2 + .36) + i * t * inter));
  return l.length * t * inter;
}
const boite = (c, x, y, w, h, r, fond) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fond; c.fill(); };
function contenir(c, img, x, y, w, h) { const e = Math.min(w / img.width, h / img.height), a = img.width * e, b = img.height * e; c.drawImage(img, x + (w - a) / 2, y + (h - b) / 2, a, b); }

/* Couleurs des pastilles, comme dans l'appli. */
function teinte(nom, k) {
  const sombre = foncee(k.couleur);
  return { alerte: ["#FFE1C7", "#A63A00"], signaler: ["#C2410C", "#FFFFFF"], salles: [k.cadre, encre(k.cadre)], question: [sombre, "#FFFFFF"] }[nom] || ["#DCE8DF", sombre];
}
async function pastille(c, nom, x, y, t, k, fond) {
  const [f, trait] = fond || teinte(nom, k);
  boite(c, x, y, t, t, t * .27, f);
  c.drawImage(await picto(nom, trait, contraste(k.cadre, f) > 1.6 ? k.cadre : trait), x + t * .18, y + t * .18, t * .64, t * .64);
}

/* ── Pied : QR code, adresse, logo ── */
async function pied(c, k, im, f, g, W, H) {
  const y = H - g.pied, enc = encre(k.couleur), vif = contraste(k.cadre, k.couleur) >= 4.5 ? k.cadre : enc;
  c.fillStyle = k.couleur; c.fillRect(0, y, W, g.pied);
  c.fillStyle = k.cadre; c.fillRect(0, y, W, W / 90);
  /* Adresse longue (site provisoire) : coupée après le nom de domaine. */
  const court = k.court.replace(/\/?\?.*$/, ""), i = court.indexOf("/");
  const adresse = (x, yy, larg, centre) => {
    const o = { taille: g.t2, gras: 700, larg, couleur: vif, centre, inter: 1.2 };
    if (i > 0) { police(c, g.t2, INTER, 700); if (c.measureText(court).width > larg * 1.15) return ecrire(c, court.slice(0, i + 1) + "\n" + court.slice(i + 1), x, yy, Object.assign(o, { lignes: 2 })); }
    return ecrire(c, court, x, yy, o);
  };
  if (!g.qr) {   // story : le bas reste vide pour l'autocollant « Lien »
    let v = y + 48; v += ecrire(c, im.note, W / 2, v, { taille: g.t1, famille: JOST, gras: 700, larg: W - 2 * g.m, couleur: enc, centre: true }) + 10;
    adresse(W / 2, v, W - 2 * g.m, true); return;
  }
  const cy = y + W / 90 + (g.pied - W / 90) / 2, q = g.qr;
  boite(c, g.m, cy - q / 2, q, q, q * .07, "#FFFFFF");
  const m = encoder(k.lien); if (!m) throw new Error("adresse trop longue pour un QR code");
  const n = m.length, pas = q / (n + 8);   // 4 modules de marge blanche de chaque côté
  c.fillStyle = "#000000";
  for (let r = 0; r < n; r++) for (let s = 0; s < n;) { if (!m[r][s]) { s++; continue; } let l = 1; while (s + l < n && m[r][s + l]) l++; c.fillRect(g.m + (s + 4) * pas, cy - q / 2 + (r + 4) * pas, l * pas, pas + .02); s += l; }
  const x = g.m + q + g.m * .55, lx = W - g.m - g.logo, larg = (k.logo ? lx - g.m * .4 : W - g.m) - x;
  const o1 = { taille: g.t1, famille: JOST, gras: 700, larg, lignes: 2, equilibre: true, couleur: enc, inter: 1.08 }, o3 = { taille: g.t3, larg, lignes: 2, equilibre: true, couleur: enc, inter: 1.35 };
  let h = ecrire(c, im.pied, 0, 0, { ...o1, mesure: true }).h + g.t2 * 1.6 + ecrire(c, im.note, 0, 0, { ...o3, mesure: true }).h, v = cy - h / 2;
  v += ecrire(c, im.pied, x, v, o1) + g.t2 * .2; v += adresse(x, v, larg) + g.t2 * .2; ecrire(c, im.note, x, v, o3);
  if (k.logo) { boite(c, lx, cy - g.logo / 2, g.logo, g.logo, g.logo * .18, "#FFFFFF"); contenir(c, k.logo, lx + g.logo * .06, cy - g.logo * .44, g.logo * .88, g.logo * .88); }
}

/* ── Téléphone : l'accueil de l'appli, dessiné d'après les vraies tuiles de la commune ── */
async function telephone(c, k, x, y, w, bas) {
  const b = w * .033, r = w * .14; c.save(); c.beginPath(); c.rect(x - 90, y - 90, w + 180, bas - y + 90); c.clip();
  c.shadowColor = "rgba(20,37,29,.35)"; c.shadowBlur = 50; c.shadowOffsetY = 20; boite(c, x, y, w, bas - y + 200, r, NUIT); c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.beginPath(); c.roundRect(x + b, y + b, w - 2 * b, bas - y + 200, r - b); c.clip(); c.fillStyle = CREME; c.fillRect(x, y, w, bas - y);
  const u = (w - 2 * b) / 400, X = x + b, e = encre(k.couleur); let v = y + b;   // u : l'écran fait 400 points de large
  c.fillStyle = k.couleur; c.fillRect(X, v, 400 * u, 136 * u);
  const tx = k.logo ? 88 : 20;
  if (k.logo) { boite(c, X + 20 * u, v + 24 * u, 54 * u, 54 * u, 13 * u, "#FFFFFF"); contenir(c, k.logo, X + 24 * u, v + 28 * u, 46 * u, 46 * u); }
  ecrire(c, "Bienvenue sur l’appli de la", X + tx * u, v + 26 * u, { taille: 12.5 * u, larg: (380 - tx) * u, couleur: e });
  ecrire(c, k.titreAppli, X + tx * u, v + 44 * u, { taille: 25 * u, gras: 800, larg: (380 - tx) * u, couleur: e });
  ecrire(c, k.accroche, X + 20 * u, v + 97 * u, { taille: 14 * u, larg: 360 * u, couleur: e });
  v += 136 * u; c.fillStyle = k.cadre; c.fillRect(X, v, 400 * u, 6 * u); v += 24 * u;
  let col = 0;
  for (const t of k.tuiles) {
    if (t.id === "signaler") {
      boite(c, X + 20 * u, v, 360 * u, 80 * u, 18 * u, "#C2410C"); await pastille(c, "signaler", X + 35 * u, v + 18 * u, 44 * u, k, ["#CE6439", "#FFFFFF"]);
      ecrire(c, t.titre, X + 92 * u, v + 21 * u, { taille: 16 * u, gras: 700, larg: 276 * u, couleur: "#FFFFFF" }); ecrire(c, "Une photo suffit", X + 92 * u, v + 41 * u, { taille: 13.5 * u, larg: 276 * u, couleur: "#FFFFFF" });
      v += 92 * u; continue;
    }
    const cx = X + (col ? 206 : 20) * u; boite(c, cx, v, 174 * u, 122 * u, 18 * u, "#FFFFFF");
    await pastille(c, t.icone, cx + 15 * u, v + 15 * u, 42 * u, k);
    ecrire(c, t.titre, cx + 15 * u, v + 67 * u, { taille: 15 * u, gras: 700, larg: 146 * u, lignes: 2, inter: 1.2, couleur: "#17241D" });
    if (col) v += 134 * u; col = 1 - col;
  }
  c.restore();
}

/* ── En-tête avec photo ── */
/* basTitre : le voile bleu reste dense jusque-là, pour que le titre blanc se lise même sur une photo très claire. */
function enTete(c, k, W, h, basTitre) {
  c.fillStyle = k.couleur; c.fillRect(0, 0, W, h); const p = k.photo;
  if (!p) return encre(k.couleur);
  /* Bandeau très haut (story) : la photo commence plus bas, sous le titre ; au-dessus, la couleur du haut de la photo la prolonge. */
  const y0 = h > W * .75 ? h - W * .62 : 0, H = h - y0, e = Math.max(W / p.img.width, H / p.img.height), lw = W / e, lh = H / e, sx = (p.img.width - lw) * p.x, sy = (p.img.height - lh) * p.y;
  c.drawImage(p.img, sx, sy, lw, lh, 0, y0, W, H);
  if (y0) {
    const m = document.createElement("canvas"); m.width = m.height = 1; const x = m.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(p.img, sx, sy, lw, lh * .04, 0, 0, 1, 1);
    const q = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).join(), f = c.createLinearGradient(0, y0, 0, y0 + 170); f.addColorStop(0, `rgb(${q})`); f.addColorStop(1, `rgba(${q},0)`);
    c.fillStyle = `rgb(${q})`; c.fillRect(0, 0, W, y0 + 1); c.fillStyle = f; c.fillRect(0, y0, W, 170);
  }
  const d = c.createLinearGradient(0, 0, 0, h); const b = Math.min(.8, basTitre / h); d.addColorStop(0, "rgba(24,78,148,.8)"); d.addColorStop(b, "rgba(24,78,148,.66)"); d.addColorStop(Math.min(1, b + .2), "rgba(24,78,148,0)"); c.fillStyle = d; c.fillRect(0, 0, W, h);
  return "#FFFFFF";
}

async function pageTelephone(c, k, im, f, g, W, H) {
  const bas = H - g.pied, tx = W - g.m - g.telW;
  const oT = { taille: g.titre, famille: JOST, gras: 700, larg: W - 2 * g.m, lignes: 3, haut: g.telY - g.titreY - 20, inter: 1.03, equilibre: true };
  oT.couleur = enTete(c, k, W, g.haut, g.titreY + ecrire(c, im.titre, 0, 0, { ...oT, mesure: true }).h); ecrire(c, im.titre, g.m, g.titreY, oT);
  await telephone(c, k, tx, g.telY, g.telW, bas);
  /* Liste : les lignes se répartissent dans la hauteur libre, à la même taille de texte. */
  const n = im.fonctions.length, dispo = bas - g.liste - 24, pas = Math.min(dispo / Math.max(n, 1), g.titre * 1.05), ic = Math.min(pas * .84, g.titre * .62), x = g.m + ic + ic * .33, larg = tx - x - 22;
  let t = g.titre * .34; for (const [, s] of im.fonctions) t = Math.min(t, ecrire(c, s, 0, 0, { taille: t, gras: 700, larg, mesure: true }).t);
  let y = g.liste + (dispo - pas * n) / 2 + (pas - ic) / 2;
  for (const [p, s] of im.fonctions) { await pastille(c, p, g.m, y, ic, k); ecrire(c, s, x, y + ic / 2 - t * .55, { taille: t, gras: 700, larg: larg + 2, couleur: foncee(k.couleur) }); y += pas; }
}

/* ── Page « étapes » : bandeau de couleur, trois gestes, puis podium, notes ou phrase ── */
const PODIUM = [["🥈", "🦫", "Castor\ndu stade", 150, "#C9D6CE"], ["🥇", "🦊", "Renard\nmalin", 206, ""], ["🥉", "🐺", "Loup\ngris", 108, "#E3B98A"]];   // pseudos de la démonstration, jamais de vrais participants
const LETTRES = [["A", "#2E7D4F"], ["B", "#7DA63C"], ["C", "#E3B505"], ["D", "#D9742B"], ["E", "#B3261E"]];
async function pageEtapes(c, k, im, f, g, W, H) {
  const e = W / 1080, aff = f !== "publication" && f !== "story", haut = f === "story" ? 690 : aff ? 480 : 358, bas = H - g.pied, enc = encre(k.couleur), sombre = foncee(k.couleur);
  c.fillStyle = k.couleur; c.fillRect(0, 0, W, haut);
  const d = 206 * e, ey = f === "story" ? 278 : (haut - d) / 2, cx = W - g.m - d / 2;
  c.beginPath(); c.arc(cx, ey + d / 2, d / 2, 0, 7); c.fillStyle = CREME; c.fill(); c.drawImage(await picto(im.embleme, sombre, k.cadre), cx - d * .36, ey + d * .14, d * .72, d * .72);
  const o = { taille: (f === "story" ? 100 : 92) * e, famille: JOST, gras: 700, larg: W - 2 * g.m - d - 30, lignes: im.titre.includes("\n") ? im.titre.split("\n").length : 4, haut: haut - (f === "story" ? 290 : 60), inter: 1.04, equilibre: true, couleur: enc };
  const ht = ecrire(c, im.titre, 0, 0, { ...o, mesure: true }).h; ecrire(c, im.titre, g.m, ey + d / 2 - ht / 2, o);
  /* Trois gestes */
  const n = im.etapes.length, col = (W - 2 * g.m - (n - 1) * 24 * e) / n; let y = haut + (aff ? 56 : 40) * e, tt = 40 * e;
  for (const [, s] of im.etapes) tt = Math.min(tt, ecrire(c, s, 0, 0, { taille: tt, famille: JOST, gras: 700, larg: col, lignes: 2, mesure: true }).t);
  for (let i = 0; i < n; i++) {
    const x = g.m + i * (col + 24 * e), [p, s] = im.etapes[i];
    await pastille(c, p, x, y, 88 * e, k, p === "meteo" ? [k.cadre, encre(k.cadre)] : null);
    ecrire(c, s, x, y + 104 * e, { taille: tt, famille: JOST, gras: 700, larg: col + 2, lignes: 2, inter: 1.12, couleur: sombre });
  }
  y += 104 * e + tt * 2.24 + 24 * e;
  const b = im.bas, libre = bas - y, phrase = b.type === "phrase", lg = phrase ? W - 2 * g.m : 360 * e;
  const oT = { taille: 56 * e, famille: JOST, gras: 700, larg: lg, lignes: 3, inter: 1.06, couleur: sombre }, oP = { taille: 32 * e, larg: lg, lignes: 4, equilibre: true, inter: 1.35, couleur: sombre };
  const h1 = ecrire(c, b.titre, 0, 0, { ...oT, mesure: true }).h, h2 = ecrire(c, b.texte, 0, 0, { ...oP, mesure: true }).h, h3 = b.note ? 44 * e : 0;
  let v = y + (libre - h1 - h2 - h3 - 14 * e) / 2;
  v += ecrire(c, b.titre, g.m, v, oT) + 14 * e; v += ecrire(c, b.texte, g.m, v, oP) + 12 * e; if (b.note) ecrire(c, b.note, g.m, v, { taille: 24 * e, larg: lg, couleur: sombre });
  const zx = g.m + lg + 30 * e, zw = W - g.m - zx;
  if (b.type === "podium") {
    const s = Math.min(e, libre / 420), w = (zw - 20 * s) / 3;
    PODIUM.forEach(([med, bete, nom, h, coul], i) => {
      const x = zx + i * (w + 10 * s), hy = bas - h * s; c.beginPath(); c.roundRect(x, hy, w, h * s, [16 * s, 16 * s, 0, 0]); c.fillStyle = coul || k.cadre; c.fill(); c.fillStyle = "#000000";
      c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `${58 * s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.fillText(med, x + w / 2, hy + 70 * s);
      c.font = `${76 * s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.fillText(bete, x + w / 2, hy - 92 * s);
      ecrire(c, nom, x + w / 2, hy - 78 * s, { taille: 31 * s, famille: JOST, gras: 700, larg: w, lignes: 2, inter: 1.08, centre: true, couleur: sombre });
    });
  } else if (b.type === "lettres") {
    const p = zw / 5, t = p * .86; LETTRES.forEach(([l, coul], i) => { const x = zx + i * p + (p - t), cy = y + libre / 2 - t / 2; boite(c, x, cy, t, t, t * .24, coul); ecrire(c, l, x + t / 2, cy + t * .14, { taille: t * .66, famille: JOST, gras: 700, larg: t, centre: true, couleur: encre(coul) }); });
  }
}

/* Dessine un format. k : { couleur, cadre, logo, photo, lien, court, titreAppli, accroche, tuiles }. px : largeur voulue. */
export async function dessiner(f, im, k, px) {
  await chargerPolices();
  const F = FORMATS[f], g = T[f] || T.affiche, cv = document.createElement("canvas"); cv.width = px || F.px; cv.height = Math.round(cv.width * F.h / F.w);
  const c = cv.getContext("2d"); if (!c) throw new Error("image trop grande pour cet appareil");
  c.scale(cv.width / F.w, cv.width / F.w); c.fillStyle = CREME; c.fillRect(0, 0, F.w, F.h + 2);
  await (im.type === "telephone" ? pageTelephone : pageEtapes)(c, k, im, f, g, F.w, F.h); await pied(c, k, im, f, g, F.w, F.h);
  return cv;
}

/* ── Fichiers ── */
const octets = t => new TextEncoder().encode(t);
const enBlob = (cv, type, q) => new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error("image trop grande pour cet appareil")), type, q));
/* PDF d'une page : l'image pleine page, au format exact du papier. */
async function pdf(cv, mm, titre) {
  const jpg = new Uint8Array(await (await enBlob(cv, "image/jpeg", .93)).arrayBuffer()), [w, h] = mm.map(v => (v * 72 / 25.4).toFixed(2)), dessin = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
  const hex = "FEFF" + [...titre].map(s => s.codePointAt(0).toString(16).padStart(4, "0")).join("");
  const objs = [["<</Type/Catalog/Pages 2 0 R>>"], ["<</Type/Pages/Kids[3 0 R]/Count 1>>"], [`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`],
    [`<</Length ${dessin.length}>>\nstream\n${dessin}\nendstream`], [`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, "\nendstream"], [`<</Title<${hex}>>>`]];
  const bouts = [octets("%PDF-1.4\n")], pos = []; let n = bouts[0].length; const aj = b => { b = typeof b === "string" ? octets(b) : b; bouts.push(b); n += b.length; };
  objs.forEach((o, i) => { pos.push(n); aj(`${i + 1} 0 obj\n`); o.forEach(aj); aj("\nendobj\n"); });
  const x = n; aj(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${objs.length + 1}/Root 1 0 R/Info 6 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(bouts, { type: "application/pdf" });
}
export async function fichier(f, im, k, titre) {
  const cv = await dessiner(f, im, k), F = FORMATS[f], b = F.ext === "pdf" ? await pdf(cv, F.mm, titre) : await enBlob(cv, "image/png");
  cv.width = cv.height = 0;   // rend la mémoire tout de suite (iPhone)
  return b;
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
/* ZIP sans compression (images et PDF le sont déjà). l : [[nom, Blob]]. */
export async function zip(l) {
  const corps = [], fin = []; let pos = 0, tf = 0; const d = new Date(), jour = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), heure = d.getHours() << 11 | d.getMinutes() << 5;
  for (const [nom, blob] of l) {
    const o = new Uint8Array(await blob.arrayBuffer()), n = octets(nom); let crc = -1; for (let i = 0; i < o.length; i++) crc = CRC[(crc ^ o[i]) & 255] ^ (crc >>> 8); crc = (crc ^ -1) >>> 0;
    const t = (sig, champs) => { const v = new DataView(new ArrayBuffer(champs.reduce((s, [a]) => s + a, 4))); v.setUint32(0, sig, true); let p = 4; for (const [a, x] of champs) { a === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += a; } return new Uint8Array(v.buffer); };
    const com = [[2, 20], [2, 0x800], [2, 0], [2, heure], [2, jour], [4, crc], [4, o.length], [4, o.length], [2, n.length], [2, 0]];
    const e = t(0x04034b50, com); corps.push(e, n, o); const c = t(0x02014b50, [[2, 20], ...com, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]); fin.push(c, n); pos += e.length + n.length + o.length; tf += c.length + n.length;
  }
  const v = new DataView(new ArrayBuffer(22)); v.setUint32(0, 0x06054b50, true); v.setUint16(8, l.length, true); v.setUint16(10, l.length, true); v.setUint32(12, tf, true); v.setUint32(16, pos, true);
  return new Blob([...corps, ...fin, new Uint8Array(v.buffer)], { type: "application/zip" });
}
