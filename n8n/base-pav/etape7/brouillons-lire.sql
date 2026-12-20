-- Brouillons (20/12, v13) : sous la forme de l'onglet Brouillons (values, en-tête compris ; le JSON du brouillon en colonne D).
-- Le logo revient dans donnees.logo sous la forme « drive:<id> » : la console le recharge à part (action « logo »).
SELECT jsonb_build_array(jsonb_build_array('id', 'nom', 'maj', 'donnees'))
  || coalesce((SELECT jsonb_agg(jsonb_build_array(id, nom, coalesce(maj, ''), (donnees || jsonb_build_object('logo', coalesce(logo, '')))::text) ORDER BY cree_le, id)
       FROM pav.brouillons), '[]'::jsonb) AS "values";
