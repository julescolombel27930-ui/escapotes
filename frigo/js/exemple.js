// Une famille inventée pour essayer l'app sans rien créer. Les dates suivent le jour où on l'ouvre.
function familleExemple() {
  const a = Cal.auj(), L = Cal.lundi(a), h = 36e5, t = Date.now(), d = { membres: {}, messages: {}, taches: {}, jours: {}, courses: {}, habitudes: {}, reglages: {} };
  d.reglages.famille = { nom: 'Chez nous' };
  d.membres = {
    marc: { nom: 'Marc', c: 1, o: 1, aimepas: 'les champignons' },
    ines: { nom: 'Inès', c: 0, o: 2, tailles: 'chaussures 38, hauts M' },
    lea: { nom: 'Léa', c: 2, o: 3, allergies: 'lactose', tailles: 'chaussures 37, collants 14 ans' },
    tom: { nom: 'Tom', c: 4, o: 4, allergies: 'noix et noisettes', aimepas: 'les yaourts aux morceaux' }
  };
  const T = (id, nom, rep, jours, qui, tour, x) => { d.taches[id] = { nom, type: 'tache', debut: Cal.plus(L, -14), heure: '', rep, jours, qui, tour: tour || '', par: 'ines', ...x } };
  T('vais', 'Vider le lave-vaisselle', 'jour', [], ['lea', 'tom', 'marc', 'ines'], 'fois');
  T('table', 'Mettre la table', 'jour', [], ['tom', 'lea'], 'fois', { heure: '19:00' });
  T('poub', 'Sortir les poubelles', 'sem', [1, 4], ['marc', 'tom'], 'fois', { heure: '20:30' });
  T('linge', 'Lancer une lessive', 'sem', [2, 5], []);
  T('aspi', 'Passer l’aspirateur', 'sem', [5], ['ines', 'marc', 'lea', 'tom'], 'semaine');
  T('bain', 'Nettoyer la salle de bain', '2sem', [6], ['marc', 'ines'], 'fois');
  T('dent', 'Dentiste de Tom', 'non', [], ['ines', 'tom'], '', { type: 'rdv', debut: Cal.plus(a, 1), heure: '17:15' });
  T('foot', 'Match de Léa', 'non', [], ['lea', 'marc'], '', { type: 'rdv', debut: Cal.plus(L, Cal.js(a) > 5 ? 12 : 5), heure: '14:00' });
  for (let j = L; j < a; j = Cal.plus(j, 1)) for (const id of ['vais', 'table', 'poub', 'linge', 'aspi']) if (Cal.tombe(d.taches[id], j)) { const q = Cal.pour(d.taches[id], j); d.jours[id + '_' + j] = { t: id, j, fait: t - (Cal.num(a) - Cal.num(j)) * 24 * h, par: q[0] || 'ines' } }
  const q0 = Cal.pour(d.taches.vais, a)[0]; d.jours['vais_' + a] = { t: 'vais', j: a, fait: t - .6 * h, par: q0 };
  const C = (nom, qui, detail, par) => { d.courses['c' + Object.keys(d.courses).length] = { nom, qui, detail: detail || '', rayon: Rayon.trouve(nom), par: par || qui[0] || 'ines', le: t - 9 * h + Object.keys(d.courses).length, etat: 'a' } };
  C('Lait d’avoine', ['lea'], 'sans sucres ajoutés, 2 briques'); C('Lait', [], 'demi-écrémé, 6 bouteilles'); C('Yaourts soja', ['lea'], 'vanille'); C('Yaourts', ['tom'], 'sans morceaux, fraise');
  C('Café', ['marc', 'ines'], 'en grains', 'marc'); C('Shampooing', ['ines'], 'cheveux bouclés'); C('Gel douche', ['tom'], ''); C('Pommes', [], '1 kg'); C('Poulet', [], 'pour dimanche'); C('Pâtes', [], ''); C('Papier toilette', [], '');
  const H = (nom, qui, detail, fois) => { d.habitudes['h' + Object.keys(d.habitudes).length] = { nom, qui, detail: detail || '', rayon: Rayon.trouve(nom), fois, fixe: false } };
  H('Céréales', ['tom'], 'celles au miel', 6); H('Pommes', [], '1 kg', 7); H('Biscuits', ['tom'], 'sans noisettes', 4); H('Yaourts soja', ['lea'], 'vanille', 8); H('Fromage', ['marc'], 'comté 12 mois', 5); H('Thé', ['ines'], 'vert, en vrac', 3); H('Pain de mie', [], 'complet', 4); H('Déodorant', ['lea'], 'sans alcool', 2); H('Eau gazeuse', ['ines'], '', 3); H('Mousse à raser', ['marc'], 'peau sensible', 2);
  d.reglages.sortie = { de: 'marc', le: t - .5 * h, quand: 'ce soir', etat: 'prep', rep: { lea: t - .4 * h } };
  const M = (de, txt, il, x) => { d.messages['m' + Object.keys(d.messages).length] = { de, t: txt, k: 'm', le: t - il * h, ...x } };
  M('ines', 'Je rentre vers 19h, qui lance le repas ?', 3); M('marc', 'Moi, je fais des pâtes', 2.8, { r: { ines: '❤️', tom: '👍' } }); M('tom', 'y a plus de céréales', 1.1);
  M('marc', '', .5, { k: 'sortie', s: d.reglages.sortie.le }); M('lea', 'J’ai tout mis dans la liste', .4);
  return { d, moi: 'marc' };
}
