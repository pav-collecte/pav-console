// Patch de la console (inversion des points, étape 2, 21/12), exécuté dans la page n8n (store pinia). Renvoie un bilan.
// Ne publie rien : le brouillon est ensuite enregistré (Ctrl+S) et publié seulement avec l'accord de Laurent.
return (async () => {
  const BASE = 'https://pav-console.mairie-albon.fr/n8n/base-pav/etape8/';
  const get = async f => { for (let i = 0; i < 20; i++) { try { const r = await fetch(BASE + f, { cache: 'no-store' }); if (r.ok) return await r.text(); } catch (e) {} await new Promise(o => setTimeout(o, 5000)); } throw new Error('absent ' + f); };
  const [sqlL, sqlE, emu, app] = await Promise.all(['ref-lire.sql', 'ref-ecrire.sql', 'ref-emuler.js', 'ref-appliquer.js'].map(get));
  const P = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia, ws = P._s.get('workflows');
  const nodes = JSON.parse(JSON.stringify(ws.workflow.nodes)), conns = JSON.parse(JSON.stringify(ws.workflow.connections));
  const N = n => nodes.find(x => x.name === n);
  const FLUX = [
    { cle: 'point', amont: 'Commune du point', calcul: 'Lignes du point', format: 'valeurs-points', anciens: ['Lire prefixe et points', 'Ajouter au Referentiel'] },
    { cle: 'modif', amont: 'Point a modifier', calcul: 'Lignes du point (modif)', format: 'grille-A', anciens: ['Lire la feuille (modif point)', 'Ajouter les lignes modifiees', 'Retirer les anciennes lignes'] },
    { cle: 'suppr', amont: 'Point a supprimer', calcul: 'Lignes a supprimer', format: 'grille', anciens: ['Lire la feuille Referentiel', 'Supprimer les lignes'] },
    { cle: 'import', amont: 'Points a importer', calcul: 'Lignes a importer', format: 'valeurs-import', anciens: ['Lire prefixe et points (import)', 'Ajouter les points importes'] },
  ];
  const pg0 = N('Referentiel (base, console)'), http0 = N('Ajouter au Referentiel');
  if (!pg0 || !http0 || !N('Formater l erreur')) throw new Error('nœuds modèles introuvables');
  const uid = () => crypto.randomUUID();
  const out = (a, i, b) => { const s = (conns[a] = conns[a] || { main: [] }).main; while (s.length <= i) s.push([]); s[i].push({ node: b, type: 'main', index: 0 }); };
  const bilan = [];
  for (const F of FLUX) {
    if (N('Referentiel (base, ' + F.cle + ')')) { bilan.push(F.cle + ' déjà fait'); continue; }
    for (const n of [F.amont, F.calcul].concat(F.anciens)) if (!N(n)) throw new Error('absent : ' + n);
    const dernier = F.anciens[F.anciens.length - 1];
    const suite = ((conns[dernier] || {}).main || [[]])[0].map(x => x.node);
    if (!suite.length) throw new Error('pas de suite après ' + dernier);
    const pos = N(F.anciens[0]).position, posW = N(dernier).position;
    const nL = 'Referentiel (base, ' + F.cle + ')', nEm = 'Referentiel émulé (' + F.cle + ')', nAp = 'Nouveau Referentiel (' + F.cle + ')', nEc = 'Écrire Referentiel (base, ' + F.cle + ')', nCp = 'Copie du Referentiel (classeur, ' + F.cle + ')';
    const code = (name, js, p) => ({ id: uid(), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: p, onError: 'continueErrorOutput', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: js } });
    nodes.push({ id: uid(), name: nL, type: pg0.type, typeVersion: pg0.typeVersion, position: [pos[0], pos[1] - 120], credentials: JSON.parse(JSON.stringify(pg0.credentials)), alwaysOutputData: true,
      parameters: { resource: 'database', operation: 'executeQuery', query: sqlL, options: { queryReplacement: '={{ [String(($("API console").first().json.body || {}).commune || "")] }}' } } });
    nodes.push(code(nEm, emu.split('__FLUX__').join(F.cle).split('__FORMAT__').join(F.format), [pos[0] + 180, pos[1] - 120]));
    nodes.push(code(nAp, app.split('__SOURCE__').join(nEm).split('__CALCUL__').join(F.calcul), [posW[0], posW[1] - 120]));
    nodes.push({ id: uid(), name: nEc, type: pg0.type, typeVersion: pg0.typeVersion, position: [posW[0] + 180, posW[1] - 120], credentials: JSON.parse(JSON.stringify(pg0.credentials)), onError: 'continueErrorOutput',
      parameters: { resource: 'database', operation: 'executeQuery', query: sqlE, options: { queryReplacement: "={{ [$('" + nAp + "').first().json.commune, $('" + nAp + "').first().json.lignes] }}" } } });
    nodes.push({ id: uid(), name: nCp, type: http0.type, typeVersion: http0.typeVersion, position: [posW[0] + 360, posW[1] - 120], credentials: JSON.parse(JSON.stringify(http0.credentials)), onError: 'continueErrorOutput',
      parameters: Object.assign(JSON.parse(JSON.stringify(http0.parameters)), { method: 'PUT',
        url: "={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + $('" + F.amont + "').first().json.classeur + '/values/' + encodeURIComponent($('" + nAp + "').first().json.plage) + '?valueInputOption=RAW' }}",
        jsonBody: "={{ JSON.stringify({ values: $('" + nAp + "').first().json.copie }) }}" }) });
    // Câblage : amont → lecture base → émulation → calcul (inchangé) → application → écriture base → copie classeur → suite d'avant
    conns[F.amont].main[0] = conns[F.amont].main[0].filter(x => x.node !== F.anciens[0]);
    out(F.amont, 0, nL); out(nL, 0, nEm); out(nEm, 0, F.calcul); out(nEm, 1, 'Formater l erreur');
    conns[F.calcul].main[0] = []; out(F.calcul, 0, nAp);
    out(nAp, 0, nEc); out(nAp, 1, 'Formater l erreur');
    out(nEc, 0, nCp); out(nEc, 1, 'Formater l erreur');
    suite.forEach(s => out(nCp, 0, s)); out(nCp, 1, 'Formater l erreur');
    // Anciens nœuds Google retirés (lecture et écritures directes du classeur)
    F.anciens.forEach(a => { const i = nodes.findIndex(x => x.name === a); nodes.splice(i, 1); delete conns[a]; });
    Object.keys(conns).forEach(k => conns[k].main = (conns[k].main || []).map(o => (o || []).filter(x => !F.anciens.includes(x.node))));
    bilan.push(F.cle + ' : ' + suite.join(' + '));
  }
  ws.setNodes(nodes); ws.setConnections(conns); P._s.get('ui').markStateDirty();
  return { bilan, noeuds: nodes.length };
})();
