'use strict';
// L'écran : ce qu'on voit et ce qui se passe quand on touche. Les données sont dans base.js, les dates dans calcul.js.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COULEURS = ['#c92a1b', '#2050d8', '#12794a', '#c04a00', '#7438d6', '#c81f72', '#0b7282', '#85552a', '#3d414d', '#5d6800'];
const ICONES = {
  frigo: '<rect x="5.500" y="2.500" width="13" height="19" rx="2.500"/><path d="M5.500 9.500h13M15.300 5.500v1.500M15.300 12.500v3.500"/>', planning: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4M8.500 15l2.300 2.200 4.400-4.200"/>',
  courses: '<path d="M3 8.500h18l-2 10a2.500 2.500 0 0 1-2.400 2H7.400a2.500 2.500 0 0 1-2.400-2zM8 8.500l3-5.500M16 8.500l-3-5.500M9.500 12.500v4M14.500 12.500v4"/>', discussion: '<path d="M20.500 11.500a8 8 0 0 1-8.500 7.800c-1.200 0-2.400-.2-3.500-.7L4 20l1.300-3.900a7.400 7.400 0 0 1-1.800-4.600A8 8 0 0 1 12 3.700a8 8 0 0 1 8.500 7.800z"/>',
  maison: '<path d="M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>', plus: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', horloge: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', avant: '<path d="M15 5l-7 7 7 7"/>', apres: '<path d="M9 5l7 7-7 7"/>', envoyer: '<path d="M12 19V5M5.500 11.500L12 5l6.500 6.500"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', moins: '<path d="M5 12h14"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
const S = { vue: 'frigo', semaine: Cal.lundi(Cal.auj()), filtre: '', tri: 'rayon', magasin: false, entree: '', touche: false, connus: null };
const D = () => Base.d;
const memoire = { lis(k, d) { try { return localStorage.getItem('frigo-' + k) ?? d } catch { return d } }, note(k, v) { try { v === null ? localStorage.removeItem('frigo-' + k) : localStorage.setItem('frigo-' + k, v) } catch {} } };

/* Les gens */
const gens = () => Object.entries(D().membres).filter(([, m]) => m && m.nom).map(([id, m]) => ({ id, ...m })).sort((a, b) => (a.o || 0) - (b.o || 0) || (a.id < b.id ? -1 : 1));
const existe = id => !!D().membres[id]?.nom;
const nom = id => D().membres[id]?.nom || 'Quelqu’un';
const moi = () => (existe(Base.moi) ? Base.moi : null);
const coul = id => COULEURS[(D().membres[id]?.c | 0) % COULEURS.length];
const initiale = id => { const n = nom(id).trim(), a = [...n][0].toUpperCase(); return gens().some(g => g.id !== id && g.nom.trim()[0]?.toUpperCase() === a && (g.c | 0) === (D().membres[id]?.c | 0)) ? a + ([...n][1] || '') : a };
const av = (id, t = '') => `<span class="av ${t}" style="--c:${coul(id)}" role="img" aria-label="${esc(nom(id))}">${esc(initiale(id))}</span>`;
const avs = l => `<span class="avs">${l.map(x => av(x, l.length > 2 ? 'p' : '')).join('')}</span>`;
const et = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0] || '');
const noms = l => et(l.map(nom));
const s = (n, mot, pluriel) => `${n} ${n > 1 ? pluriel || mot + 's' : mot}`;
const de = n => (/^[aeiouyhàâéèêëîïôûœ]/i.test(n) ? 'd’' : 'de ') + n;
const heure = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
const nomFamille = () => D().reglages.famille?.nom || 'Frigo';
const lettres = t => `<div class="lettres${t.length > 12 || t.split(' ').some(m => m.length > 8) ? ' long' : ''}" role="heading" aria-level="1" aria-label="${esc(t)}">${t.split(/\s+/).map((m, i) => `<span aria-hidden="true">${[...m].map((l, j) => `<i class="l${(i * 2 + j) % 4}">${esc(l)}</i>`).join('')}</span>`).join('')}</div>`;

/* Fenêtre et petit message en bas */
let toastN = 0;
function toast(t, action, f) { const e = $('#toast'), hote = $('#feuille').open ? $('#feuille') : document.body; if (e.parentNode !== hote) hote.append(e); e.innerHTML = `<span>${esc(t)}</span>${action ? `<button type="button">${esc(action)}</button>` : '<span></span>'}`; e.hidden = false; if (action) $('button', e).onclick = () => { e.hidden = true; f() }; clearTimeout(toastN); toastN = setTimeout(() => { e.hidden = true }, action ? 6000 : 3000) }
Base.probleme = t => toast(t);
function ouvre(titre, html, init) {
  const d = $('#feuille'); if (d.contains($('#toast'))) document.body.append($('#toast'));
  d.innerHTML = `<div class="corps"><div class="tete"><h2>${titre}</h2><button type="button" class="icone" data-a="ferme" aria-label="Fermer">${ic('x')}</button></div>${html}</div>`;
  if (!d.open) { d.showModal(); document.activeElement?.blur?.() } d.scrollTop = 0; if (init) init(d); return d;
}
function ferme() { const d = $('#feuille'); if (d.contains($('#toast'))) document.body.append($('#toast')); if (d.open) d.close() }
$('#feuille').addEventListener('click', e => { if (e.target === e.currentTarget) ferme() });

/* Boutons « pour qui ? » : toucher une personne l'ajoute, toucher « toute la maison » remet à zéro */
const choixQui = (id, l, tous) => `<div class="qui" id="${id}" role="group" aria-label="Pour qui">${tous ? `<button type="button" data-q="" aria-pressed="${!l.length}">${tous}</button>` : ''}${gens().map(g => `<button type="button" data-q="${esc(g.id)}" aria-pressed="${l.includes(g.id)}">${av(g.id)}${esc(g.nom)}</button>`).join('')}</div>`;
const lireQui = id => $$(`#${id} button[aria-pressed=true]`).map(b => b.dataset.q).filter(Boolean);
document.addEventListener('click', e => {
  const b = e.target.closest('.qui button'); if (!b) return; const g = b.parentNode, tous = $('[data-q=""]', g);
  if (b === tous) for (const x of $$('button', g)) x.setAttribute('aria-pressed', x === tous); else { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); if (tous) tous.setAttribute('aria-pressed', !lireQui(g.id).length) }
  g.dispatchEvent(new CustomEvent('quichange', { bubbles: true }));
});
// Choix unique : <div class="seg|puces" data-un id> ; la valeur est celle du bouton enfoncé
document.addEventListener('click', e => { const b = e.target.closest('[data-un] button'); if (!b) return; for (const x of $$('button', b.closest('[data-un]'))) x.setAttribute('aria-pressed', x === b); b.dispatchEvent(new CustomEvent('choix', { bubbles: true })) });
const un = (id, l, v, classe = 'seg') => `<div class="${classe}" data-un id="${id}" role="group">${l.map(([k, t]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${k === v}">${esc(t)}</button>`).join('')}</div>`;
const lireUn = id => $(`#${id} button[aria-pressed=true]`)?.dataset.v || '';

/* ---------- Tâches ---------- */
const fois = (id, j) => { const t = D().taches[id]; if (!t) return null; const cle = Cal.cleJour(t, id, j), x = D().jours[cle] || null; return { id, t, j, cle, x, date: x?.vers || j, qui: Cal.pour(t, j, x, existe), fait: x?.fait || 0, par: x?.fait ? x.par : null, heure: x?.heure || t.heure || '' } };
const majFois = (f, v) => Base.change('jours', f.cle, { t: f.id, j: f.j, ...v });
const revient = t => t.rep && t.rep !== 'non';
function ligneTache(f, { retard, court } = {}) {
  const ref = `data-id="${esc(f.id)}" data-j="${f.j}"`, rdv = f.t.type === 'rdv', qui = f.fait && f.par && existe(f.par) ? [f.par] : f.qui;
  const sous = [retard ? 'pas fait ' + Cal.relatif(f.date) : '', f.heure, rdv || court ? '' : Cal.rythme(f.t)].filter(Boolean).join(' · ');
  return `<li class="${f.fait ? 'fait' : ''}${retard ? ' retard' : ''}">${rdv ? `<span class="heure">${ic('horloge')}</span>` : `<button type="button" class="coche" data-a="coche" ${ref} aria-pressed="${!!f.fait}" aria-label="${esc(f.t.nom)} : fait">${ic('ok')}</button>`}<button type="button" class="txt" data-a="voirFois" ${ref}><b>${esc(f.t.nom)}</b>${sous ? `<small>${esc(sous)}</small>` : ''}</button><span class="a-qui">${qui.length ? avs(qui) : rdv ? '' : `<button type="button" class="prendre" data-a="jePrends" ${ref}>Je prends</button>`}</span></li>`;
}

