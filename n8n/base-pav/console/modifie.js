// La ligne réellement écrite : plages A:E (code, nom, actif, rôle, agenda), I (salles), J:K (points, e-mail), M:N (podium, vue).
const lot = (($('Ligne de l agent').first().json.corpsBatch || {}).data) || [];
// La ligne 1 (en-têtes) est aussi réécrite dans le même lot : on ne garde que les plages de la ligne de l'agent.
const plage = re => (lot.find(d => re.test(d.range || '') && !/^Releveurs![A-Z]+1(:[A-Z]+1)?$/.test(d.range)) || {}).values;
const a = plage(/^Releveurs!A\d+:E\d+$/);
if (!a || !a[0] || !txt(a[0][0])) return [{ json: { copier: false } }];
const [code, nom, actif, role, agenda] = a[0].map(txt);
const i = (plage(/^Releveurs!I\d+$/) || [[]])[0], jk = (plage(/^Releveurs!J\d+:K\d+$/) || [[]])[0], mn = (plage(/^Releveurs!M\d+:N\d+$/) || [[]])[0];
// Nouveau code tiré : l'ancien compte disparaît, la fiche référent suit le nouveau code.
const ancien = txt((() => { try { return $('Agent a modifier').first().json.code; } catch (e) { return ''; } })() || corps.code).toUpperCase();
const renommer = (ancien && ancien !== code.toUpperCase()) ? [{ ancien, nouveau: code }] : [];
return sortie([{ code, nom: nom.slice(0, 80), actif: !/^non$/i.test(actif), role: role || null, agenda: agenda || null, salles: txt(i[0]) || null,
  email: txt(jk[1]).slice(0, 120) || null, pseudo: null, podium: oui(mn[0]), vue: txt(mn[1]) || null }], [], renommer);
