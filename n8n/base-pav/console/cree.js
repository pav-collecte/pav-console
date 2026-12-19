const n = $('Nouveau code').first().json;
if (!n || !n.code) return [{ json: { copier: false } }];
return sortie([{ code: txt(n.code), nom: txt(n.nom).slice(0, 80), actif: true, role: null, agenda: txt(n.agenda) || null, salles: txt(n.salles) || null,
  email: txt(n.email).slice(0, 120) || null, pseudo: null, podium: oui(n.podium), vue: null }], []);
