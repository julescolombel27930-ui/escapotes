// Dates, répétitions et « chacun son tour ». Aucune lecture d'écran ni de base ici : tout se teste avec node.
// Une date est un texte 'AAAA-MM-JJ' à l'heure du téléphone ; lundi = 0, dimanche = 6.
const Cal = (() => {
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const deux = n => String(n).padStart(2, '0');
  const num = s => { const [a, m, j] = s.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, j) / 864e5) };
  const txt = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + deux(d.getUTCMonth() + 1) + '-' + deux(d.getUTCDate()) };
  const iso = d => d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate());
  const auj = () => iso(new Date());
  const plus = (s, n) => txt(num(s) + n);
  const js = s => (num(s) + 3) % 7;
  const lundi = s => plus(s, -js(s));
  const semaines = (a, b) => (num(lundi(b)) - num(lundi(a))) / 7;
  const finMois = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const moisEntre = (a, b) => { const [x, y] = [a, b].map(s => s.split('-').map(Number)); return (y[0] - x[0]) * 12 + y[1] - x[1] };

  const joursDe = t => (t.jours && t.jours.length ? [...new Set(t.jours)].sort((a, b) => a - b) : [js(t.debut)]);

  // La tâche tombe-t-elle ce jour-là ?
  function tombe(t, j) {
    if (!t.debut || j < t.debut || (t.fin && j > t.fin)) return false;
    switch (t.rep) {
      case 'jour': return true;
      case 'sem': return joursDe(t).includes(js(j));
      case '2sem': return joursDe(t).includes(js(j)) && semaines(t.debut, j) % 2 === 0;
      case 'mois': { const [a, m, d] = j.split('-').map(Number); return d === Math.min(Number(t.debut.slice(8)), finMois(a, m)) }
      default: return j === t.debut;
    }
  }
  // Combien de fois la tâche est déjà tombée avant ce jour : c'est ce qui fait tourner les tours
  function rang(t, j) {
    if (t.rep === 'jour') return num(j) - num(t.debut);
    if (t.rep === 'mois') return moisEntre(t.debut, j);
    if (t.rep === 'sem' || t.rep === '2sem') {
      const l = joursDe(t), pas = t.rep === 'sem' ? 1 : 2, avant = d => l.filter(x => x < js(d)).length;
      return semaines(t.debut, j) / pas * l.length + avant(j) - avant(t.debut);
    }
    return 0;
  }
  // Qui s'en occupe ce jour-là. « x » est le changement fait juste pour cette fois
  function pour(t, j, x, existe = () => true) {
    const garde = l => (l || []).filter(existe);
    if (x && x.qui) return garde(x.qui);
    const l = garde(t.qui);
    if (!t.tour || l.length < 2 || !t.rep || t.rep === 'non') return l;
    return [l[(t.tour === 'semaine' ? semaines(t.debut, j) : rang(t, j)) % l.length]];
  }
  const cleJour = (t, id, j) => id + '_' + (!t.rep || t.rep === 'non' ? 'u' : j);

  // Tout ce qui est prévu du jour « de » au jour « a », changements d'une fois compris : { date: [fois…] }
  function prevu(taches, jours, de, a, existe) {
    const r = {}, n0 = num(de), n1 = num(a);
    for (let n = n0; n <= n1; n++) r[txt(n)] = [];
    const fois = (id, t, j, x, date) => ({ id, t, j, date, x: x || null, cle: cleJour(t, id, j), qui: pour(t, j, x, existe), fait: (x && x.fait) || 0, par: (x && x.fait && x.par) || null, heure: (x && x.heure) || t.heure || '' });
    for (const id in taches) {
      const t = taches[id];
      for (let n = n0; n <= n1; n++) {
        const j = txt(n); if (!tombe(t, j)) continue;
        const x = jours[cleJour(t, id, j)];
        if (x && (x.saute || (x.vers && x.vers !== j))) continue;
        r[j].push(fois(id, t, j, x, j));
      }
    }
    // Les fois déplacées d'un autre jour vers celui-ci
    for (const k in jours) {
      const x = jours[k], t = taches[x.t];
      if (!t || !x.vers || x.saute || x.vers === x.j || !r[x.vers] || !tombe(t, x.j)) continue;
      r[x.vers].push(fois(x.t, t, x.j, x, x.vers));
    }
    for (const j in r) r[j].sort((p, q) => (p.fait ? 1 : 0) - (q.fait ? 1 : 0) || (p.heure || '99').localeCompare(q.heure || '99') || String(p.t.nom).localeCompare(String(q.t.nom), 'fr'));
    return r;
  }
  // Ce qui n'a pas été fait : une tâche unique reste affichée, une tâche qui revient seulement 3 jours, une tâche quotidienne jamais
  function retards(taches, jours, aujourdhui, existe) {
    const p = prevu(taches, jours, plus(aujourdhui, -45), plus(aujourdhui, -1), existe), r = [], lim = plus(aujourdhui, -3);
    for (const j in p) for (const f of p[j]) {
      if (f.fait || f.t.type === 'rdv' || f.t.rep === 'jour') continue;
      if (f.t.rep && f.t.rep !== 'non' && (j < lim || tombe(f.t, aujourdhui))) continue;
      r.push(f);
    }
    return r;
  }

  const num1 = d => (d === 1 ? '1er' : String(d));
  const court = s => num1(Number(s.slice(8))) + ' ' + MOIS[Number(s.slice(5, 7)) - 1];
  const long = s => JOURS[js(s)] + ' ' + court(s);
  function relatif(s, a = auj()) {
    const e = num(s) - num(a);
    return e === 0 ? 'aujourd’hui' : e === 1 ? 'demain' : e === -1 ? 'hier' : e === 2 ? 'après-demain' : e === -2 ? 'avant-hier' : long(s);
  }
  function rythme(t) {
    const l = joursDe(t).map(x => JOURS[x]), et = l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0];
    return t.rep === 'jour' ? 'tous les jours' : t.rep === 'sem' ? (l.length === 7 ? 'tous les jours' : 'chaque ' + et) : t.rep === '2sem' ? 'un ' + et + ' sur deux' : t.rep === 'mois' ? 'le ' + num1(Number(t.debut.slice(8))) + ' du mois' : '';
  }
  return { MOIS, JOURS, num, txt, iso, auj, plus, js, lundi, semaines, tombe, rang, pour, cleJour, prevu, retards, court, long, relatif, rythme };
})();
if (typeof module !== 'undefined') module.exports = Cal;
