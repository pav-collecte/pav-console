// Bilan pour la console (essai) ; rien à répondre quand l'envoi part du déclencheur du matin.
const b = $input.all().map(i => i.json).find(x => x.bilan) || { bilan: true, mails: [], detail: [] };
return [{ json: Object.assign({ ok: true, console: !!$('Alertes : depart').first().json.console }, b) }];
