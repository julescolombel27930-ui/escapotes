// L'app installée sur le téléphone : base partagée (Firebase Firestore), lien d'invitation, installation, taux du jour.
// Un groupe de potes (« bande » dans la base) a un code secret, sa seule clé : qui l'a voit et modifie tout, qui ne l'a pas ne voit rien.
// Un téléphone peut être dans plusieurs groupes : la liste des codes reste sur le téléphone, un seul groupe est ouvert à la fois.
(()=>{
const CLE='escapotes-bande',CLES='escapotes-bandes',MOI='escapotes-moi',PROFIL='escapotes-profil',ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789',COLS=['membres','voyages','depenses','prix','lieux'];
const $=s=>document.querySelector(s),cfg=self.FIREBASE&&self.FIREBASE.apiKey&&self.FIREBASE.projectId?self.FIREBASE:null;
let outils={},fs=null,invite=null,enCours=false,courant='',minuteur=0;
// Le code est gardé deux fois : certains iPhone recopient les cookies de Safari vers l'app installée, pas le reste
const lireCode=()=>{let c='';try{c=localStorage.getItem(CLE)||''}catch{}if(!c)c=(document.cookie.match(/(?:^|; )bande=([A-Z0-9]{16})/)||[])[1]||'';return propre(c)};
const cookie=(n,v)=>{document.cookie=n+'='+v+';max-age=31536000;path='+location.pathname.replace(/[^/]*$/,'')+';samesite=lax'+(location.protocol==='https:'?';secure':'')};
const garder=c=>{try{localStorage.setItem(CLE,c)}catch{}cookie('bande',c)};
const lis=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}},ecris=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
// Mes groupes : c = code, moi = qui je suis dedans, nom et gens = pour afficher la liste sans rien charger
const liste=()=>{const v=lis(CLES,[]),l=(Array.isArray(v)?v:[]).filter(x=>x&&x.c&&propre(x.c)===x.c);if(l.length)return l;
 // Premier passage : le groupe d'avant, et ceux que l'iPhone a recopiés de Safari
 const a=lireCode(),autres=((document.cookie.match(/(?:^|; )bandes=([A-Z0-9.]+)/)||[])[1]||'').split('.');for(const x of[a,...autres]){const c=propre(x);if(c&&!l.some(y=>y.c===c))l.push({c})}if(a)l[0].moi=lis(MOI,{})?.id||null;return l};
const garderListe=l=>{ecris(CLES,l);cookie('bandes',l.map(x=>x.c).join('.'))};
const fiche=c=>liste().find(x=>x.c===c);
const nomDe=x=>x?.nom||(x?.gens?.length?x.gens.slice(0,3).map(g=>g[0]).join(', ')+(x.gens.length>3?` et ${x.gens.length-3} autre${x.gens.length>4?'s':''}`:''):x?.c?'Groupe '+x.c.slice(0,4):'Mon groupe');
const propre=t=>{const s=String(t||'').toUpperCase(),nu=x=>x.replace(/[\s-]/g,''),bon=m=>m.length===16&&[...m].every(x=>ALPHA.includes(x))&&cle(m)===m[15],apres=s.split('BANDE-').slice(1).map(x=>nu(x).slice(0,16));return[...apres,nu(s),...(s.match(/\b[A-Z2-9]{4}(?:[\s-]?[A-Z2-9]{4}){3}\b/g)||[]).map(nu)].find(bon)||''};
// Le 16e signe vérifie les autres : une faute de frappe est vue tout de suite au lieu d'ouvrir un groupe vide
const cle=c=>{let n=0;for(let i=0;i<15;i++)n=(n*7+ALPHA.indexOf(c[i])+1)%31;return ALPHA[n]};
const joli=c=>c.match(/.{4}/g).join('-');
// 15 signes tirés au hasard parmi 31, plus la vérification : impossible à deviner
const nouveau=()=>{let c='';while(c.length<15)for(const x of crypto.getRandomValues(new Uint8Array(24)))if(x<248&&c.length<15)c+=ALPHA[x%31];return c+cle(c)};
const ici=()=>courant||lireCode();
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
 doc:p=>{const[c,id]=p.split('/'),x=r.collection(c).doc(id);return{set:async v=>envoie(x.set(net(v))),update:async v=>{const o=plein(net(v));if(!Object.keys(o).length)return;envoie(x.set(o,{merge:true}));if(c==='membres'&&id===outils.S?.moi)suivre(code,o)},delete:async()=>envoie(x.delete())}}}};
