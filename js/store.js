// Données partagées : base du groupe si disponible, sinon ce navigateur seulement
const Store={mode:'attente',uid:null,local:false,write:true,late:false,d:{membres:{},voyages:{},depenses:{},prix:{},lieux:{}},subs:[],q:{},fils:[],tour:0,key:'escapotes-1',
 on(f){this.subs.push(f)},emit(){for(const f of this.subs)f()},
 async init(){if(self.NUAGE)return NUAGE.ouvre();if(!self.claude?.use)return this.solo();
  const wait=setTimeout(()=>{this.late=true;this.emit()},10000);
  const[db,user]=await Promise.all([claude.use('db').catch(()=>null),claude.use('user').catch(()=>null)]);
  if(!db){clearTimeout(wait);return this.solo()}
  try{const[w,id]=await Promise.all([user?.can('data.write'),user?.id?.()]);if(w===false)this.write=false;this.uid=id||null}catch{}
  this.brancher(db,wait)},
 // Écoute chaque collection ; prête quand toutes ont répondu. Hors connexion, l'app installée se contente de sa copie locale
 // En changeant de groupe, les écoutes du précédent sont coupées et ses réponses tardives ignorées
 brancher(db,wait){for(const f of this.fils)try{f()}catch{}this.fils=[];const tour=++this.tour;this.db=db;let n=0;const cols=Object.keys(this.d);for(const c of cols){let first=true;const fil=db.collection(c).limit(1000).onSnapshot(s=>{if(tour!==this.tour)return;const o={};for(const x of s.docs)o[x.id]=x.data();this.d[c]=o;if(first&&(!s.metadata.fromCache||(self.NUAGE&&(s.docs.length||!navigator.onLine)))){first=false;if(++n===cols.length){clearTimeout(wait);this.late=false;this.mode='groupe'}}this.emit()},()=>{if(tour!==this.tour)return;clearTimeout(wait);this.mode='coupe';this.emit()});if(typeof fil==='function')this.fils.push(fil)}},
 solo(){this.mode='solo';try{const s=JSON.parse(localStorage.getItem(this.key)||'null');if(s)for(const k in this.d)this.d[k]=s[k]||{}}catch{}this.emit()},
 save(){try{localStorage.setItem(this.key,JSON.stringify(this.d))}catch{toast('Impossible d’enregistrer sur cet appareil')}},
 ok(){if(this.mode==='attente'){toast('Connexion au groupe en cours, réessaie dans un instant');return false}if(this.mode==='coupe'){toast('La connexion au groupe est coupée. Recharge la page');return false}if(!this.write){toast('Tu peux regarder mais pas modifier. Demande un accès Éditeur');return false}return true},
 id(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)},
 // Une seule écriture à la fois par document
 push(path,fn){const p=(this.q[path]||Promise.resolve()).then(fn).catch(e=>{toast(e?.code==='quota_exceeded'?'L’espace du groupe est plein':e?.code==='invalid_argument'?'Modification refusée : il te faut un accès Éditeur':e?.code==='resource-exhausted'?'Trop de modifications aujourd’hui, réessaie demain':'Pas enregistré, réessaie');this.emit()});this.q[path]=p;return p},
 set(c,id,v){if(!this.ok())return false;this.local=true;this.d[c]={...this.d[c],[id]:v};const db=this.db;if(db)this.push(c+'/'+id,()=>db.doc(c+'/'+id).set(v));else this.save();this.emit();return true},
 patch(c,id,v){if(!this.ok())return false;this.local=true;const m=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?m(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};this.d[c]={...this.d[c],[id]:m(this.d[c][id]||{},v)};const db=this.db;if(db)this.push(c+'/'+id,()=>db.doc(c+'/'+id).update(v));else this.save();this.emit();return true},
 del(c,id){if(!this.ok())return false;this.local=true;const o={...this.d[c]};delete o[id];this.d[c]=o;const db=this.db;if(db)this.push(c+'/'+id,()=>db.doc(c+'/'+id).delete());else this.save();this.emit();return true}
};
