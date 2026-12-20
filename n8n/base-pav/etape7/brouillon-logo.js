// Brouillons (20/12, v13) : logo du brouillon déposé en petit fichier Drive (dossier racine des communes), envoi multipart en base64.
const b = $input.first().json;
const ext = b.logoMime.includes('png') ? 'png' : (b.logoMime.includes('svg') ? 'svg' : 'jpg');
const nl = String.fromCharCode(13, 10);
const meta = JSON.stringify({ name: 'brouillon-' + b.id + '-logo.' + ext, parents: ['1AK3F2wsyxDDKbYacSLS9ukFbgkc2WGZr'], mimeType: b.logoMime });
const corps = '--pavlogo' + nl + 'Content-Type: application/json; charset=UTF-8' + nl + nl + meta + nl
  + '--pavlogo' + nl + 'Content-Type: ' + b.logoMime + nl + 'Content-Transfer-Encoding: base64' + nl + nl + b.logo64 + nl + '--pavlogo--';
return [{ json: { corps } }];
