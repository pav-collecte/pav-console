// Import unique des brouillons (20/12, v13) : brouillons avec logo, adresse Drive en place (même ordre que les dépôts).
const avec = $('Brouillons à importer').all().map(i => i.json).filter(b => b.logo64);
return $input.all().map((it, k) => { const b = Object.assign({}, avec[k]); b.logo = it.json && it.json.id ? 'drive:' + it.json.id : ''; b.logo64 = ''; return { json: b }; });
