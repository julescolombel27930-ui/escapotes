// Données de la famille. Une famille a un code secret, sa seule clé : qui l'a voit et modifie tout, qui ne l'a pas ne voit rien.
// Modes : vide (pas de famille), attente, partage (base en ligne), local (ce téléphone seulement), exemple (rien n'est gardé).
const Base = (() => {
  const COLS = ['membres', 'messages', 'taches', 'jours', 'courses', 'habitudes', 'reglages'];
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE = 'frigo-code', LOCAL = 'frigo-local', MOI = 'frigo-moi';
  const cfg = self.FIREBASE && self.FIREBASE.projectId && self.firebase ? self.FIREBASE : null;
  const vide = () => Object.fromEntries(COLS.map(c => [c, {}]));
  const net = o => JSON.parse(JSON.stringify(o));
  const lis = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d } catch { return d } };
  const ecris = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } };

  // Le 16e signe vérifie les autres : une faute de frappe se voit tout de suite au lieu d'ouvrir un frigo vide
  const cle = c => { let n = 0; for (let i = 0; i < 15; i++) n = (n * 7 + ALPHA.indexOf(c[i]) + 1) % 31; return ALPHA[n] };
  const nouveau = () => { let c = ''; while (c.length < 15) for (const x of crypto.getRandomValues(new Uint8Array(24))) if (x < 248 && c.length < 15) c += ALPHA[x % 31]; return c + cle(c) };
  // Accepte le code, le lien ou tout le message d'invitation collé d'un coup
  const propre = t => {
    const s = String(t || '').toUpperCase(), nu = x => x.replace(/[\s-]/g, '');
    const bon = m => m.length === 16 && [...m].every(x => ALPHA.includes(x)) && cle(m) === m[15];
    return [...s.split('FAMILLE-').slice(1).map(x => nu(x).slice(0, 16)), nu(s), ...(s.match(/\b[A-Z2-9]{4}(?:[\s-]?[A-Z2-9]{4}){3}\b/g) || []).map(nu)].find(bon) || '';
  };
  const joli = c => c.match(/.{4}/g).join('-');
  // Le code est gardé deux fois : certains iPhone recopient les cookies de Safari vers l'app installée, pas le reste
  const cookie = v => { try { document.cookie = 'frigo=' + v + ';max-age=' + (v ? 31536000 : 0) + ';path=' + location.pathname.replace(/[^/]*$/, '') + ';samesite=lax' + (location.protocol === 'https:' ? ';secure' : '') } catch {} };
  const lireCode = () => { let c = lis(CODE, ''); if (!c) try { c = (document.cookie.match(/(?:^|; )frigo=([A-Z0-9]{16})/) || [])[1] || '' } catch {} return propre(c) };

  let fs = null, ref = null, coupe = [], tour = 0, minuteur = 0;
  function ouvrirFs() {
    if (fs) return fs;
    firebase.initializeApp(cfg); fs = firebase.firestore(); if (self.FIREBASE_TEST) fs.useEmulator(...self.FIREBASE_TEST);
    // Copie locale : l'app s'ouvre et s'utilise sans réseau, puis envoie tout au retour de la connexion
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {}); return fs;
  }

  const B = {
    COLS, cfg, propre, joli, mode: 'vide', code: '', moi: null, tard: false, raison: '', d: vide(), abonnes: [],
    quand(f) { this.abonnes.push(f) }, emet() { for (const f of this.abonnes) f() },
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    lien() { return location.origin + location.pathname + '#famille-' + joli(this.code) },

    jeSuis(id) { this.moi = id; if (this.mode !== 'exemple' && this.code) ecris(MOI, { [this.code]: id }); this.emet() },

    // Tout départ passe par une copie sur ce téléphone, envoyée dès que la base répond : on peut créer sa famille sans réseau
    creer(donnees, moi) { const code = nouveau(); ecris(LOCAL, { code, d: { ...vide(), ...donnees } }); ecris(MOI, { [code]: moi }); this.ouvrir(code) },
    ouvrir(code) {
      this.fermer(); this.code = code; ecris(CODE, code); cookie(code); this.moi = lis(MOI, {})[code] || null;
      const copie = this.copie(); if (copie) this.d = copie;
      if (!cfg) return this.surPlace('');
      this.mode = 'attente'; this.tard = false; this.emet();
      const t = ++tour, reste = new Set(COLS); let f; try { f = ouvrirFs() } catch { return this.surPlace('') }
      ref = f.collection('familles').doc(code); const recu = vide();
      minuteur = setTimeout(() => { if (t === tour && this.mode === 'attente') { this.tard = true; this.emet() } }, 9000);
      for (const c of COLS) {
        let q = ref.collection(c);
        q = c === 'messages' ? q.orderBy('le').limitToLast(200) : c === 'jours' ? q.where('j', '>=', Cal.plus(Cal.auj(), -45)) : q.limit(1000);
        coupe.push(q.onSnapshot({ includeMetadataChanges: true }, s => {
          if (t !== tour) return;
          const o = {}; for (const x of s.docs) o[x.id] = x.data(); recu[c] = o;
          if (this.mode === 'partage') this.d[c] = o;
          // Hors connexion, on se contente de la copie locale ; sinon on attend la vraie réponse
          if (reste.has(c) && (!s.metadata.fromCache || s.docs.length || !navigator.onLine)) { reste.delete(c); if (!reste.size) this.pret(recu) }
          else if (this.mode === 'partage') this.emet();
        }, e => { if (t === tour) this.surPlace(e.code || 'erreur') }));
      }
    },
    copie() { const l = lis(LOCAL, null); return l && l.code === this.code ? { ...vide(), ...l.d } : null },
    pret(recu) {
      clearTimeout(minuteur); this.mode = 'partage'; this.tard = false; this.raison = ''; const copie = this.copie(); this.d = recu;
      if (copie) { for (const c of COLS) for (const id in copie[c]) this.pose(c, id, copie[c][id]); ecris(LOCAL, null) }
      this.emet();
    },
    surPlace(raison) { this.arreter(); this.mode = 'local'; this.raison = raison; this.d = this.copie() || vide(); this.emet() },
    arreter() { tour++; clearTimeout(minuteur); for (const f of coupe) try { f() } catch {} coupe = []; ref = null },
    fermer() { this.arreter(); this.mode = 'vide'; this.code = ''; this.moi = null; this.raison = ''; this.d = vide() },
    quitter() { this.fermer(); ecris(CODE, null); ecris(LOCAL, null); ecris(MOI, null); cookie(''); this.emet() },
    exemple(d, moi) { this.fermer(); this.mode = 'exemple'; this.d = { ...vide(), ...d }; this.moi = moi; this.emet() },

    pose(c, id, v) { v = net(v); this.d[c] = { ...this.d[c], [id]: v }; this.ecrire(c, r => r.doc(id).set(v)); return id },
    change(c, id, v) {
      v = net(v); const fond = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? fond(o[k] && typeof o[k] === 'object' ? o[k] : {}, b[k]) : b[k]; return o };
      this.d[c] = { ...this.d[c], [id]: fond(this.d[c][id] || {}, v) }; this.ecrire(c, r => r.doc(id).set(v, { merge: true }));
    },
    ote(c, id) { const o = { ...this.d[c] }, avant = o[id]; delete o[id]; this.d[c] = o; this.ecrire(c, r => r.doc(id).delete()); return avant },
    ecrire(c, f) {
      if (this.mode === 'partage' && ref) f(ref.collection(c)).catch(e => this.probleme?.(e?.code === 'resource-exhausted' ? 'Trop de modifications aujourd’hui, réessaie demain' : 'Pas enregistré, réessaie'));
      else if (this.mode === 'local' && !ecris(LOCAL, { code: this.code, d: this.d })) this.probleme?.('Impossible d’enregistrer sur cet appareil');
      this.emet();
    },
    demarrer() { const c = lireCode(); if (c) this.ouvrir(c); else this.emet() }
  };
  return B;
})();
