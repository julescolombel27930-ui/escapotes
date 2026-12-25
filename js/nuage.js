// L'app installée sur le téléphone : base partagée (Firebase Firestore), lien d'invitation, installation, taux du jour.
// Une « bande » = un groupe de potes. Son code secret est la seule clé : qui l'a voit et modifie tout, qui ne l'a pas ne voit rien.
(()=>{
const CLE='escapotes-bande',ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789',COLS=['membres','voyages','depenses','prix','lieux'];
const $=s=>document.querySelector(s),cfg=self.FIREBASE&&self.FIREBASE.apiKey&&self.FIREBASE.projectId?self.FIREBASE:null;
let outils={},fs=null,invite=null,enCours=false;
// Le code est gardé deux fois : certains iPhone recopient les cookies de Safari vers l'app installée, pas le reste
const lireCode=()=>{let c='';try{c=localStorage.getItem(CLE)||''}catch{}if(!c)c=(document.cookie.match(/(?:^|; )bande=([A-Z0-9]{16})/)||[])[1]||'';return propre(c)};
const garder=c=>{try{localStorage.setItem(CLE,c)}catch{}document.cookie='bande='+c+';max-age=31536000;path='+location.pathname.replace(/[^/]*$/,'')+';samesite=lax'+(location.protocol==='https:'?';secure':'')};
const propre=t=>{const s=String(t||'').toUpperCase(),nu=x=>x.replace(/[\s-]/g,''),bon=m=>m.length===16&&[...m].every(x=>ALPHA.includes(x))&&cle(m)===m[15],apres=s.split('BANDE-').slice(1).map(x=>nu(x).slice(0,16));return[...apres,nu(s),...(s.match(/\b[A-Z2-9]{4}(?:[\s-]?[A-Z2-9]{4}){3}\b/g)||[]).map(nu)].find(bon)||''};
// Le 16e signe vérifie les autres : une faute de frappe est vue tout de suite au lieu d'ouvrir une bande vide
const cle=c=>{let n=0;for(let i=0;i<15;i++)n=(n*7+ALPHA.indexOf(c[i])+1)%31;return ALPHA[n]};
const joli=c=>c.match(/.{4}/g).join('-');
// 15 signes tirés au hasard parmi 31, plus la vérification : impossible à deviner
const nouveau=()=>{let c='';while(c.length<15)for(const x of crypto.getRandomValues(new Uint8Array(24)))if(x<248&&c.length<15)c+=ALPHA[x%31];return c+cle(c)};
const lienDe=c=>location.origin+location.pathname+'#bande-'+joli(c);
const installee=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const iphone=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const integre=()=>/Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly|Line\//.test(navigator.userAgent);

function base(){if(fs)return fs;firebase.initializeApp(cfg);fs=firebase.firestore();if(self.FIREBASE_TEST)fs.useEmulator(...self.FIREBASE_TEST);
 // Copie locale : l'app s'ouvre et s'utilise sans réseau, puis envoie tout au retour de la connexion
 fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});return fs}
// Un objet vide effacerait le champ entier dans une fusion : on le retire
const plein=o=>{const r={};for(const k in o){const v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v)){const x=plein(v);if(Object.keys(x).length)r[k]=x}else if(v!==undefined)r[k]=v}return r};
const net=o=>JSON.parse(JSON.stringify(o));
// Firestore garde et rejoue lui-même les écritures hors connexion : on n'attend pas sa réponse, on signale seulement un refus
const envoie=p=>{p.catch(e=>toast(e?.code==='permission-denied'?'Modification refusée par la base':e?.code==='resource-exhausted'?'Trop de modifications aujourd’hui, réessaie demain':'Pas enregistré, réessaie'))};
const adaptateur=code=>{const r=base().collection('bandes').doc(code);return{
 collection:c=>({limit:n=>({onSnapshot:(f,e)=>r.collection(c).limit(n).onSnapshot({includeMetadataChanges:true},f,e)})}),
 doc:p=>{const[c,id]=p.split('/'),x=r.collection(c).doc(id);return{set:async v=>envoie(x.set(net(v))),update:async v=>{const o=plein(net(v));if(Object.keys(o).length)envoie(x.set(o,{merge:true}))},delete:async()=>envoie(x.delete())}}}};
function connecter(code){garder(code);Store.mode='attente';for(const k of COLS)Store.d[k]={};Store.write=true;Store.emit();const attente=setTimeout(()=>{Store.late=true;Store.emit()},10000);Store.brancher(adaptateur(code),attente);boutons()}

