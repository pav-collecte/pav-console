// Import unique des brouillons (20/12, v13) : multipart de chaque logo (un élément par brouillon qui en a un).
const nl = String.fromCharCode(13, 10);
return $input.all().map(it => { const b = it.json; const ext = b.logoMime.includes('png') ? 'png' : (b.logoMime.includes('svg') ? 'svg' : 'jpg');
  const meta = JSON.stringify({ name: 'brouillon-' + b.id + '-logo.' + ext, parents: ['1AK3F2wsyxDDKbYacSLS9ukFbgkc2WGZr'], mimeType: b.logoMime });
  return { json: { corps: '--pavlogo' + nl + 'Content-Type: application/json; charset=UTF-8' + nl + nl + meta + nl + '--pavlogo' + nl + 'Content-Type: ' + b.logoMime + nl
    + 'Content-Transfer-Encoding: base64' + nl + nl + b.logo64 + nl + '--pavlogo--' } }; });