// Mes pays et mes envies me suivent : ce que je change dans un groupe est noté dans mes autres groupes. Un lieu ajouté à la main reste dans le sien
function suivre(code,v){const a=[];for(const k of['vu','env'])for(const cc in v[k]||{})if(Object.hasOwn(CTRY,cc)||Object.hasOwn(LIEU,cc))a.push(new firebase.firestore.FieldPath(k,cc),v[k][cc]);
 // « update » ne crée rien : si mon prénom a été effacé là-bas, il ne se passe rien
 if(a.length)for(const g of liste())if(g.c!==code&&g.moi)base().collection('bandes').doc(g.c).collection('membres').doc(g.moi).update(...a).catch(()=>{})}
const vrais=o=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>v&&(Object.hasOwn(CTRY,k)||Object.hasOwn(LIEU,k))));
// Ce qu'on retient du groupe ouvert : son nom, ses membres et mon profil, pour la liste et pour les prochains groupes
let tn=0;const noter=()=>{clearTimeout(tn);if(Store.mode!=='groupe'||!courant)return;const l=liste(),x=l.find(y=>y.c===courant),av0=JSON.stringify(l),D=Store.d;if(!x)return;
 x.nom=typeof D.prix._bande?.nom==='string'?D.prix._bande.nom.slice(0,40):'';x.gens=Object.values(D.membres).filter(m=>m?.nom&&!m.off).sort((a,b)=>(a.o||0)-(b.o||0)).slice(0,20).map(m=>[String(m.nom),m.c|0]);x.n=Object.keys(D.voyages).length;if(JSON.stringify(l)!==av0||!localStorage.getItem(CLES))garderListe(l);
 const m=D.membres[outils.S?.moi];if(m?.nom&&!m.off)ecris(PROFIL,{nom:m.nom,c:m.c|0,vu:vrais(m.vu),env:vrais(m.env)})};
// Rend ce groupe courant dans la mémoire du téléphone
function passe(c,moi){const l=liste();let x=l.find(y=>y.c===c);if(!x)l.push(x={c});if(moi!==undefined)x.moi=moi;garder(c);garderListe(l);ecris(MOI,{id:x.moi||null});return x}
function connecter(code,moi){noter();const change=code!==courant,x=passe(code,moi);courant=code;clearTimeout(minuteur);outils.arrive?.(x.moi||null,change);Store.mode='attente';Store.late=false;for(const k of COLS)Store.d[k]={};Store.write=true;Store.emit();minuteur=setTimeout(()=>{Store.late=true;Store.emit()},10000);Store.brancher(adaptateur(code),minuteur);boutons()}
// Une seule fois, quand ce groupe est chargé ; rien si on est passé à un autre entre-temps
const quandLa=(c,f)=>{const g=()=>{if(courant===c&&Store.mode!=='groupe')return;const i=Store.subs.indexOf(g);if(i<0)return;Store.subs.splice(i,1);if(courant===c)f()};Store.on(g);g()};
function changer(c){if(outils.S?.dlg)outils.fermeDlg();if(c===courant)return;connecter(c);quandLa(c,()=>setTimeout(()=>{if(courant!==c)return;noter();toast(`Te voilà dans « ${nomDe(fiche(c))} »`)}))}
function creer(nom){const seul=Store.mode==='solo',avant=net(Store.d),p=lis(PROFIL,null),c=nouveau();connecter(c,seul?outils.S.moi:null);
 // Tout de suite, avant que l'app ne cherche mon prénom dans ce groupe encore vide
 quandLa(c,()=>{if(nom)Store.set('prix','_bande',{nom});
  // Ce qui était noté en solo passe dans le groupe. Un groupe de plus démarre vide, avec seulement mon profil
  if(seul)for(const k of COLS)for(const id in avant[k])Store.set(k,id,avant[k][id]);
  else if(p?.nom){const id=Store.id();Store.set('membres',id,{nom:p.nom,c:p.c|0,o:Date.now(),vu:p.vu||{},env:p.env||{}});outils.jeSuis(id)}
  setTimeout(()=>{if(courant!==c)return;noter();if(!seul&&p?.nom&&!outils.S.dlg)outils.ouvreDlg('lien',{neuf:true})})})}