// Taux de change du jour, une fois par jour. Sans réseau, ceux de l'app restent en place
async function taux(){const mets=x=>{for(const d in TAUX){const v=x.t[d];if(d!=='EUR'&&typeof v==='number'&&v>0)TAUX[d]=v}TAUX_LE=x.le;Store.emit()};let vieux=null;try{vieux=JSON.parse(localStorage.getItem('escapotes-taux')||'null')}catch{}if(vieux?.t&&vieux.le>TAUX_LE)mets(vieux);
 if(vieux?.vu===new Date().toDateString())return;try{const r=await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json');if(!r.ok)return;const j=await r.json();if(!j?.eur||!/^\d{4}-\d\d-\d\d$/.test(j.date||''))return;const t={};for(const d in TAUX){const v=j.eur[d.toLowerCase()];if(typeof v==='number'&&v>0&&v<TAUX[d]*20&&v>TAUX[d]/20)t[d]=+v.toPrecision(4)}const x={t,le:j.date,vu:new Date().toDateString()};mets(x);localStorage.setItem('escapotes-taux',JSON.stringify(x))}catch{}}

async function copier(t,m){try{await navigator.clipboard.writeText(t);toast(m);return true}catch{return false}}
const message=c=>`Rejoins notre bande sur Escapotes !

1. Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) :
${lienDe(c)}
2. Touche « Je ne suis pas dans la liste » et mets ton prénom.
3. Touche « Installer » en haut pour avoir l’icône sur ton téléphone.

Si l’app te demande un code : ${joli(c)}`;
function inviter(){outils.ouvreDlg(lireCode()?'lien':cfg?'bienvenue':'etat',{})}
async function installer(){if(invite){const i=invite;invite=null;i.prompt();const r=await i.userChoice.catch(()=>null);if(r?.outcome!=='accepted')invite=i;boutons();return}outils.ouvreDlg('installer',{})}
let etatB='';
function boutons(){const groupe=!!(cfg&&lireCode()),i=installee(),cleB=groupe+'|'+i+'|'+!!invite;if(cleB===etatB)return;etatB=cleB;
 // En haut de l'écran tant que l'app n'est pas installée ; dans le panneau quand on est encore en solo
 let h=$('#instal');if(!h){h=document.createElement('button');h.id='instal';h.type='button';h.className='etat';h.textContent='Installer';h.onclick=installer;$('#potes').before(h)}h.hidden=i||!groupe;
 let b=$('#appli');const vieux=$('#inviter');if(!b){b=document.createElement('div');b.id='appli';b.className='ligne';if(vieux)vieux.replaceWith(b);else $('#stats').after(b)}
 b.innerHTML=(groupe?`<button type="button" class="btn" data-a="inviter">${outils.ic('plus')}Inviter mes potes</button>`:'')+(i||groupe?'':'<button type="button" class="btn soleil" data-a="installer">Installer l’app</button>');b.hidden=!b.innerHTML;
 b.onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(a==='inviter')inviter();else if(a==='installer')installer()}}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;if(outils.ic)boutons()});
addEventListener('appinstalled',()=>{invite=null;toast('Escapotes est sur ton téléphone');if(outils.ic)boutons()});

