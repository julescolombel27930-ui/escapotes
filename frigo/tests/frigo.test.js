// Lancer avec : node --test frigo/tests/*.test.js
const { test } = require('node:test'), eq = require('node:assert/strict');
const Cal = require('../js/calcul.js'), Rayon = require('../js/rayons.js');
const dates = (t, de, n) => Array.from({ length: n }, (_, i) => Cal.plus(de, i)).filter(j => Cal.tombe(t, j));

test('jours de la semaine et lundis', () => {
  eq.equal(Cal.js('2027-01-01'), 4); eq.equal(Cal.lundi('2027-01-01'), '2026-12-28'); eq.equal(Cal.lundi('2027-01-04'), '2027-01-04');
  eq.equal(Cal.plus('2027-03-27', 2), '2027-03-29');
});
test('répétitions', () => {
  eq.deepEqual(dates({ debut: '2027-01-06', rep: 'sem', jours: [0, 2] }, '2027-01-01', 14), ['2027-01-06', '2027-01-11', '2027-01-13']);
  eq.deepEqual(dates({ debut: '2027-01-06', rep: '2sem', jours: [2] }, '2027-01-01', 35), ['2027-01-06', '2027-01-20', '2027-02-03']);
  eq.deepEqual(dates({ debut: '2027-01-31', rep: 'mois' }, '2027-01-01', 90), ['2027-01-31', '2027-02-28', '2027-03-31']);
  eq.deepEqual(dates({ debut: '2027-01-06', rep: 'non' }, '2027-01-01', 30), ['2027-01-06']);
  eq.deepEqual(dates({ debut: '2027-01-01', rep: 'jour', fin: '2027-01-03' }, '2027-01-01', 30).length, 3);
});
test('le rang avance de un à chaque fois, quel que soit le rythme', () => {
  for (const t of [{ debut: '2027-01-06', rep: 'sem', jours: [0, 2, 5] }, { debut: '2027-01-06', rep: '2sem', jours: [2, 4] }, { debut: '2027-01-08', rep: 'sem', jours: [1, 2] }, { debut: '2027-01-31', rep: 'mois' }, { debut: '2027-01-02', rep: 'jour' }])
    eq.deepEqual(dates(t, '2027-01-01', 200).map(j => Cal.rang(t, j)), dates(t, '2027-01-01', 200).map((_, i) => i), JSON.stringify(t));
});
test('chacun son tour, chacun sa semaine, et le changement d’une fois', () => {
  const t = { debut: '2027-01-04', rep: 'jour', qui: ['a', 'b', 'c'], tour: 'fois' };
  eq.deepEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map(j => Cal.pour(t, j)[0]), ['a', 'b', 'c', 'a']);
  eq.deepEqual(Cal.pour(t, '2027-01-05', { qui: ['c'] }), ['c']);
  eq.deepEqual(Cal.pour(t, '2027-01-05', null, x => x !== 'b'), ['c']);
  const s = { ...t, tour: 'semaine' }; eq.deepEqual(['2027-01-10', '2027-01-11', '2027-01-18'].map(j => Cal.pour(s, j)[0]), ['a', 'b', 'c']);
});
test('une fois déplacée, sautée ou faite', () => {
  const taches = { p: { nom: 'Poubelles', debut: '2027-01-05', rep: 'sem', jours: [1], qui: [] } };
  const jours = { 'p_2027-01-05': { t: 'p', j: '2027-01-05', vers: '2027-01-07' }, 'p_2027-01-12': { t: 'p', j: '2027-01-12', saute: true } };
  let r = Cal.prevu(taches, jours, '2027-01-04', '2027-01-20');
  eq.deepEqual(Object.keys(r).filter(j => r[j].length), ['2027-01-07', '2027-01-19']);
  eq.equal(r['2027-01-07'][0].j, '2027-01-05');
  r = Cal.prevu(taches, { 'p_2027-01-05': { t: 'p', j: '2027-01-05', fait: 5, par: 'a' } }, '2027-01-05', '2027-01-05');
  eq.equal(r['2027-01-05'][0].par, 'a');
});
test('retards', () => {
  const f = (t, j = {}) => Cal.retards({ x: { nom: 'x', ...t } }, j, '2027-01-08').map(r => r.date);
  eq.deepEqual(f({ debut: '2026-12-20', rep: 'non' }), ['2026-12-20']);
  eq.deepEqual(f({ debut: '2026-12-20', rep: 'non' }, { x_u: { t: 'x', j: '2026-12-20', fait: 1 } }), []);
  eq.deepEqual(f({ debut: '2026-12-01', rep: 'jour' }), []);
  eq.deepEqual(f({ debut: '2026-12-01', rep: 'sem', jours: [2] }), ['2027-01-06']);
  eq.deepEqual(f({ debut: '2026-12-01', rep: 'sem', jours: [0] }), []);
  eq.deepEqual(f({ debut: '2027-01-07', rep: 'non', type: 'rdv' }), []);
});
test('rayons', () => {
  const r = { 'Lait': 'Frais', '2 briques de lait de coco': 'Épicerie salée', "lait d'avoine": 'Boissons', '6 oeufs': 'Frais', 'Pommes de terre': 'Fruits et légumes', 'pomme': 'Fruits et légumes', 'Shampoing X': 'Autre', 'shampooing': 'Hygiène', 'papier toilette x12': 'Entretien', 'Glace vanille': 'Surgelés', 'truc': 'Autre', 'eau': 'Boissons', 'gâteau': 'Petit déj et sucré' };
  for (const k in r) eq.equal(Rayon.trouve(k), r[k], k);
});
test('lire une ligne de courses', () => {
  const g = [{ id: 'l', nom: 'Léa' }, { id: 't', nom: 'Tom' }, { id: 'm', nom: 'Mamie Jo' }];
  eq.deepEqual(Rayon.lire('6 œufs, yaourts soja pour lea, pizza pour Tom et Mamie Jo', g), [{ nom: '6 œufs', qui: null }, { nom: 'Yaourts soja', qui: ['l'] }, { nom: 'Pizza', qui: ['t', 'm'] }]);
  eq.deepEqual(Rayon.lire('1,5 L de lait', g), [{ nom: '1,5 L de lait', qui: null }]);
  eq.deepEqual(Rayon.lire('sauce pour pâtes', g), [{ nom: 'Sauce pour pâtes', qui: null }]);
  eq.deepEqual(Rayon.lire('pain pour tout le monde', g), [{ nom: 'Pain', qui: [] }]);
  eq.equal(Rayon.slug('6 œufs'), Rayon.slug('Oeuf')); eq.equal(Rayon.slug('2 yaourts'), Rayon.slug('yaourt'));
});
test('repérer un manque dans la discussion', () => {
  const r = { 'Y a plus de lait': ['Lait'], "on n'a plus de pain et d'œufs stp": ['Pain', 'Œufs'], 'Faut racheter du café': ['Café'], 'tu peux prendre des bananes en rentrant ?': ['Bananes'], 'il faut des croquettes': ['Croquettes'], 'je rentre à 18h': [], 'y a plus de place': [], 'je prends le bus': [], 'je peux pas prendre la voiture': [] };
  for (const k in r) eq.deepEqual(Rayon.manque(k), r[k], k);
});
