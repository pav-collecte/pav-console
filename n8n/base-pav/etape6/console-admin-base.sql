-- Console (20/12, v10) : code administrateur vérifié par son empreinte et onglet Communes, lus dans la base.
-- $1 = code saisi (comparé, jamais enregistré).
SELECT coalesce((SELECT empreinte = encode(sha256(convert_to(btrim($1), 'UTF8')), 'hex') FROM pav.empreintes WHERE cle = 'console.codeAdmin'), false) AS code_ok,
  (SELECT count(*)::int FROM pav.empreintes WHERE cle = 'console.codeAdmin') AS empreinte,
  coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Communes'), '[]'::jsonb) AS communes;
