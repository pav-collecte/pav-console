// Brouillons (20/12, v13) : le brouillon à écrire, avec l'adresse du logo déposé.
const b = Object.assign({}, $('Ecriture du brouillon').first().json);
const id = String(($input.first().json || {}).id || '');
if (!id) throw new Error('Logo du brouillon non déposé sur le Drive : réessayez.');
b.logo = 'drive:' + id; b.logo64 = '';
return [{ json: b }];
