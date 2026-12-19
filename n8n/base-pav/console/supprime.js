const code = txt((() => { try { return $('Agent a supprimer').first().json.code; } catch (e) { return ''; } })() || corps.code).toUpperCase();
if (!code) return [{ json: { copier: false } }];
return sortie([], [code]);
