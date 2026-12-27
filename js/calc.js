// Calculs purs : estimation d'un voyage, partage des dépenses, remboursements
const rad=x=>x*Math.PI/180;
function km(a,b,c,d){const h=Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2;return 12742*Math.asin(Math.sqrt(h))}
const CTRY=Object.fromEntries(COUNTRIES.map((r,i)=>[r[0],{cc:r[0],n3:r[1],nom:r[2],cap:r[3],lat:r[4],lon:r[5],cont:r[6],dev:r[7],km2:r[8],off:r[9],lang:r[10],carte:r[11],i}]));
const prixId=(cc,from)=>cc+'-'+from;
// Vol estimé au départ d'une ville : le prix depuis Paris, corrigé par la distance
function volEstime(cc,from){const[,la,lo,home,sup]=DEPARTS[from],c=CTRY[cc],base=PRICES[cc][0];if(home===cc)return 60;if(from==='PAR')return base;const f=d=>70+.075*d,dp=km(48.86,2.35,c.lat,c.lon),d=km(la,lo,c.lat,c.lon);const v=base*f(d)/f(dp);return Math.max(55,v+(base>450?sup:sup*.25))}
// ——— Trajets : voiture et train quand c'est faisable par la terre, avion sinon
const TERRE=new Set('FR BE LU NL DE CH AT IT ES PT AD MC LI SM VA CZ PL SK HU SI HR DK'.split(' ')),RAIL=new Set('FR BE LU NL DE CH AT IT ES MC GB'.split(' '));
const vol0=(d,from)=>{const[,la,lo]=DEPARTS[from];return km(la,lo,d.lat,d.lon)};
// Distance par la route : le vol d'oiseau, plus 30 % (Paris → Praz-sur-Arly : 602 km calculés, 608 en vrai)
const route=(d,from)=>Math.round(vol0(d,from)*1.3);
function trajets(d,from){const home=DEPARTS[from][3],cc=d.cc,g=vol0(d,from),r=g*1.3,meme=home===cc,ile=d.ile||(!meme&&['GB','IE','IS','MT','CY'].includes(cc));if(d.lieu&&g<25)return['voiture'];const l=[];
 if(!d.ile&&!(ile&&cc!=='GB')&&r<=1700&&((RAIL.has(home)&&RAIL.has(cc))||(meme&&['MA','TN','CA'].includes(cc))))l.push('train');
 if(!ile&&r<=1900&&(meme||(TERRE.has(home)&&TERRE.has(cc))))l.push('voiture');
 if(!l.length||ile||g>380||(!d.lieu&&!meme))l.push('avion');return l}
function trajet(d,from,veut){const l=trajets(d,from);if(veut&&l.includes(veut))return veut;const meme=DEPARTS[from][3]===d.cc,g=vol0(d,from),t=k=>l.includes(k);
 if(!d.lieu)return meme&&t('train')?'train':t('avion')?'avion':l[0];
 if(d.type==='ski')return t('voiture')&&g<900?'voiture':t('avion')?'avion':l[0];
 if(meme)return d.type==='ville'&&t('train')?'train':t('voiture')&&g<900?'voiture':t('avion')?'avion':l[0];
 return g>650&&t('avion')?'avion':l[0]}