self.NUAGE={cfg,propre,joli,nouveau,
 demarre(o){outils=o;boutons();taux()},
 // Un lien d'invitation arrive dans l'adresse : #bande-XXXX-XXXX-XXXX-XXXX
 lien(){const m=location.hash.match(/^#bande-(.+)$/i);if(!m)return false;const c=propre(m[1]),a=lireCode();history.replaceState(null,'','#monde');if(!cfg||!c){setTimeout(()=>toast('Ce lien d’invitation n’est pas complet'));return false}
  if(!a||a===c||!outils.ouvreDlg){if(a&&a!==c){enCours=c;return false}garder(c);if(outils.ouvreDlg&&a!==c)setTimeout(()=>connecter(c))}else setTimeout(()=>outils.ouvreDlg('rejoindre',{c}));return false},
 ouvre(){const c=cfg&&lireCode();if(c){connecter(c);if(enCours){const n=enCours;enCours=false;setTimeout(()=>outils.ouvreDlg('rejoindre',{c:n}),600)}return}Store.solo();if(cfg)setTimeout(()=>{if(!outils.S?.dlg)outils.ouvreDlg('bienvenue',{})},500)},
 etat:()=>'<h2>Enregistré sur ce téléphone</h2><p>Ta carte et tes voyages sont gardés ici. Le partage avec tes potes n’est pas encore branché sur cette version.</p><div class="fin"><button type="button" class="btn fort" data-ferme>Compris</button></div>',
 fenetres({fin,err,ouvreDlg,fermeDlg}){return{
  bienvenue:{html:()=>`<h2>Avec qui tu pars ?</h2><p>Une bande partage la même carte, les mêmes voyages et les mêmes comptes, en direct.</p><button type="button" class="btn fort" id="bneuve">Créer notre bande</button><label class="champ">Un pote t’a déjà invité ? Colle son lien ou son code<input type="text" id="bcode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label>${fin('Rejoindre')}`,
   init(d){d.querySelector('#bneuve').onclick=()=>{const c=nouveau(),avant=JSON.parse(JSON.stringify(Store.d));fermeDlg();connecter(c);
     // Ce qui était noté en solo passe dans la nouvelle bande
     const f=()=>{if(Store.mode!=='groupe')return;Store.subs.splice(Store.subs.indexOf(f),1);for(const k of COLS)for(const id in avant[k])Store.set(k,id,avant[k][id])};Store.on(f)}},
   ok(d){const c=propre(d.querySelector('#bcode').value);if(!c)return err(d,'Ce code n’est pas bon. Vérifie les 16 lettres et chiffres, ou colle le message entier.');setTimeout(()=>connecter(c))}},
  rejoindre:{html:()=>`<h2>Rejoindre cette bande ?</h2><p>Tu es déjà dans une autre bande. Tu vas la quitter sur ce téléphone. Pour y revenir plus tard, garde son code : <b class="code">${joli(lireCode())}</b></p>${fin('Rejoindre')}`,ok(d,{c}){garder(c);location.reload()}},
  lien:{html:()=>`<h2>Inviter mes potes</h2><p>Envoie ce message dans votre groupe. Il contient le lien, le code et les étapes pour installer l’app.</p><textarea id="bmsg" readonly rows="9" aria-label="Message d’invitation">${message(lireCode())}</textarea><p>Code de la bande<br><b class="code">${joli(lireCode())}</b></p><p class="petit">Toute personne qui a ce message peut voir et modifier votre carte et vos comptes.</p>${fin(navigator.share?'Envoyer':'Copier le message',navigator.share?'<button type="button" class="btn gauche" id="bcop">Copier</button>':'')}`,
   init(d){const b=d.querySelector('#bcop');if(b)b.onclick=()=>this.copie(d)},
   copie(d){const i=d.querySelector('#bmsg');copier(i.value,'Message copié, colle-le dans votre groupe').then(ok=>{if(!ok){i.focus();i.select();err(d,'Copie impossible ici : sélectionne le message à la main.')}})},
   ok(d){if(navigator.share)navigator.share({text:message(lireCode())}).catch(e=>{if(e?.name!=='AbortError')this.copie(d)});else this.copie(d);return false}},
  installer:{html(){const c=cfg&&lireCode(),i=iphone();return`<h2>Installer l’app</h2>${integre()?`<p class="alerte">Tu es dans le navigateur d’une autre app. Ouvre d’abord cette page dans ${i?'Safari':'Chrome'}.</p>`:''}<ol class="etapes">${(i?['Dans Safari, touche le bouton Partager (le carré avec une flèche vers le haut).','Fais défiler et choisis « Sur l’écran d’accueil ».','Touche « Ajouter ». L’icône Escapotes apparaît avec tes autres apps.']:['Dans Chrome, ouvre le menu (les trois points).','Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».','Confirme. L’icône Escapotes apparaît avec tes autres apps.']).map(x=>`<li>${x}</li>`).join('')}</ol>${c&&i?`<p>À la première ouverture, l’app peut te demander le code de votre bande :</p><p><b class="code">${joli(c)}</b></p>`:''}${c&&i?fin('Copier le code'):'<p class="err"></p><div class="fin"><button type="button" class="btn fort" data-ferme>Compris</button></div>'}`},
   ok(d){copier(joli(lireCode()),'Code copié').then(ok=>{if(!ok)err(d,'Copie impossible ici : note le code à la main.')});return false}}}}};
if('serviceWorker'in navigator&&(location.protocol==='https:'||self.FIREBASE_TEST||location.hostname==='localhost')){let avait=!!navigator.serviceWorker.controller,reg=null;const libre=()=>!$('#dlg').open&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!avait){avait=true;return}const f=()=>libre()?location.reload():setTimeout(f,3000);f()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg?.update().catch(()=>{})});
 addEventListener('load',()=>navigator.serviceWorker.register('sw.js').then(r=>{reg=r}).catch(()=>{}))}
})();