// Taux de change du jour, une fois par jour. Sans réseau, ceux de l'app restent en place
async function taux(){const mets=x=>{for(const d in TAUX){const v=x.t[d];if(d!=='EUR'&&typeof v==='number'&&v>0)TAUX[d]=v}TAUX_LE=x.le;Store.emit()};let vieux=null;try{vieux=JSON.parse(localStorage.getItem('escapotes-taux')||'null')}catch{}if(vieux?.t&&vieux.le>TAUX_LE)mets(vieux);
 if(vieux?.vu===new Date().toDateString())return;try{const r=await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json');if(!r.ok)return;const j=await r.json();if(!j?.eur||!/^\d{4}-\d\d-\d\d$/.test(j.date||''))return;const t={};for(const d in TAUX){const v=j.eur[d.toLowerCase()];if(typeof v==='number'&&v>0&&v<TAUX[d]*20&&v>TAUX[d]/20)t[d]=+v.toPrecision(4)}const x={t,le:j.date,vu:new Date().toDateString()};mets(x);localStorage.setItem('escapotes-taux',JSON.stringify(x))}catch{}}

async function copier(t,m){try{await navigator.clipboard.writeText(t);toast(m);return true}catch{return false}}
const message=c=>`Rejoins ${fiche(c)?.nom?`« ${fiche(c).nom} »`:'notre groupe'} sur Escapotes !

1. Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) :
${lienDe(c)}
2. Touche « Je ne suis pas dans la liste » et mets ton prénom.
3. Touche « Installer » en haut pour avoir l’icône sur ton téléphone.

Tu as déjà l’app ? Touche le nom de ton groupe, puis « Rejoindre avec un code », et colle ce message.

Code : ${joli(c)}`;
function inviter(){outils.ouvreDlg(ici()?'lien':cfg?'bienvenue':'etat',{})}
async function installer(){if(invite){const i=invite;invite=null;i.prompt();const r=await i.userChoice.catch(()=>null);if(r?.outcome!=='accepted')invite=i;boutons();return}outils.ouvreDlg('installer',{})}
let etatB='';
function boutons(){const groupe=!!(cfg&&ici()),i=installee(),cleB=groupe+'|'+i+'|'+!!invite;if(cleB===etatB)return;etatB=cleB;
 // En haut de l'écran tant que l'app n'est pas installée ; dans le panneau quand on est encore en solo
 let h=$('#instal');if(!h){h=document.createElement('button');h.id='instal';h.type='button';h.className='etat';h.textContent='Installer';h.onclick=installer;$('#potes').before(h)}h.hidden=i||!groupe;
 let b=$('#appli');const vieux=$('#inviter');if(!b){b=document.createElement('div');b.id='appli';b.className='ligne';if(vieux)vieux.replaceWith(b);else $('#stats').after(b)}
 b.innerHTML=(groupe?`<button type="button" class="btn" data-a="inviter">${outils.ic('plus')}Inviter mes potes</button>`:'')+(i||groupe?'':'<button type="button" class="btn soleil" data-a="installer">Installer l’app</button>');b.hidden=!b.innerHTML;
 b.onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(a==='inviter')inviter();else if(a==='installer')installer()}}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;if(outils.ic)boutons()});
addEventListener('appinstalled',()=>{invite=null;toast('Escapotes est sur ton téléphone');if(outils.ic)boutons()});