// Prix d'un vol vers un lieu : celui du pays, ajusté à la distance réelle
function volLieu(d,from){if(!d.lieu)return volEstime(d.cc,from);if(DEPARTS[from][3]===d.cc)return 80+.09*vol0(d,from);const c=CTRY[d.cc],[,la,lo]=DEPARTS[from],f=x=>70+.075*x;return Math.max(50,volEstime(d.cc,from)*f(vol0(d,from))/f(km(la,lo,c.lat,c.lon)))+(d.type==='ski'?50:0)}
// ——— Ski
const SKI_LIT=[.95,1.5,1.1,.9,.7,.7,.75,.8,.7,.7,.8,1.2],SKI_MOIS=new Set([11,0,1,2,3]);
const joursSki=o=>Math.min(Math.max(1,o.nuits)+1,o.ski>0?o.ski:Math.min(6,Math.max(1,o.nuits)));
// Le forfait 6 jours coûte en général le prix de 5 journées ; la location de skis suit la même logique
const auJour=(j,un,six)=>j<=6?Math.min(j*un,six):six+(j-6)*six/6;
const MATOS={routard:[18,80],confort:[25,115],luxe:[40,190]};
// ——— Coût de la vie : une demi-chambre, les repas et les sorties, par jour et par personne
const base=d=>d.p||PRICES[d.cc].slice(1,4);
const vie=(d,style='confort')=>{const[h,r,a]=base(d),m=STYLES[style].m,lit=d.type==='bivouac'?d.nuit:h*m[0]/2;return{lit,repas:r*m[1],place:a*m[2],total:lit+r*m[1]+a*m[2]}};
function estime(k,o,px){const d=DEST(k),[h,r,a]=base(d),m=STYLES[o.style].m,ski=d.type==='ski',s=o.mois>=0?saison(d)[o.mois]:1;const pers=Math.max(1,o.pers),n=Math.max(1,o.nuits);
 const sh=ski?(o.mois>=0?SKI_LIT[o.mois]:1):1+(s-1)*.6,log=d.type==='bivouac'?(o.dort==='hotel'?'hotel':'tente'):o.log||(ski&&pers>2?'loc':'hotel'),tente=log==='tente',tr=trajet(d,o.from,o.tr),modes=trajets(d,o.from),q=px||{};
 const auto=Math.ceil(pers/5),ar=2*route(d,o.from);
 const vol=tr==='voiture'?Math.round((q.auto>0?q.auto:ar*.228)*auto/pers):tr==='train'?(q.train>0?q.train:Math.round((24+.27*vol0(d,o.from))*(o.mois>=0?1+(s-1)*.5:1)/5)*5):q.vol>0?q.vol:Math.round(volLieu(d,o.from)*m[3]*s/5)*5;
 // Location entière : prix de base pour 4, un peu plus par personne en plus
 // Au bivouac, on compte un prix par personne, sans le matériel
 const ch=tente?pers:log==='loc'?1:Math.ceil(pers/2),nuit=tente?(q.tente>0?q.tente:d.nuit):log==='loc'?(q.loc>0?q.loc:Math.max(15,Math.round((d.lo||h*1.05)*(.6+.1*pers)*m[0]*sh))):q.hotel>0?q.hotel:Math.max(8,Math.round(h*m[0]*sh));
 // En location ou sous la tente, on compte des courses et quelques restos. En refuge, les repas y sont pris
 const l={vol,tr,modes,ar,auto,log,nuit,ch,hotel:Math.round(nuit*ch*n/pers),repas:Math.round(r*m[1]*(log==='hotel'||tente&&d.rando?1:.7)),place:Math.round(a*m[2]),forfait:0,matos:0,jours:0};
 if(ski){const j=l.jours=joursSki({...o,nuits:n});l.forfait=Math.round(q.fj>0?q.fj*j:auJour(j,d.f1,d.f6));l.matos=o.matos===false?0:Math.round(q.mj>0?q.mj*j:auJour(j,...MATOS[o.style]))}
 l.tRepas=l.repas*(n+1);l.tPlace=l.place*(n+1);l.total=l.vol+l.hotel+l.tRepas+l.tPlace+l.forfait+l.matos;l.groupe=l.total*pers;return l}
// Budget d'un voyage enregistré (lignes modifiables)
function budget(v){const p=v.plan||{},N=Math.max(1,(v.membres||[]).length),n=Math.max(1,v.nuits||1);const l={vol:+p.vol||0,hotel:(+p.nuit||0)*(+p.ch||0)*n/N,repas:(+p.repas||0)*(n+1),place:(+p.place||0)*(n+1),autre:+p.autre||0,ski:(+p.forfait||0)+(+p.matos||0)};l.total=l.vol+l.hotel+l.repas+l.place+l.autre+l.ski;l.groupe=l.total*N;return l}
// Répartit des centimes selon des parts, au plus juste (la somme tombe toujours pile)
function repartir(cents,parts){const ids=Object.keys(parts).filter(k=>+parts[k]>0).sort(),t=ids.reduce((s,k)=>s+ +parts[k],0);if(!t)return{};const o={};let reste=cents;const fr=ids.map(k=>{const x=cents*parts[k]/t,b=Math.floor(x);o[k]=b;reste-=b;return[k,x-b]}).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1));for(let i=0;i<reste;i++)o[fr[i%fr.length][0]]++;return o}
function soldes(dep,membres){const s=Object.fromEntries(membres.map(m=>[m,0]));for(const d of dep){s[d.par]=(s[d.par]||0)+d.cents;const r=repartir(d.cents,d.parts);for(const k in r)s[k]=(s[k]||0)-r[k]}return s}
// Le moins de virements possible, en soldant à chaque tour le plus gros débiteur
function virements(s){const p=Object.entries(s).filter(([,v])=>v>0).map(([k,v])=>[k,v]),n=Object.entries(s).filter(([,v])=>v<0).map(([k,v])=>[k,-v]);const out=[];
 for(let i=n.length-1;i>=0;i--){const j=p.findIndex(x=>x[1]===n[i][1]);if(j>=0){out.push({de:n[i][0],a:p[j][0],cents:n[i][1]});p.splice(j,1);n.splice(i,1)}}
 while(p.length&&n.length){p.sort((a,b)=>b[1]-a[1]);n.sort((a,b)=>b[1]-a[1]);const m=Math.min(p[0][1],n[0][1]);out.push({de:n[0][0],a:p[0][0],cents:m});p[0][1]-=m;n[0][1]-=m;if(!p[0][1])p.shift();if(!n[0][1])n.shift()}return out}
if(typeof module!=='undefined')module.exports={repartir,soldes,virements,budget,estime,volEstime,vie,trajets};