/* ---------- Courses ---------- */
const courses = () => Object.entries(D().courses).filter(([, c]) => c && c.nom).map(([id, c]) => ({ id, ...c, qui: (c.qui || []).filter(existe) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || (a.le || 0) - (b.le || 0));
const aPrendre = () => courses().filter(c => c.etat !== 'pris');
const sortie = () => { const x = D().reglages.sortie; return x && x.etat !== 'fini' && x.le > Date.now() - 3 * 864e5 && existe(x.de) ? x : null };
// A répondu : a touché un bouton, ou a ajouté quelque chose depuis l'annonce
const aRepondu = (id, x) => id === x.de || !!x.rep?.[id] || courses().some(c => c.par === id && c.le > x.le);
const memeQui = (a, b) => a.length === b.length && a.every(x => b.includes(x));
// Les habitudes : ce qui a été pris au moins deux fois, ou noté exprès sur la fiche de quelqu'un
const habitudes = () => Object.entries(D().habitudes).filter(([, h]) => h && h.nom).map(([id, h]) => ({ id, ...h, qui: (h.qui || []).filter(existe) })).filter(h => h.fixe || h.fois >= 2).sort((a, b) => (b.fois || 0) - (a.fois || 0) || a.nom.localeCompare(b.nom, 'fr'));
const surListe = h => courses().some(c => Rayon.slug(c.nom) === Rayon.slug(h.nom) && (!c.qui.length || !h.qui.length || c.qui.some(x => h.qui.includes(x))));
const oublis = id => habitudes().filter(h => (id ? h.qui.includes(id) : !h.qui.length) && !surListe(h));
const puceHabitude = h => `<button type="button" data-a="dHabitude" data-id="${esc(h.id)}">${ic('plus')}${esc(h.nom)}</button>`;
function ajouteCourse(a) { const qui = a.qui || [], deja = courses().find(c => c.etat !== 'pris' && Rayon.slug(c.nom) === Rayon.slug(a.nom) && memeQui(c.qui, qui) && (c.detail || '') === (a.detail || '')); if (deja) return null; const id = Base.id(); Base.pose('courses', id, { nom: a.nom, detail: a.detail || '', qui, rayon: a.rayon || Rayon.trouve(a.nom), par: moi(), le: Date.now(), etat: 'a' }); return id }
function apprend(c, fixe) {
  const avant = Object.entries(D().habitudes).find(([, h]) => h && Rayon.slug(h.nom) === Rayon.slug(c.nom) && memeQui((h.qui || []).filter(existe), c.qui));
  let n = 0; for (const x of [...c.qui].sort().join()) n = (n * 31 + x.charCodeAt(0)) >>> 0;
  const id = avant ? avant[0] : 'h_' + Rayon.slug(c.nom) + '_' + n.toString(36), h = avant?.[1];
  Base.change('habitudes', id, { nom: c.nom.replace(/^\s*\d+\s+(?=\S)/, '').replace(/^./, x => x.toUpperCase()), detail: c.detail || h?.detail || '', qui: c.qui, rayon: c.rayon || Rayon.trouve(c.nom), fois: (h?.fois || 0) + (fixe ? 0 : 1), dernier: Cal.auj(), ...(fixe ? { fixe: true } : {}) }); return id;
}
function ligneCourse(c) {
  const pour = c.qui.length ? `${avs(c.qui)}${S.magasin || c.qui.length === 1 ? `<span>${esc(noms(c.qui))}</span>` : ''}` : '<small>Toute la maison</small>';
  return `<li class="${c.etat === 'pris' ? 'fait' : ''}"><button type="button" class="coche" data-a="prend" data-id="${esc(c.id)}" aria-pressed="${c.etat === 'pris'}" aria-label="${esc(c.nom)} : pris">${ic('ok')}</button><button type="button" class="txt" data-a="voirCourse" data-id="${esc(c.id)}"><b>${esc(c.nom)}</b>${c.detail ? `<small>${esc(c.detail)}</small>` : ''}${c.manque ? `<small>Pas trouvé ${esc(Cal.relatif(c.manque))}</small>` : ''}</button><span class="pq">${pour}</span></li>`;
}
function listeCourses() {
  const l = aPrendre(), pris = courses().filter(c => c.etat === 'pris'); let h = '';
  const bloc = (t, x, note = '') => (x.length ? `<div class="papier rayon"><h3>${t}</h3>${note ? `<p><small>${note}</small></p>` : ''}<ul class="lignes">${x.map(ligneCourse).join('')}</ul></div>` : '');
  if (l.length) h += `<div class="seg" role="group" aria-label="Ranger la liste">${[['rayon', 'Par rayon'], ['qui', 'Par personne']].map(([k, t]) => `<button type="button" data-a="tri" data-v="${k}" aria-pressed="${S.tri === k}">${t}</button>`).join('')}</div>`;
  h += S.tri === 'rayon' ? Rayon.NOMS.map(r => bloc(esc(r), l.filter(c => (Rayon.NOMS.includes(c.rayon) ? c.rayon : 'Autre') === r))).join('') : gens().map(g => bloc(av(g.id, 'p') + esc(g.nom), l.filter(c => c.qui.includes(g.id)), [['Allergies', g.allergies], ['N’aime pas', g.aimepas], ['Tailles', g.tailles]].filter(y => y[1]).map(y => `${y[0]} : ${esc(y[1])}`).join('<br>'))).join('') + bloc('Toute la maison', l.filter(c => !c.qui.length));
  if (!l.length) h += `<div class="papier"><h2>${pris.length ? 'Tout est dans le chariot' : 'Rien à acheter'}</h2><p class="rien">${pris.length ? 'Touche « J’ai fini » en haut.' : 'Écris ce qu’il manque juste au-dessus, et dis pour qui c’est.'}</p></div>`;
  const ou = S.magasin ? [] : [...gens().map(g => [g.id, oublis(g.id)]), ['', oublis('')]].filter(x => x[1].length);
  if (ou.length) h += `<div class="papier"><h3>D’habitude, vous prenez aussi</h3><p class="rien">Touche pour ajouter à la liste.</p>${ou.map(([id, x]) => `<div class="oubli"><span class="rang">${id ? av(id, 'p') + `<b>${esc(nom(id))}</b>` : '<b>Toute la maison</b>'}</span><div class="puces">${x.slice(0, 8).map(puceHabitude).join('')}</div></div>`).join('')}</div>`;
  h += bloc('Dans le chariot', pris);
  if (pris.length && !S.magasin) h += '<button type="button" class="btn plein" data-a="finir">Retirer ce qui est acheté</button>';
  return h;
}
const waSortie = x => 'https://wa.me/?text=' + encodeURIComponent(`Je vais aux courses${x.quand ? ' ' + x.quand : ''}. Mets ce que tu veux dans le Frigo, avec la marque si tu y tiens :\n${location.origin + location.pathname}#courses`);
function carteSortie(ici) {
  const x = sortie(), m = moi();
  if (S.magasin) {
    const l = courses(), n = l.filter(c => c.etat === 'pris').length, attention = gens().filter(g => g.allergies);
    return `<div class="papier appel"><div class="rang entre"><h2>Au magasin</h2><b>${n} sur ${l.length}</b></div><div class="jauge"><i style="width:${l.length ? n / l.length * 100 : 0}%"></i></div>${attention.length ? `<p class="avertir">${attention.map(g => `${esc(g.nom)}, allergie : ${esc(g.allergies)}`).join('<br>')}</p>` : ''}<div class="rang"><button type="button" class="btn fort" data-a="finir">J’ai fini</button><button type="button" class="btn" data-a="sortMagasin">Retour</button></div></div>`;
  }
  if (!x) return ici ? '' : `<div class="rang"><button type="button" class="btn fort" data-a="annonce">Je vais aux courses</button><button type="button" class="btn" data-a="magasin">Je suis au magasin</button></div>`;
  const autres = gens().filter(g => g.id !== x.de), muets = autres.filter(g => !aRepondu(g.id, x)), cest = x.de === m;
  const etats = `<div class="etats">${autres.map(g => { const r = aRepondu(g.id, x); return `<span>${av(g.id, 'p')}${esc(g.nom)} <span class="${r ? 'oui' : 'non'}">${r ? 'a répondu' : 'pas encore'}</span></span>` }).join('')}</div>`;
  const aide = cest ? muets.map(g => [g, oublis(g.id)]).filter(y => y[1].length).map(([g, l]) => `<div class="oubli"><p><b>${esc(g.nom)} n’a pas répondu.</b> D’habitude, pour ${esc(g.nom)} :</p><div class="puces">${l.slice(0, 6).map(puceHabitude).join('')}</div></div>`).join('') : '';
  return `<div class="papier appel"><div class="rang">${av(x.de)}<h2 style="flex:1">${cest ? 'Tu vas' : esc(nom(x.de)) + ' va'} aux courses ${esc(x.etat === 'magasin' ? 'en ce moment' : x.quand || '')}</h2></div>${autres.length ? etats : ''}${!cest && m && !aRepondu(m, x) ? '<div class="rang"><button type="button" class="btn fort" data-a="jAjoute">J’ajoute ce que je veux</button><button type="button" class="btn" data-a="rienPourMoi">Rien pour moi</button></div>' : ''}${aide}${cest ? `<div class="rang"><button type="button" class="btn fort" data-a="magasin">Je suis au magasin</button>${muets.length ? `<a class="btn" href="${esc(waSortie(x))}" target="_blank" rel="noopener">Prévenir sur WhatsApp</a>` : ''}<button type="button" class="btn" data-a="annuleSortie">Annuler</button></div>` : ''}</div>`;
}

/* ---------- Discussion ---------- */
const messages = () => Object.entries(D().messages).filter(([, m]) => m && m.le).map(([id, m]) => ({ id, ...m }));
// La discussion mélange les messages et ce qui a été fait, sans rien écrire de plus dans la base
function fil() { const m = messages(), debut = m.length >= 200 ? Math.min(...m.map(x => x.le)) : 0; for (const k in D().jours) { const x = D().jours[k]; if (x?.fait > debut && D().taches[x.t] && existe(x.par)) m.push({ id: k, k: 'fait', le: x.fait, de: x.par, t: D().taches[x.t].nom }) } return m.sort((a, b) => a.le - b.le) }
const nonLus = () => { const vu = Number(memoire.lis('vu', 0)) || S.vu || 0; return messages().filter(m => m.k !== 'i' && m.de !== moi() && m.le > vu).length };
const phraseSortie = m => `${m.de === moi() ? 'Tu vas' : nom(m.de) + ' va'} aux courses`;
function vueFil() {
  const l = fil(), a = Cal.auj(); let jour = '', av1 = null, h = '';
  if (!l.length) return '<p class="jourfil">Personne n’a encore écrit. Lance la discussion !</p>';
  for (const m of l) {
    const j = Cal.iso(new Date(m.le)); if (j !== jour) { jour = j; av1 = null; h += `<p class="jourfil">${Rayon.maj(Cal.relatif(j, a))}</p>` }
    if (m.k === 'fait') { h += `<p class="info">${esc(nom(m.de))} a fait : ${esc(m.t)} · ${heure(m.le)}</p>`; av1 = null; continue }
    if (m.k === 'i') { h += `<p class="info">${esc(m.t)} · ${heure(m.le)}</p>`; av1 = null; continue }
    if (m.k === 'sortie') { const x = sortie(); h += x && x.le === m.s ? carteSortie(true) : `<p class="info">${esc(phraseSortie(m))} · ${heure(m.le)}</p>`; av1 = null; continue }
    const mien = m.de === moi(), suite = av1 === m.de, r = Object.values(m.r || {}).filter(Boolean), veut = m.le > Date.now() - 2 * 864e5 ? Rayon.manque(m.t).filter(n => !courses().some(c => Rayon.slug(c.nom) === Rayon.slug(n))) : []; av1 = m.de;
    h += `<div class="bulle${mien ? ' moi' : ''}" style="--c:${coul(m.de)}">${mien ? '' : suite ? '<span></span>' : av(m.de)}<div><button type="button" data-a="voirMessage" data-id="${esc(m.id)}">${mien || suite ? '' : `<span class="de">${esc(nom(m.de))}</span>`}${esc(m.t)}<time>${heure(m.le)}</time></button>${r.length ? `<span class="reacs">${[...new Set(r)].map(esc).join('')}${r.length > 1 ? r.length : ''}</span>` : ''}${veut.length ? `<div class="sugg"><button type="button" data-a="messageCourses" data-id="${esc(m.id)}">${ic('plus')}Mettre aux courses : ${esc(et(veut))}</button></div>` : ''}</div></div>`;
  }
  return h;
}

/* ---------- Les vues ---------- */
function vueFrigo() {
  const a = Cal.auj(), ret = Cal.retards(D().taches, D().jours, a, existe), l = Cal.prevu(D().taches, D().jours, a, a, existe)[a], m = moi();
  const mien = f => (f.qui.includes(m) ? 0 : f.qui.length ? 2 : 1); l.sort((p, q) => (p.fait ? 1 : 0) - (q.fait ? 1 : 0) || (p.heure || '99').localeCompare(q.heure || '99') || mien(p) - mien(q));
  const c = aPrendre(), reste = l.filter(f => !f.fait && f.t.type !== 'rdv').length + ret.length;
  const parQui = [...gens().map(g => [g.id, c.filter(x => x.qui.includes(g.id))]), ['', c.filter(x => !x.qui.length)]].filter(x => x[1].length);
  const derniers = messages().filter(x => x.k === 'm').sort((p, q) => p.le - q.le).slice(-3), vide = !Object.keys(D().taches).length;
  return `<div class="col"><div class="papier penche o1" style="--aimant:${COULEURS[0]}"><h2>${l.length + ret.length ? (reste ? `Aujourd’hui, ${s(reste, 'chose')} à faire` : 'Tout est fait pour aujourd’hui') : 'Rien de prévu aujourd’hui'}</h2><ul class="lignes">${ret.map(f => ligneTache(f, { retard: true })).join('')}${l.map(f => ligneTache(f)).join('')}</ul>${vide ? '<p class="rien">Ajoute la vaisselle, les poubelles, le linge… L’app peut faire tourner les tours toute seule.</p>' : ''}<button type="button" class="lien" data-a="nouvelleTache" data-j="${a}">${ic('plus')}Ajouter une tâche</button></div>
  <div class="papier penche2 o3" style="--aimant:${COULEURS[2]}"><h2>Discussion</h2>${derniers.map(x => `<div class="mot">${av(x.de)}<div><b>${esc(nom(x.de))}</b> <small>${Cal.iso(new Date(x.le)) === a ? heure(x.le) : Cal.relatif(Cal.iso(new Date(x.le)), a)}</small><p>${esc(x.t)}</p></div></div>`).join('') || '<p class="rien">Personne n’a encore écrit.</p>'}<a class="lien" href="#discussion">Écrire à la famille</a></div></div>
  <div class="col"><div class="papier penche2 o2 appel" style="--aimant:${COULEURS[1]}"><h2>${c.length ? 'Quoi prendre, et pour qui' : 'Rien à acheter'}</h2>${parQui.length ? `<ul class="parpers">${parQui.map(([id, x]) => `<li>${id ? av(id) : `<span class="av personne" aria-hidden="true">${ic('maison')}</span>`}<div><b>${id ? esc(nom(id)) : 'Toute la maison'}</b>${x.map(y => esc(y.nom)).join(', ')}</div></li>`).join('')}</ul>` : '<p class="rien">Dès que quelqu’un a une envie, il l’ajoute ici avec son prénom.</p>'}${carteSortie(false).replace('class="papier appel"', 'class="appel"')}<a class="lien" href="#courses">${c.length ? 'Voir la liste' : 'Ajouter un article'}</a></div></div>`;
}
function vuePlanning() {
  const a = Cal.auj(), L = S.semaine, fin = Cal.plus(L, 6), p = Cal.prevu(D().taches, D().jours, L, fin, existe), min = Cal.plus(Cal.lundi(a), -35), f = existe(S.filtre) ? S.filtre : '';
  const meme = L.slice(5, 7) === fin.slice(5, 7), titre = L === Cal.lundi(a) ? 'Cette semaine' : L === Cal.plus(Cal.lundi(a), 7) ? 'Semaine prochaine' : `${meme ? Number(L.slice(8)) : Cal.court(L)} au ${Cal.court(fin)}`;
  const compte = {}; for (const j in p) for (const x of p[j]) if (x.t.type !== 'rdv') for (const q of x.fait && existe(x.par) ? [x.par] : x.qui) { compte[q] = compte[q] || { n: 0, f: 0 }; compte[q].n++; if (x.fait) compte[q].f++ }
  const max = Math.max(1, ...Object.values(compte).map(x => x.n));
  return `<div class="semaine"><button type="button" class="icone" data-a="semaine" data-v="-7" aria-label="Semaine d’avant"${L <= min ? ' disabled' : ''}>${ic('avant')}</button><h2>${titre}</h2><button type="button" class="icone" data-a="semaine" data-v="7" aria-label="Semaine d’après">${ic('apres')}</button></div>
  <div class="filtre" role="group" aria-label="Voir les tâches de"><button type="button" data-a="filtre" data-v="" aria-pressed="${!f}">Tout le monde</button>${gens().map(g => `<button type="button" data-a="filtre" data-v="${esc(g.id)}" aria-pressed="${f === g.id}">${av(g.id)}${esc(g.nom)}</button>`).join('')}</div>
  ${L < a && a <= fin && !S.passes ? `<button type="button" class="lien voirpasse" data-a="passes">Voir les jours passés</button>` : ''}<div class="jours${L < a && a <= fin && !S.passes ? ' abrege' : ''}">${Object.keys(p).map(j => { const l = p[j].filter(x => !f || x.qui.includes(f) || (x.fait && x.par === f)); return `<div class="papier jour${j === a ? ' auj' : j < a ? ' passe' : ''}"><header>${Cal.JOURS[Cal.js(j)].slice(0, 3)}.<b>${Number(j.slice(8))}</b></header><div><ul class="lignes">${l.map(x => ligneTache(x, { court: true })).join('')}</ul><button type="button" class="plus" data-a="nouvelleTache" data-j="${j}" aria-label="Ajouter ${esc(Cal.long(j))}">${ic('plus')}${l.length ? 'Ajouter' : 'Rien de prévu, ajouter'}</button></div></div>` }).join('')}</div>
  ${Object.keys(compte).length ? `<div class="papier" style="margin-top:16px"><h2>Qui fait quoi cette semaine</h2><ul class="parts">${gens().map(g => { const c = compte[g.id] || { n: 0, f: 0 }; return `<li style="--c:${coul(g.id)}">${av(g.id)}<span>${esc(g.nom)}</span><span class="b"><span style="width:${c.n / max * 100}%"><i style="width:${c.n ? c.f / c.n * 100 : 0}%"></i></span></span><span>${c.f} sur ${c.n}</span></li>` }).join('')}</ul></div>` : ''}`;
}
function haut() {
  const t = { planning: 'Planning', courses: 'Courses', discussion: 'Discussion' }[S.vue], menu = `<button type="button" class="icone" data-a="menu" aria-label="Famille et réglages">${ic('menu')}</button>`;
  if (t) return `<div class="rang entre"><h1>${t}</h1>${menu}</div>`;
  return `<div class="rang entre" style="align-items:flex-start">${lettres(nomFamille())}${menu}</div><p class="date">${Rayon.maj(Cal.long(Cal.auj()))}</p><div class="gens">${gens().map(g => `<button type="button" data-a="membre" data-id="${esc(g.id)}">${av(g.id)}<span>${g.id === moi() ? 'Moi' : esc(g.nom)}</span></button>`).join('')}<button type="button" data-a="nouveauMembre"><span class="av plus">${ic('plus')}</span><span>Ajouter</span></button></div>`;
}
function bandeau() {
  if (Base.mode === 'exemple') return `<div class="papier essai"><b>Famille inventée, pour essayer. Rien n’est gardé.</b>${self.APERCU ? '' : '<button type="button" class="btn fort" data-a="creerVrai">Créer la mienne</button>'}</div>`;
  if (Base.mode === 'local') return `<div class="papier"><b>Ton frigo n’est pas encore partagé.</b><p>${Base.raison === 'permission-denied' ? 'La base en ligne n’accepte pas encore les familles.' : 'La base en ligne ne répond pas.'} Tout est gardé sur ce téléphone et partira en ligne dès que ça marche.</p><div class="rang"><button type="button" class="btn" data-a="reessaie">Réessayer</button></div></div>`;
  return S.vue === 'frigo' && gens().length === 1 && Base.mode === 'partage' ? `<div class="papier"><b>Il n’y a que toi sur le frigo.</b><div class="rang"><button type="button" class="btn fort" data-a="inviter">Inviter ma famille</button></div></div>` : '';
}
const mets = (sel, h) => { const e = $(sel); if (e._h !== h) { e._h = h; e.innerHTML = h } };

/* ---------- Entrée : créer, rejoindre, dire qui on est ---------- */
const MENAGE = [['Vider le lave-vaisselle', 'jour', [], 1], ['Mettre la table', 'jour', [], 1], ['Préparer le repas', 'jour', [], 1], ['Sortir les poubelles', 'sem', [1], 1], ['Lancer une lessive', 'sem', [2, 5], 0], ['Passer l’aspirateur', 'sem', [5], 1], ['Nettoyer la salle de bain', 'sem', [5], 1], ['Ranger sa chambre', 'sem', [6], 0], ['Sortir le chien', 'jour', [], 1], ['Changer la litière', 'sem', [0, 3], 1], ['Arroser les plantes', 'sem', [6], 1]];
const ENTREES = {
  bienvenue: () => `${lettres('FRIGO')}<p class="gros">Qui fait quoi à la maison, et quoi prendre pour qui aux courses.</p><div class="papier"><button type="button" class="btn fort plein" data-a="entree" data-v="creer">Créer ma famille</button><button type="button" class="btn plein" data-a="entree" data-v="code">On m’a invité</button><button type="button" class="btn plein" data-a="exemple">Essayer avec un exemple</button></div>`,
  creer: () => `<form class="papier" id="f-creer" autocomplete="off"><h2>Créer ma famille</h2><div class="champ"><label for="c-nom">Le nom sur la porte</label><input type="text" id="c-nom" maxlength="24" placeholder="Ex. Chez nous, Les Martin"></div><div class="champ"><label for="c-moi">Ton prénom</label><input type="text" id="c-moi" maxlength="20"></div><div class="champ"><label for="c-autres">Les autres à la maison</label><input type="text" id="c-autres" maxlength="200" placeholder="Léa, Tom, Papa"><small>Sépare avec des virgules. Même ceux qui n’ont pas de téléphone.</small></div><div class="champ"><p class="libelle">Ce qui revient chez vous</p><div class="puces" id="c-menage">${MENAGE.map((m, i) => `<button type="button" data-a="bascule" data-v="${i}" aria-pressed="false">${esc(m[0])}</button>`).join('')}</div><small>Les jours et les tours se changent ensuite dans le planning.</small></div><p class="err" role="alert"></p><button class="btn fort plein" type="submit">Coller sur le frigo</button><button type="button" class="btn plein" data-a="entree" data-v="bienvenue">Retour</button></form>`,
  code: () => `<form class="papier" id="f-code" autocomplete="off"><h2>Rejoindre ma famille</h2><div class="champ"><label for="r-code">Colle le lien, le code ou le message reçu</label><input type="text" id="r-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></div><p class="err" role="alert"></p><button class="btn fort plein" type="submit">Rejoindre</button><button type="button" class="btn plein" data-a="entree" data-v="bienvenue">Retour</button></form>`,
  attente: () => `${lettres('FRIGO')}<p class="gros" role="status">${Base.tard ? 'La connexion traîne. Vérifie ton réseau, ça s’ouvrira tout seul.' : 'Le frigo s’ouvre…'}</p>${Base.tard ? '<div class="papier"><button type="button" class="btn plein" data-a="reessaie">Réessayer</button></div>' : ''}`,
  ferme: () => `<div class="papier"><h2>Impossible d’ouvrir ce frigo</h2><p>${Base.raison === 'permission-denied' ? 'La base en ligne n’accepte pas encore les familles.' : 'La base en ligne ne répond pas.'}</p><button type="button" class="btn fort plein" data-a="reessaie">Réessayer</button><button type="button" class="btn plein" data-a="oublie">Changer de famille</button></div>`,
  qui: () => `<div class="papier"><h2>Tu es qui ?</h2><ul class="gensl qui" style="margin:0">${gens().map(g => `<li><button type="button" data-a="cestMoi" data-id="${esc(g.id)}">${av(g.id)}${esc(g.nom)}</button></li>`).join('')}</ul><form id="f-qui" autocomplete="off"><div class="champ"><label for="q-nom">${gens().length ? 'Pas dans la liste ?' : 'Personne sur ce frigo pour l’instant. Vérifie le code, ou mets ton prénom.'}</label><div class="barre"><input type="text" id="q-nom" maxlength="20" placeholder="Ton prénom"><button class="btn fort" type="submit">C’est moi</button></div></div></form>${gens().length ? '' : '<button type="button" class="btn plein" data-a="oublie">Changer de code</button>'}</div>`
};
function ecranEntree() {
  const m = Base.mode; if (m === 'attente') return 'attente'; if (m === 'vide') return ['creer', 'code'].includes(S.entree) ? S.entree : 'bienvenue';
  if (m === 'local' && !gens().length) return 'ferme'; return moi() ? '' : 'qui';
}
let cleEntree = '';
function rendre() {
  const e = ecranEntree(); $('#entree').hidden = !e; $('#appli').hidden = !!e;
  if (e) { const c = e + Base.tard + Base.raison + (e === 'qui' ? JSON.stringify(gens().map(g => [g.id, g.nom, g.c])) : ''); if (c !== cleEntree) { const q = $('#q-nom')?.value; cleEntree = c; $('#entree').innerHTML = ENTREES[e](); if (q && $('#q-nom')) $('#q-nom').value = q } document.body.classList.remove('magasin'); return }
  cleEntree = ''; document.body.dataset.vue = S.vue; document.body.classList.toggle('magasin', S.magasin);
  for (const v of ['frigo', 'planning', 'courses', 'discussion']) $('#v-' + v).hidden = S.vue !== v;
  mets('#haut', haut()); mets('#bandeau', bandeau());
  const n = aPrendre().length, nl = S.vue === 'discussion' ? 0 : nonLus();
  mets('#onglets', [['frigo', 'Frigo'], ['planning', 'Planning'], ['courses', 'Courses'], ['discussion', 'Discussion']].map(([k, t]) => { const b = k === 'courses' ? n : k === 'discussion' ? nl : 0; return `<a href="#${k}"${S.vue === k ? ' aria-current="page"' : ''}>${ic(k)}${t}${b ? `<b aria-label="${b}">${b > 99 ? '99+' : b}</b>` : ''}</a>` }).join(''));
  if (S.vue === 'frigo') mets('#v-frigo', vueFrigo());
  if (S.vue === 'planning') { const x = $('.filtre')?.scrollLeft; mets('#v-planning', vuePlanning()); if (x) $('.filtre').scrollLeft = x }
  if (S.vue === 'courses') { mets('#sortie', carteSortie(false)); mets('#liste', listeCourses()); const k = JSON.stringify(gens().map(g => [g.id, g.nom, g.c])); if (S.kQui !== k) { const l = $('#ajout-qui') ? lireQui('ajout-qui').filter(existe) : S.pourMoi ? [moi()] : []; S.kQui = k; $('#pourqui').innerHTML = choixQui('ajout-qui', l, 'Toute la maison') } }
  if (S.vue === 'discussion') { const bas = innerHeight + scrollY > document.documentElement.scrollHeight - 140, avant = $('#fil')._h; mets('#fil', vueFil()); if (S.arrive || (bas && avant !== $('#fil')._h)) { S.arrive = false; scrollTo(0, document.documentElement.scrollHeight) } if (!document.hidden) { S.vu = Date.now(); memoire.note('vu', S.vu) } }
  surveille();
}
// Au magasin, prévenir quand quelqu'un ajoute un article au dernier moment
function surveille() { const l = courses(); if (S.magasin && S.connus) { const n = l.filter(c => !S.connus.has(c.id) && c.par !== moi()); if (n.length) { toast(`${nom(n[0].par)} vient d’ajouter : ${et(n.map(c => c.nom))}`); navigator.vibrate?.(150) } } S.connus = new Set(l.map(c => c.id)) }
let prevu = 0; const bientot = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; rendre() }) };
Base.quand(() => (document.hidden ? rendre() : bientot()));
function va(v) { S.vue = ['frigo', 'planning', 'courses', 'discussion'].includes(v) ? v : 'frigo'; S.arrive = S.vue === 'discussion'; rendre(); if (S.vue !== 'discussion') scrollTo(0, 0) }