self.NUAGE={cfg,propre,joli,nouveau,nomDe,mes:liste,code:()=>courant,
 // Le nom affiché dans les pages : celui de la base dès qu'elle a répondu, sinon le dernier connu
 nom:()=>courant?nomDe(fiche(courant)):'',
 moi(id){if(!courant)return;const l=liste(),x=l.find(y=>y.c===courant);if(x&&x.moi!==id){x.moi=id;garderListe(l)}},
 profil:()=>liste().length?lis(PROFIL,null):null,
 renomme(nom){const v=nom.trim().slice(0,40);if(v!==(Store.d.prix._bande?.nom||'')&&Store.set('prix','_bande',{nom:v}))noter()},
 demarre(o){outils=o;boutons();taux();Store.on(()=>{clearTimeout(tn);tn=setTimeout(()=>{const av0=this.nom();noter();if(this.nom()!==av0)Store.emit()},250)})},
 // Un lien d'invitation arrive dans l'adresse : #bande-XXXX-XXXX-XXXX-XXXX
 lien(){const m=location.hash.match(/^#bande-(.+)$/i);if(!m)return false;const c=propre(m[1]),a=ici();history.replaceState(null,'','#monde');if(!cfg||!c){setTimeout(()=>toast('Ce lien d’invitation n’est pas complet'));return false}
  // Déjà dans ce groupe : on l'ouvre. Dans un autre : on demande avant de l'ajouter
  if(a===c&&courant)return false;if(!a||fiche(c)){if(outils.ouvreDlg)setTimeout(()=>changer(c));else passe(c);return false}if(outils.ouvreDlg)setTimeout(()=>outils.ouvreDlg('rejoindre',{c}));else enCours=c;return false},
 ouvre(){const c=cfg&&lireCode();if(c){connecter(c);if(enCours){const n=enCours;enCours=false;setTimeout(()=>outils.ouvreDlg('rejoindre',{c:n}),600)}return}Store.solo();if(cfg)setTimeout(()=>{if(!outils.S?.dlg)outils.ouvreDlg('bienvenue',{})},500)},
 etat:()=>'<h2>Enregistré sur ce téléphone</h2><p>Ta carte et tes voyages sont gardés ici. Le partage avec tes potes n’est pas encore branché sur cette version.</p><div class="fin"><button type="button" class="btn fort" data-ferme>Compris</button></div>',
 fenetres({fin,err,ouvreDlg}){const entre=d=>{const c=propre(d.querySelector('#bcode').value);if(!c)return err(d,'Ce code n’est pas bon. Vérifie les 16 lettres et chiffres, ou colle le message entier.');setTimeout(()=>changer(c))};return{
  bienvenue:{html:()=>`<h2>Avec qui tu pars ?</h2><p>Un groupe partage la même carte, les mêmes voyages et les mêmes comptes, en direct. Tu pourras en avoir plusieurs.</p><button type="button" class="btn fort" id="bneuve">Créer notre groupe</button><label class="champ">Un pote t’a déjà invité ? Colle son lien ou son code<input type="text" id="bcode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label>${fin('Rejoindre')}`,
   init(d){d.querySelector('#bneuve').onclick=()=>ouvreDlg('neuf',{})},ok:d=>entre(d)},
  // Tous mes groupes. Toucher un groupe l'ouvre
  groupes:{html(){noter();const l=liste();return`<h2>Mes groupes</h2><p>Chaque groupe a sa carte, ses voyages et ses comptes. Tes pays te suivent partout.</p><div class="mesgr">${l.map(x=>`<button type="button" class="gr" data-g="${x.c}"${x.c===courant?' aria-current="true"':''}><span class="tas">${(x.gens||[]).slice(0,3).map(g=>outils.pastille(g[0],g[1])).join('')||'<span class="av" style="background:var(--soleil)">?</span>'}</span><span><b>${esc(nomDe(x))}</b><small>${[x.nom&&x.gens?.length?x.gens.slice(0,4).map(g=>esc(g[0])).join(', ')+(x.gens.length>4?'…':''):x.gens?.length?x.gens.length+(x.gens.length>1?' personnes':' personne'):'',x.n?x.n+(x.n>1?' voyages':' voyage'):''].filter(Boolean).join(' · ')||'Touche pour ouvrir'}</small></span>${x.c===courant?`<i>${outils.ic('ok')}</i>`:''}</button>`).join('')}</div><button type="button" class="btn fort" id="gneuf">${outils.ic('plus')}Créer un groupe</button><button type="button" class="btn" id="gcode">Rejoindre avec un code</button><div class="fin"><button type="button" class="btn" data-ferme>Fermer</button></div>`},
   init(d){for(const b of d.querySelectorAll('[data-g]'))b.onclick=()=>changer(b.dataset.g);d.querySelector('#gneuf').onclick=()=>ouvreDlg('neuf',{});d.querySelector('#gcode').onclick=()=>ouvreDlg('code',{})},ok(){}},
  neuf:{html:()=>`<h2>Nouveau groupe</h2><label class="champ">Son nom<input type="text" id="gnom" maxlength="40" autocomplete="off" placeholder="Ex. Le ski, Les cousins, Été 2027"></label><p>${courant?'Il démarre vide : sa carte, ses voyages et ses comptes sont à part. Tes autres groupes ne le voient pas.':'Tu pourras le changer plus tard.'}</p>${fin('Créer le groupe')}`,
   ok(d){const n=d.querySelector('#gnom').value.trim();if(!n&&courant){d.querySelector('#gnom').focus();return err(d,'Donne-lui un nom pour le reconnaître.')}setTimeout(()=>creer(n))},init(d){d.querySelector('#gnom').oninput=()=>err(d,'')}},
  code:{html:()=>`<h2>Rejoindre un groupe</h2><label class="champ">Colle le lien, le code ou le message reçu<input type="text" id="bcode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label><p>Tes autres groupes restent dans l’app.</p>${fin('Rejoindre')}`,ok:d=>entre(d)},
  rejoindre:{html:()=>`<h2>Rejoindre ce groupe ?</h2><p>Il s’ajoute à tes groupes. Pour passer de l’un à l’autre, touche le nom du groupe au-dessus de tes voyages.</p>${fin('Rejoindre')}`,ok(d,{c}){setTimeout(()=>changer(c))}},
  quitter:{html:()=>`<h2>Quitter « ${esc(nomDe(fiche(courant)))} » ?</h2><p>Il disparaît de ton téléphone. Tes potes gardent tout, avec ton prénom et vos comptes.</p><p>Pour y revenir un jour, garde son code :<br><b class="code">${joli(ici())}</b></p>${fin('Quitter')}`,
   ok(){const l=liste().filter(x=>x.c!==courant);if(!l.length)return;setTimeout(()=>{changer(l[0].c);garderListe(liste().filter(x=>l.some(y=>y.c===x.c)))})}},
  lien:{html:a=>`<h2>${a?.neuf?'C’est prêt, invite tes potes':'Inviter mes potes'}</h2><p>Envoie ce message dans votre conversation. Il contient le lien, le code et les étapes pour installer l’app.</p><textarea id="bmsg" readonly rows="9" aria-label="Message d’invitation">${esc(message(ici()))}</textarea><p>Code du groupe<br><b class="code">${joli(ici())}</b></p><p class="petit">Toute personne qui a ce message peut voir et modifier votre carte et vos comptes.</p>${fin(navigator.share?'Envoyer':'Copier le message',navigator.share?'<button type="button" class="btn gauche" id="bcop">Copier</button>':'')}`,
   init(d){const b=d.querySelector('#bcop');if(b)b.onclick=()=>this.copie(d)},
   copie(d){const i=d.querySelector('#bmsg');copier(i.value,'Message copié, colle-le dans votre conversation').then(ok=>{if(!ok){i.focus();i.select();err(d,'Copie impossible ici : sélectionne le message à la main.')}})},
   ok(d){if(navigator.share)navigator.share({text:message(ici())}).catch(e=>{if(e?.name!=='AbortError')this.copie(d)});else this.copie(d);return false}},
  installer:{html(){const c=cfg&&ici(),i=iphone();return`<h2>Installer l’app</h2>${integre()?`<p class="alerte">Tu es dans le navigateur d’une autre app. Ouvre d’abord cette page dans ${i?'Safari':'Chrome'}.</p>`:''}<ol class="etapes">${(i?['Dans Safari, touche le bouton Partager (le carré avec une flèche vers le haut).','Fais défiler et choisis « Sur l’écran d’accueil ».','Touche « Ajouter ». L’icône Escapotes apparaît avec tes autres apps.']:['Dans Chrome, ouvre le menu (les trois points).','Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».','Confirme. L’icône Escapotes apparaît avec tes autres apps.']).map(x=>`<li>${x}</li>`).join('')}</ol>${c&&i?`<p>À la première ouverture, l’app peut te demander le code de votre groupe :</p><p><b class="code">${joli(c)}</b></p>`:''}${c&&i?fin('Copier le code'):'<p class="err"></p><div class="fin"><button type="button" class="btn fort" data-ferme>Compris</button></div>'}`},
   ok(d){copier(joli(ici()),'Code copié').then(ok=>{if(!ok)err(d,'Copie impossible ici : note le code à la main.')});return false}}}}};
if('serviceWorker'in navigator&&(location.protocol==='https:'||self.FIREBASE_TEST||location.hostname==='localhost')){let avait=!!navigator.serviceWorker.controller,reg=null;const libre=()=>!$('#dlg').open&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!avait){avait=true;return}const f=()=>libre()?location.reload():setTimeout(f,3000);f()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg?.update().catch(()=>{})});
 addEventListener('load',()=>navigator.serviceWorker.register('sw.js').then(r=>{reg=r}).catch(()=>{}))}
})();