/* Écran allumé au magasin */
let veille = null; async function allume(oui) { try { if (oui) veille = await navigator.wakeLock?.request('screen'); else { await veille?.release(); veille = null } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.magasin) allume(true); bientot() } });
function magasin(oui) { S.magasin = oui; memoire.note('magasin', oui ? Date.now() : null); allume(oui); if (oui && S.vue !== 'courses') location.hash = 'courses'; rendre(); scrollTo(0, 0) }

/* ---------- Fenêtres ---------- */
function feuilleTache(id, j) {
  const t = id ? D().taches[id] : null, v = t || { nom: '', type: 'tache', debut: j || Cal.auj(), heure: '', rep: 'non', jours: [], qui: [], tour: '' };
  ouvre(t ? 'Modifier' : 'Nouvelle tâche', `<form id="f-tache" autocomplete="off"><div class="champ">${un('t-type', [['tache', 'À faire'], ['rdv', 'Rendez-vous']], v.type)}</div><div class="champ"><label for="t-nom">Quoi ?</label><input type="text" id="t-nom" maxlength="60" value="${esc(v.nom)}" placeholder="Ex. Sortir les poubelles">${t ? '' : `<div class="puces" id="t-idees">${MENAGE.slice(0, 7).map((m, i) => `<button type="button" data-a="ideeTache" data-v="${i}">${esc(m[0])}</button>`).join('')}</div>`}</div>
  <div class="deux"><div class="champ"><label for="t-debut">${revient(v) ? 'À partir du' : 'Quel jour ?'}</label><input type="date" id="t-debut" value="${esc(v.debut)}"></div><div class="champ"><label for="t-heure">Heure <small>si besoin</small></label><input type="time" id="t-heure" value="${esc(v.heure || '')}"></div></div>
  <div class="champ"><p class="libelle">Ça revient ?</p>${un('t-rep', [['non', 'Une seule fois'], ['jour', 'Tous les jours'], ['sem', 'Chaque semaine'], ['2sem', 'Une semaine sur deux'], ['mois', 'Chaque mois']], v.rep || 'non', 'puces')}</div>
  <div class="champ" id="t-bjours"><p class="libelle">Quels jours ?</p><div class="sept" id="t-jours">${Cal.JOURS.map((x, i) => `<button type="button" data-a="bascule" data-v="${i}" aria-label="${x}" aria-pressed="${(v.jours?.length ? v.jours : [Cal.js(v.debut)]).includes(i)}">${x.slice(0, 2)}</button>`).join('')}</div></div>
  <div class="champ"><p class="libelle">Qui ?</p>${choixQui('t-qui', (v.qui || []).filter(existe), 'À prendre')}<small>« À prendre » : le premier qui peut s’en occupe.</small></div>
  <div class="champ" id="t-btour"><p class="libelle">Comment vous partagez ?</p>${un('t-tour', [['', 'Ensemble'], ['fois', 'Un tour chacun'], ['semaine', 'Une semaine chacun']], v.tour || '')}</div>
  <p class="err" role="alert"></p><div class="fin"><button class="btn fort" type="submit">${t ? 'Enregistrer' : 'Ajouter au planning'}</button>${t ? '<button type="button" class="btn grave" data-a="oteTache" data-id="' + esc(id) + '">Supprimer du planning</button>' : ''}</div></form>`, d => {
    const maj = () => { const r = lireUn('t-rep'); $('#t-bjours').hidden = r !== 'sem' && r !== '2sem'; $('#t-btour').hidden = r === 'non' || lireQui('t-qui').length < 2; $('label[for=t-debut]').textContent = r === 'non' ? 'Quel jour ?' : 'À partir du' };
    const f = $('#f-tache'); f.addEventListener('choix', maj); f.addEventListener('quichange', maj); maj();
    $('#t-debut').onchange = e => { const l = $$('#t-jours [aria-pressed=true]'); if (!t && l.length === 1 && e.target.value) for (const b of $$('#t-jours button')) b.setAttribute('aria-pressed', Number(b.dataset.v) === Cal.js(e.target.value)) };
    f.onsubmit = e => {
      e.preventDefault(); const n = $('#t-nom').value.trim(), debut = $('#t-debut').value, rep = lireUn('t-rep'), jours = $$('#t-jours [aria-pressed=true]').map(b => Number(b.dataset.v)), qui = lireQui('t-qui'), err = x => { $('.err', d).textContent = x };
      if (!n) { $('#t-nom').focus(); return err('Écris ce qu’il faut faire.') } if (!debut) return err('Choisis un jour.'); if (/sem/.test(rep) && !jours.length) return err('Choisis au moins un jour de la semaine.');
      const x = { nom: n, type: lireUn('t-type'), debut, heure: $('#t-heure').value, rep, jours: /sem/.test(rep) ? jours : [], qui, tour: rep !== 'non' && qui.length > 1 ? lireUn('t-tour') : '', par: t?.par || moi() };
      if (t) { Base.change('taches', id, x); if (rep === 'non' && D().jours[id + '_u']?.vers) Base.change('jours', id + '_u', { vers: debut, j: debut }) } else Base.pose('taches', Base.id(), x);
      ferme(); toast(t ? 'C’est changé pour tout le monde' : Cal.tombe(x, debut) || rep === 'non' ? `Ajouté ${Cal.relatif(debut)}` : 'Ajouté au planning');
    };
  });
}
function feuilleFois(id, j) {
  const f = fois(id, j); if (!f) return ferme(); const rep = revient(f.t), rdv = f.t.type === 'rdv', L = Cal.lundi(f.date), ref = `data-id="${esc(id)}" data-j="${j}"`;
  ouvre(esc(f.t.nom), `<p><small>${esc([Rayon.maj(Cal.relatif(f.date)), f.heure, rep ? Cal.rythme(f.t) : ''].filter(Boolean).join(' · '))}</small></p>${f.fait ? `<p>Fait par ${esc(nom(f.par))} ${esc(Cal.relatif(Cal.iso(new Date(f.fait))))} à ${heure(f.fait)}.</p>` : ''}
  <div class="champ"><p class="libelle">${rdv ? 'Qui est concerné ?' : 'Qui s’en occupe ?'}</p>${choixQui('x-qui', f.qui, rdv ? 'Tout le monde' : 'À prendre')}</div>
  <div class="champ"><p class="libelle">Quel jour ?</p><div class="sept">${Cal.JOURS.map((x, i) => { const q = Cal.plus(L, i); return `<button type="button" data-a="deplace" ${ref} data-v="${q}" aria-pressed="${q === f.date}" aria-label="${esc(Cal.long(q))}"><small>${x.slice(0, 2)}</small>${Number(q.slice(8))}</button>` }).join('')}</div>${f.date >= Cal.auj() ? `<button type="button" class="lien" data-a="deplace" ${ref} data-v="${Cal.plus(f.date, 7)}">La semaine d’après</button>` : `<button type="button" class="lien" data-a="deplace" ${ref} data-v="${Cal.auj()}">Le faire aujourd’hui</button>`}</div>
  ${rep ? '<p><small>La personne et le jour changent juste pour cette fois.</small></p>' : ''}
  <div class="fin">${rdv ? '' : `<button type="button" class="btn fort" data-a="coche" data-ferme="1" ${ref}>${f.fait ? 'Finalement, pas fait' : 'C’est fait'}</button>`}<div class="deux">${rep ? `<button type="button" class="btn" data-a="saute" ${ref}>Pas cette fois</button>` : `<button type="button" class="btn grave" data-a="oteTache" data-id="${esc(id)}">Supprimer</button>`}<button type="button" class="btn" data-a="modifTache" data-id="${esc(id)}">${rep ? 'Tout modifier' : 'Modifier'}</button></div></div>`, () => {
    $('#x-qui').addEventListener('quichange', () => { const q = lireQui('x-qui'), y = fois(id, j); if (rep) majFois(y, { qui: q }); else { Base.change('taches', id, { qui: q }); if (y.x?.qui) majFois(y, { qui: q }) } });
  });
}
function feuilleCourse(id) {
  const c = courses().find(x => x.id === id); if (!c) return ferme(); const autres = c.qui.filter(x => x !== moi()), q = `Pour « ${c.nom} », tu veux quoi exactement ?`;
  ouvre(esc(c.nom), `<form id="f-course" autocomplete="off"><div class="champ"><label for="a-nom">Produit</label><input type="text" id="a-nom" maxlength="80" value="${esc(c.nom)}"></div><div class="champ"><label for="a-detail">Lequel exactement ?</label><input type="text" id="a-detail" maxlength="120" value="${esc(c.detail)}" placeholder="Marque, taille, quantité"></div><div class="champ"><p class="libelle">Pour qui ?</p>${choixQui('a-qui', c.qui, 'Toute la maison')}</div><div class="champ"><label for="a-rayon">Rayon</label><select id="a-rayon">${Rayon.NOMS.map(r => `<option${r === c.rayon ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></div>${c.par && existe(c.par) ? `<p style="margin-top:12px"><small>Ajouté par ${esc(nom(c.par))} ${esc(Cal.relatif(Cal.iso(new Date(c.le))))}</small></p>` : ''}
  <div class="fin"><button class="btn fort" type="submit">Enregistrer</button>${S.magasin ? `<button type="button" class="btn" data-a="pasTrouve" data-id="${esc(id)}">Pas trouvé</button>` : `<button type="button" class="btn" data-a="toujours" data-id="${esc(id)}">${c.qui.length ? `Noter dans les habitudes ${esc(et(c.qui.map(x => de(nom(x)))))}` : 'Noter dans les habitudes de la maison'}</button>`}${autres.length ? `<a class="btn" href="https://wa.me/?text=${encodeURIComponent(q)}" target="_blank" rel="noopener">Demander à ${esc(noms(autres))} sur WhatsApp</a>` : ''}<button type="button" class="btn grave" data-a="oteCourse" data-id="${esc(id)}">Retirer de la liste</button></div></form>`, () => {
    $('#f-course').onsubmit = e => { e.preventDefault(); const n = $('#a-nom').value.trim(); if (!n) return $('#a-nom').focus(); Base.change('courses', id, lireCourse(n)); ferme() };
  });
}
const lireCourse = n => ({ nom: n, detail: $('#a-detail').value.trim(), qui: lireQui('a-qui'), rayon: $('#a-rayon').value });
const pucesHab = id => habitudes().filter(h => (id ? h.qui.includes(id) : !h.qui.length)).map(h => `<button type="button" data-a="oteHabitude" data-id="${esc(h.id)}" data-v="${esc(id)}" aria-label="Retirer ${esc(h.nom)}">${esc(h.nom)}${h.detail ? ` (${esc(h.detail)})` : ''}${ic('x')}</button>`).join('') || '<p class="rien">Rien pour l’instant. L’app retient toute seule ce qui est acheté plusieurs fois.</p>';
function feuilleMembre(id) {
  const m = D().membres[id]; if (!m) return ferme(); const l = aPrendre().filter(c => c.qui.includes(id));
  ouvre(`<span class="rang">${av(id, 'g')}${esc(m.nom)}</span>`, `<div class="champ"><p class="libelle">Sur la liste de courses</p><p>${l.length ? l.map(c => esc(c.nom) + (c.detail ? ` <small>(${esc(c.detail)})</small>` : '')).join(', ') : '<span class="rien">Rien en ce moment.</span>'}</p></div>
  <div class="champ"><p class="libelle">Ce que ${esc(m.nom)} prend d’habitude</p><div class="puces" id="m-hab" style="margin:0">${pucesHab(id)}</div><form id="f-hab" autocomplete="off"><div class="barre"><input type="text" id="m-nouv" maxlength="200" aria-label="Ajouter une habitude" placeholder="Ex. yaourts soja vanille, thé vert"><button class="btn" type="submit">Noter</button></div></form></div>
  ${[['allergies', 'Allergies', 'S’affiche en rouge au magasin'], ['aimepas', 'N’aime pas', ''], ['tailles', 'Tailles', 'Chaussures, vêtements…']].map(([k, t, p]) => `<div class="champ"><label for="m-${k}">${t}</label><input type="text" id="m-${k}" data-k="${k}" maxlength="120" value="${esc(m[k] || '')}" placeholder="${esc(p)}"></div>`).join('')}
  <div class="champ"><label for="m-nom">Prénom</label><input type="text" id="m-nom" data-k="nom" maxlength="20" value="${esc(m.nom)}"></div><div class="champ"><p class="libelle">Couleur</p><div class="couleurs">${COULEURS.map((c, i) => `<button type="button" data-a="couleur" data-id="${esc(id)}" data-v="${i}" style="--c:${c}" aria-label="Couleur ${i + 1}" aria-pressed="${i === (m.c | 0)}"></button>`).join('')}</div></div>
  <div class="fin"><button type="button" class="btn fort" data-a="ferme">C’est bon</button>${id === moi() ? '' : `<button type="button" class="btn" data-a="cestMoi" data-id="${esc(id)}">C’est moi sur ce téléphone</button>`}${gens().length > 1 ? `<button type="button" class="btn grave" data-a="oteMembre" data-id="${esc(id)}">Retirer ${esc(m.nom)} du frigo</button>` : ''}</div>`, d => {
    for (const i of $$('input[data-k]', d)) i.onchange = () => { const v = i.value.trim(); if (i.dataset.k === 'nom' && !v) { i.value = D().membres[id]?.nom || ''; return } if (existe(id)) Base.change('membres', id, { [i.dataset.k]: v }) };
    $('#f-hab').onsubmit = e => { e.preventDefault(); const i = $('#m-nouv'); for (const a of Rayon.lire(i.value, [])) apprend({ nom: a.nom, qui: [id], detail: '' }, true); i.value = ''; $('#m-hab').innerHTML = pucesHab(id) };
  });
}
const message = () => `Rejoins « ${nomFamille()} » sur Frigo : les tâches, le planning et les courses de la maison.\n\n1. Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) :\n${Base.lien()}\n2. Touche ton prénom.\n3. Mets l’app sur ton écran d’accueil.\n\nCode : ${Base.joli(Base.code)}`;
async function copier(t, m) { try { await navigator.clipboard.writeText(t); toast(m); return true } catch { toast('Copie impossible ici : garde le doigt sur le texte pour le sélectionner'); return false } }
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installeur = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installeur = e });
function feuilleMenu() {
  const vrai = Base.code && Base.mode !== 'exemple';
  ouvre(esc(nomFamille()), `<ul class="gensl" style="margin-top:8px">${gens().map(g => `<li><button type="button" data-a="membre" data-id="${esc(g.id)}">${av(g.id)}<span>${esc(g.nom)}${g.id === moi() ? ' <small>(toi)</small>' : ''}</span></button></li>`).join('')}<li><button type="button" data-a="nouveauMembre"><span class="av personne">+</span>Ajouter quelqu’un</button></li></ul><form id="f-nom" autocomplete="off" class="champ"><label for="g-nom">Le nom sur la porte</label><div class="barre"><input type="text" id="g-nom" maxlength="24" value="${esc(D().reglages.famille?.nom || '')}"><button class="btn" type="submit">Changer</button></div></form><div class="fin">${vrai ? '<button type="button" class="btn fort" data-a="inviter">Inviter ma famille</button>' : ''}${installee() || !vrai ? '' : '<button type="button" class="btn" data-a="installer">Installer l’app</button>'}<button type="button" class="btn" data-a="pasMoi">Changer qui je suis</button>${vrai ? '<button type="button" class="btn grave" data-a="quitter">Quitter cette famille</button>' : self.APERCU ? '' : '<button type="button" class="btn" data-a="creerVrai">Quitter l’exemple</button>'}</div>`, () => {
    $('#f-nom').onsubmit = e => { e.preventDefault(); const n = $('#g-nom').value.trim(); if (n) { Base.change('reglages', 'famille', { nom: n }); ferme() } };
  });
}

/* ---------- Ce que font les boutons ---------- */
const A = {
  ferme, menu: feuilleMenu, membre: b => feuilleMembre(b.dataset.id),
  entree(b) { S.entree = b.dataset.v; rendre(); scrollTo(0, 0); if (b.dataset.v === 'creer') $('#c-nom').focus() },
  exemple() { const e = familleExemple(); Base.exemple(e.d, e.moi); va('frigo') }, creerVrai() { ferme(); S.magasin = false; S.entree = 'creer'; Base.fermer(); Base.emet(); scrollTo(0, 0) },
  reessaie() { Base.ouvrir(Base.code) }, oublie() { S.entree = ''; Base.quitter() },
  bascule(b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true') },
  cestMoi(b) { Base.jeSuis(b.dataset.id); ferme(); toast(`Salut ${nom(b.dataset.id)} !`) }, pasMoi() { ferme(); Base.jeSuis(null) },

  coche(b) {
    const f = fois(b.dataset.id, b.dataset.j), m = moi(); if (!f) return; if (b.dataset.ferme) ferme();
    if (f.fait) return majFois(f, { fait: null, par: null });
    // Coché à la place de quelqu'un : c'est sans doute cette personne qui l'a fait, sauf si on dit le contraire
    const autre = f.qui.length === 1 && f.qui[0] !== m ? f.qui[0] : null; majFois(f, { fait: Date.now(), par: autre || m });
    if (autre) toast(`Fait par ${nom(autre)}`, 'Non, par moi', () => majFois(fois(f.id, f.j), { par: m })); else toast('C’est fait, merci !');
  },
  jePrends(b) { const f = fois(b.dataset.id, b.dataset.j); if (revient(f.t)) majFois(f, { qui: [moi()] }); else Base.change('taches', f.id, { qui: [moi()] }); toast('C’est pour toi') },
  voirFois: b => feuilleFois(b.dataset.id, b.dataset.j), nouvelleTache: b => feuilleTache(null, b.dataset.j), modifTache: b => feuilleTache(b.dataset.id),
  deplace(b) { const { id, j, v } = b.dataset, f = fois(id, j); if (!f) return ferme(); if (revient(f.t)) majFois(f, { vers: v }); else { Base.change('taches', id, { debut: v }); if (f.x) majFois(f, { j: v, vers: null }) } ferme(); toast(`Déplacé à ${Cal.relatif(v)}`) },
  saute(b) { const f = fois(b.dataset.id, b.dataset.j); majFois(f, { saute: true }); ferme(); toast('Enlevé pour cette fois', 'Annuler', () => majFois(f, { saute: false })) },
  oteTache(b) { const id = b.dataset.id, v = Base.ote('taches', id); ferme(); toast('Supprimé du planning', 'Annuler', () => Base.pose('taches', id, v)) },
  ideeTache(b) { const m = MENAGE[b.dataset.v]; $('#t-nom').value = m[0]; for (const x of $$('#t-rep button')) x.setAttribute('aria-pressed', x.dataset.v === m[1]); if (m[2].length) for (const x of $$('#t-jours button')) x.setAttribute('aria-pressed', m[2].includes(Number(x.dataset.v))); $('#t-rep').dispatchEvent(new CustomEvent('choix', { bubbles: true })) },
  semaine(b) { S.semaine = Cal.plus(S.semaine, Number(b.dataset.v)); rendre() }, filtre(b) { S.filtre = b.dataset.v; rendre() }, passes() { S.passes = true; rendre() },

  tri(b) { S.tri = b.dataset.v; rendre() }, voirCourse: b => feuilleCourse(b.dataset.id),
  prend(b) { const c = D().courses[b.dataset.id]; if (!c) return; Base.change('courses', b.dataset.id, c.etat === 'pris' ? { etat: 'a', prisPar: null } : { etat: 'pris', prisPar: moi(), manque: null }) },
  pasTrouve(b) { Base.change('courses', b.dataset.id, { ...lireCourse($('#a-nom').value.trim() || D().courses[b.dataset.id].nom), etat: 'a', manque: Cal.auj() }); ferme(); toast('Ça reste sur la liste pour la prochaine fois') },
  oteCourse(b) { const id = b.dataset.id, v = Base.ote('courses', id); ferme(); toast('Retiré de la liste', 'Annuler', () => Base.pose('courses', id, v)) },
  toujours(b) { const n = $('#a-nom').value.trim(), v = lireCourse(n || D().courses[b.dataset.id].nom); Base.change('courses', b.dataset.id, v); apprend(v, true); ferme(); toast('Noté. L’app y pensera à chaque fois') },
  dHabitude(b) { const h = habitudes().find(x => x.id === b.dataset.id); if (h && ajouteCourse(h)) toast(`${h.nom} sur la liste`) },
  oteHabitude(b) { const id = b.dataset.id, v = Base.ote('habitudes', id), q = b.dataset.v, maj = () => { if ($('#m-hab')) $('#m-hab').innerHTML = pucesHab(q) }; maj(); toast('Retiré des habitudes', 'Annuler', () => { Base.pose('habitudes', id, v); maj() }) },
  idee(b) { const i = $('#article'), avant = (i.value.match(/^.*[;,]\s*/) || [''])[0]; i.value = avant + b.dataset.v; idees(); i.focus() },
  annonce() {
    ouvre('Tu vas aux courses', `<div class="champ"><p class="libelle">Quand ?</p>${un('s-quand', ['maintenant', 'ce midi', 'ce soir', 'demain', 'ce week-end'].map(x => [x, Rayon.maj(x)]), 'ce soir', 'puces')}</div><p>Tout le monde le verra dans l’app et pourra ajouter ce qu’il veut, ou répondre « rien pour moi ».</p><div class="fin"><button type="button" class="btn fort" data-a="lance">Prévenir la famille</button></div>`);
  },
  lance() { const le = Date.now(), q = lireUn('s-quand'); Base.pose('reglages', 'sortie', { de: moi(), le, quand: q, etat: 'prep', rep: {} }); Base.pose('messages', Base.id(), { de: moi(), t: '', k: 'sortie', s: le, le }); ouvre('C’est annoncé', `<p>L’app ne fait pas sonner les téléphones. Pour que tout le monde le voie vite, envoie aussi un message dans votre groupe.</p><div class="fin"><a class="btn fort" href="${esc(waSortie({ quand: q }))}" target="_blank" rel="noopener" data-a="ferme">Prévenir sur WhatsApp</a><button type="button" class="btn" data-a="ferme">Pas besoin</button></div>`) },
  annuleSortie() { Base.change('reglages', 'sortie', { etat: 'fini' }); toast('Annulé') },
  rienPourMoi() { Base.change('reglages', 'sortie', { rep: { [moi()]: Date.now() } }); toast(`C’est noté pour ${nom(sortie()?.de)}`) },
  jAjoute() { S.pourMoi = true; location.hash = 'courses'; if (S.vue !== 'courses') va('courses'); for (const x of $$('#ajout-qui button')) x.setAttribute('aria-pressed', x.dataset.q === moi()); S.touche = true; $('#article').focus() },
  magasin() { const x = sortie(); if (x?.de === moi()) Base.change('reglages', 'sortie', { etat: 'magasin' }); magasin(true) },
  sortMagasin() { magasin(false) },
  finir() {
    const l = courses().filter(c => c.etat === 'pris'), reste = aPrendre(), m = moi();
    const fini = () => {
      const x = sortie(); for (const c of l) { apprend(c); Base.ote('courses', c.id) } if (x?.de === m && S.magasin) Base.change('reglages', 'sortie', { etat: 'fini' });
      const nt = reste.filter(c => c.manque === Cal.auj()); if (l.length) Base.pose('messages', Base.id(), { de: m, k: 'i', le: Date.now(), t: `${nom(m)} a fait les courses : ${s(l.length, 'article')}${nt.length ? `. Pas trouvé : ${et(nt.map(c => c.nom))}` : ''}`.slice(0, 600) });
      magasin(false); ferme(); toast(l.length ? 'Courses rangées, l’app retient qui prend quoi' : 'À la prochaine');
    };
    if (!S.magasin || !reste.length) return fini();
    ouvre(`Il reste ${s(reste.length, 'article')}`, `<p>${reste.map(c => esc(c.nom) + (c.qui.length ? ` <small>(${esc(noms(c.qui))})</small>` : '')).join(', ')}</p><p>Ils restent sur la liste pour la prochaine fois.</p><div class="fin"><button type="button" class="btn fort" id="ok-fini">J’ai fini</button><button type="button" class="btn" data-a="ferme">Je continue</button></div>`); $('#ok-fini').onclick = fini;
  },

  voirMessage(b) {
    const m = D().messages[b.dataset.id], id = esc(b.dataset.id); if (!m) return;
    ouvre('Ce message', `<p>${esc(m.t)}</p><div class="react">${['👍', '❤️', '😂', '🙏', '😮'].map(r => `<button type="button" data-a="reagis" data-id="${id}" data-v="${r}" aria-pressed="${m.r?.[moi()] === r}">${r}</button>`).join('')}</div><div class="fin"><button type="button" class="btn" data-a="messageCourses" data-id="${id}">Mettre aux courses</button><button type="button" class="btn" data-a="messageTache" data-id="${id}">Mettre au planning</button>${m.de === moi() ? `<button type="button" class="btn grave" data-a="oteMessage" data-id="${id}">Supprimer</button>` : ''}</div>`);
  },
  reagis(b) { const m = D().messages[b.dataset.id]; if (m) Base.change('messages', b.dataset.id, { r: { [moi()]: m.r?.[moi()] === b.dataset.v ? null : b.dataset.v } }); ferme() },
  messageCourses(b) { const m = D().messages[b.dataset.id]; if (!m) return; ferme(); const l = Rayon.manque(m.t); if (!l.length) { location.hash = 'courses'; va('courses'); $('#article').value = m.t.slice(0, 80); return $('#article').focus() } const n = l.filter(x => { const h = habitudes().find(y => Rayon.slug(y.nom) === Rayon.slug(x)); return ajouteCourse({ nom: x, qui: h ? h.qui : [], detail: h?.detail }) }); toast(n.length ? `${et(n)} sur la liste` : 'C’était déjà sur la liste', 'Voir', () => { location.hash = 'courses' }) },
  messageTache(b) { const m = D().messages[b.dataset.id]; if (!m) return; feuilleTache(null, Cal.auj()); $('#t-nom').value = m.t.slice(0, 60) },
  oteMessage(b) { const id = b.dataset.id, v = Base.ote('messages', id); ferme(); toast('Message supprimé', 'Annuler', () => Base.pose('messages', id, v)) },

  nouveauMembre() { ouvre('Ajouter quelqu’un', `<form id="f-membre" autocomplete="off"><div class="champ"><label for="n-nom">Son prénom</label><input type="text" id="n-nom" maxlength="20"><small>Pas besoin d’avoir un téléphone : vous pouvez noter ses envies à sa place.</small></div><div class="fin"><button class="btn fort" type="submit">Ajouter</button></div></form>`, () => { $('#n-nom').focus(); $('#f-membre').onsubmit = e => { e.preventDefault(); const n = $('#n-nom').value.trim(); if (!n) return $('#n-nom').focus(); feuilleMembre(ajouteMembre(n)) } }) },
  couleur(b) { Base.change('membres', b.dataset.id, { c: Number(b.dataset.v) }); for (const x of $$('.couleurs button')) x.setAttribute('aria-pressed', x === b); $('#feuille .tete .av')?.style.setProperty('--c', COULEURS[b.dataset.v]) },
  oteMembre(b) { const id = b.dataset.id, n = nom(id), v = Base.ote('membres', id); ferme(); toast(`${n} n’est plus sur le frigo`, 'Annuler', () => Base.pose('membres', id, v)) },
  inviter() {
    if (Base.mode === 'local') return ouvre('Pas encore possible', '<p>Ton frigo n’est pas encore partagé en ligne : ta famille ne verrait rien. Réessaie quand le message en haut de l’écran aura disparu.</p>');
    const t = message(); ouvre('Inviter ma famille', `<p>Envoie ce message. Il contient le lien et les étapes.</p><div class="champ"><textarea readonly rows="9" aria-label="Message d’invitation">${esc(t)}</textarea></div><div class="fin"><a class="btn fort" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a><button type="button" class="btn" id="i-copie">Copier le message</button></div><p style="margin-top:14px"><small>Toute personne qui a ce lien peut voir et modifier votre frigo. Garde-le pour la famille.</small></p>`); $('#i-copie').onclick = () => copier(t, 'Message copié');
  },
  async installer() {
    if (installeur) { const i = installeur; installeur = null; ferme(); i.prompt(); return }
    const i = iphone(); ouvre('Installer l’app', `<ol style="padding-left:22px;margin-top:12px;display:grid;gap:8px">${(i ? ['Ouvre cette page dans Safari.', 'Touche le bouton Partager (le carré avec une flèche vers le haut).', 'Choisis « Sur l’écran d’accueil », puis « Ajouter ».'] : ['Ouvre cette page dans Chrome.', 'Ouvre le menu (les trois points).', 'Choisis « Ajouter à l’écran d’accueil », puis confirme.']).map(x => `<li>${x}</li>`).join('')}</ol>${i ? `<p style="margin-top:16px">À la première ouverture, l’app peut demander votre code :</p><span class="code">${Base.joli(Base.code)}</span><div class="fin"><button type="button" class="btn" id="i-code">Copier le code</button></div>` : ''}`); if (i) $('#i-code').onclick = () => copier(Base.joli(Base.code), 'Code copié');
  },
  quitter() { ouvre('Quitter cette famille ?', `<p>Elle disparaît de ce téléphone. Les autres gardent tout.</p><p>Pour revenir un jour, garde ce code :</p><span class="code">${Base.joli(Base.code)}</span>${Base.mode === 'local' ? '<p><b>Ton frigo n’est pas encore en ligne : si tu quittes, tout est perdu.</b></p>' : ''}<div class="fin"><button type="button" class="btn grave" data-a="quitterOui">Quitter</button><button type="button" class="btn" data-a="ferme">Rester</button></div>`) },
  quitterOui() { ferme(); S.entree = ''; magasin(false); Base.quitter() }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b) });
function ajouteMembre(n) { const l = gens(), libre = COULEURS.findIndex((_, i) => !l.some(g => (g.c | 0) === i)); return Base.pose('membres', Base.id(), { nom: n, c: libre < 0 ? l.length % COULEURS.length : libre, o: Date.now() }) }

/* ---------- Formulaires fixes ---------- */
// En tapant : d'abord les habitudes de la famille, puis les produits courants. Un produit déjà connu remet la bonne personne
function idees() {
  const dernier = $('#article').value.split(/[;,]/).pop().trim(), n = Rayon.sansAccent(dernier);
  const h = n.length > 1 ? habitudes().filter(x => Rayon.sansAccent(x.nom).startsWith(n)) : [], l = [...new Set([...h.map(x => x.nom), ...(n.length > 1 ? Rayon.propose(dernier) : [])])].filter(x => Rayon.sansAccent(x) !== n).slice(0, 5);
  $('#idees').innerHTML = l.map(x => `<button type="button" data-a="idee" data-v="${esc(x)}">${esc(x)}</button>`).join('');
  if (!S.touche) { const e = habitudes().filter(x => Rayon.slug(x.nom) === Rayon.slug(dernier) && dernier), q = e.length === 1 ? e[0].qui : []; for (const b of $$('#ajout-qui button')) b.setAttribute('aria-pressed', b.dataset.q ? q.includes(b.dataset.q) : !q.length) }
}
$('#article').addEventListener('input', idees);
$('#ajout').addEventListener('quichange', () => { S.touche = true });
$('#ajout').addEventListener('submit', e => {
  e.preventDefault(); const i = $('#article'), l = Rayon.lire(i.value, gens()), q = lireQui('ajout-qui'); if (!l.length) return i.focus();
  const n = l.filter(a => { const qui = a.qui || q, h = habitudes().find(x => Rayon.slug(x.nom) === Rayon.slug(a.nom) && memeQui(x.qui, qui)); return ajouteCourse({ nom: a.nom, qui, detail: h?.detail }) });
  const derniers = n[n.length - 1]; toast(n.length ? `${et(n.map(a => a.nom))} : ${n.length === 1 ? ((derniers.qui || q).length ? 'pour ' + noms(derniers.qui || q) : 'pour toute la maison') : 'ajoutés'}` : 'Déjà sur la liste');
  i.value = ''; if (!S.pourMoi) S.touche = false; idees(); i.focus();
});
$('#ecrire button').innerHTML = ic('envoyer');
const grandit = () => { const t = $('#message'); t.style.height = 'auto'; t.style.height = Math.min(130, t.scrollHeight) + 'px' };
$('#message').addEventListener('input', grandit);
$('#message').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('#ecrire').requestSubmit() } });
$('#ecrire').addEventListener('submit', e => { e.preventDefault(); const t = $('#message').value.trim(); if (!t) return; S.arrive = true; Base.pose('messages', Base.id(), { de: moi(), t, k: 'm', le: Date.now() }); $('#message').value = ''; grandit(); $('#message').focus() });
$('#entree').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, err = t => { $('.err', f).textContent = t };
  if (f.id === 'f-code') { const c = Base.propre($('#r-code').value); if (!c) return err('Ce code n’est pas bon. Vérifie les 16 lettres et chiffres, ou colle le message entier.'); S.entree = ''; Base.ouvrir(c) }
  if (f.id === 'f-qui') { const n = $('#q-nom').value.trim(); if (!n) return $('#q-nom').focus(); const deja = gens().find(g => Rayon.sansAccent(g.nom) === Rayon.sansAccent(n)); Base.jeSuis(deja ? deja.id : ajouteMembre(n)) }
  if (f.id === 'f-creer') {
    const m = $('#c-moi').value.trim(); if (!m) { $('#c-moi').focus(); return err('Mets ton prénom.') }
    const tous = [m, ...$('#c-autres').value.split(/[,;\n]|\s+et\s+/).map(x => x.trim().slice(0, 20)).filter(Boolean)], l = [...new Map(tous.map(x => [Rayon.sansAccent(x), x])).values()].slice(0, 20), ids = l.map(() => Base.id()), a = Cal.auj(), d = { membres: {}, taches: {}, reglages: { famille: { nom: $('#c-nom').value.trim() || 'Chez nous' } } };
    l.forEach((x, i) => { d.membres[ids[i]] = { nom: Rayon.maj(x), c: i % COULEURS.length, o: i } });
    // Les tours ne commencent pas tous par la même personne
    $$('#c-menage [aria-pressed=true]').forEach((b, i) => { const [n, rep, jours, tour] = MENAGE[b.dataset.v], t = tour && ids.length > 1; d.taches[Base.id()] = { nom: n, type: 'tache', debut: a, heure: '', rep, jours, qui: t ? ids.map((_, k) => ids[(k + i) % ids.length]) : [], tour: t ? 'fois' : '', par: ids[0] } });
    S.entree = ''; S.semaine = Cal.lundi(a); Base.creer(d, ids[0]); va('frigo');
  }
});

/* ---------- Départ ---------- */
function adresse() {
  const m = location.hash.match(/^#famille-(.+)$/i);
  if (m) { const c = Base.propre(m[1]); history.replaceState(null, '', '#frigo'); S.vue = 'frigo'; if (!c) setTimeout(() => toast('Ce lien d’invitation n’est pas complet')); else if (c !== Base.code) return c }
  return '';
}
addEventListener('hashchange', () => {
  const c = adresse(); if (!c) return va(location.hash.slice(1));
  if (!Base.code) return Base.ouvrir(c);
  ouvre('Changer de famille ?', `<p>Ce téléphone est déjà sur « ${esc(nomFamille())} ». Pour y revenir un jour, garde son code :</p><span class="code">${Base.joli(Base.code)}</span><div class="fin"><button type="button" class="btn fort" id="g-oui">Passer sur l’autre famille</button><button type="button" class="btn" data-a="ferme">Rester ici</button></div>`); $('#g-oui').onclick = () => { ferme(); Base.ouvrir(c) };
});
// Le jour change pendant que l'app reste ouverte
let jourVu = Cal.auj(); setInterval(() => { const a = Cal.auj(); if (a !== jourVu) { if (S.semaine === Cal.lundi(jourVu)) S.semaine = Cal.lundi(a); jourVu = a; rendre() } }, 30000);
{
  const c = adresse(), h = location.hash.slice(1); if (['planning', 'courses', 'discussion'].includes(h)) { S.vue = h; S.arrive = h === 'discussion' }
  if (Date.now() - Number(memoire.lis('magasin', 0)) < 3 * 36e5) { S.magasin = true; S.vue = 'courses'; allume(true) }
  if (self.APERCU) A.exemple(); else { Base.demarrer(); if (c && c !== Base.code) { if (Base.code) { history.replaceState(null, '', '#frigo'); setTimeout(() => { location.hash = 'famille-' + c }, 300) } else Base.ouvrir(c) } }
}
// Mise à jour toute seule, sans couper quelqu'un qui écrit
if ('serviceWorker' in navigator && !self.APERCU && (location.protocol === 'https:' || self.FIREBASE_TEST || location.hostname === 'localhost')) {
  let avait = !!navigator.serviceWorker.controller, reg = null; const libre = () => !$('#feuille').open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avait) { avait = true; return } const f = () => (libre() ? location.reload() : setTimeout(f, 3000)); f() });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg?.update().catch(() => {}) });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => { reg = r }).catch(() => {}));
}
