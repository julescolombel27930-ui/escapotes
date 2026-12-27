// « Où on part ? » : trouver un pays, une région, une île ou une ville par son nom, et dire où ça se trouve.
// La longue liste (data/endroits.json) vient de Natural Earth, domaine public. Elle se charge à la première recherche.
const Endroits=(()=>{
const CONT_NOMS=[...new Set(COUNTRIES.map(r=>r[6]))];
// Chaque pays dans sa partie du monde
const ZONES={'Europe de l’Ouest':'FR BE LU NL DE AT CH LI MC GB IE','Europe du Nord':'DK SE NO FI IS EE LV LT','Europe du Sud':'ES PT AD IT VA SM MT GR CY','Europe centrale':'PL CZ SK HU SI','Balkans':'HR BA RS ME XK AL MK BG RO','Europe de l’Est':'UA BY MD RU','Caucase':'GE AM AZ','Moyen-Orient':'TR IL PS LB SY JO IQ IR SA YE OM AE QA BH KW','Asie centrale':'KZ KG UZ TM TJ','Asie du Sud':'AF PK IN NP BT BD LK MV','Asie de l’Est':'CN HK MO TW MN KP KR JP','Asie du Sud-Est':'TH VN KH LA MM MY SG ID PH BN TL','Afrique du Nord':'MA DZ TN LY EG','Afrique de l’Ouest':'MR SN GM GW GN SL LR CI ML BF GH TG BJ NE NG CV','Afrique centrale':'CM CF TD CG CD GA GQ ST','Afrique de l’Est':'SD SS ER ET DJ SO KE UG RW BI TZ','Afrique australe':'AO ZM MW MZ ZW BW NA ZA LS SZ','Océan Indien':'MG KM YT RE MU SC','Amérique du Nord':'US CA MX GL','Amérique centrale':'GT BZ HN SV NI CR PA','Caraïbes':'CU JM HT DO PR BS AG KN DM LC VC BB GD TT AW CW GP MQ','Amérique du Sud':'CO VE GY SR GF EC PE BO BR PY UY AR CL','Océanie':'AU NZ','Îles du Pacifique':'PG SB VU FJ NC PF WS TO TV KI NR FM MH PW'};
const zone={};for(const[z,l]of Object.entries(ZONES))for(const c of l.split(' '))zone[c]=z;
// Autres noms de grandes régions que l'on tape souvent
const l=(...z)=>z.flatMap(x=>ZONES[x]?ZONES[x].split(' '):x.split(' '));
const GROUPES={...Object.fromEntries(Object.entries(ZONES).filter(([z])=>!CONT_NOMS.includes(z)).map(([z,x])=>[z,x.split(' ')])),'Océan Indien':l('Océan Indien','MV LK'),'Maghreb':l('MA DZ TN'),'Scandinavie':l('NO SE DK FI IS'),'Pays nordiques':l('NO SE DK FI IS'),'Pays baltes':l('EE LV LT'),'Benelux':l('BE NL LU'),'Antilles':l('Caraïbes'),'Proche-Orient':l('IL PS LB SY JO EG'),'Pays du Golfe':l('AE QA BH KW OM SA'),'Indochine':l('VN LA KH'),'Polynésie':l('PF WS TO TV'),'Corne de l’Afrique':l('ET ER DJ SO'),'Amérique latine':l('MX','Amérique centrale','Amérique du Sud','CU DO'),'Cordillère des Andes':l('CO EC PE BO CL AR'),'Himalaya':l('NP BT IN PK CN'),'Méditerranée':l('ES FR MC IT MT SI HR ME AL GR TR CY LB IL EG LY TN DZ MA'),...Object.fromEntries(CONT_NOMS.map(c=>[c,Object.values(CTRY).filter(x=>x.cont===c).map(x=>x.cc)]))};

// Régions, îles et coins connus. Nom=autres noms | pays | lat | lon | type | région française
const CONNUS=`Toscane|IT|43.4|11.1|region
Vénétie|IT|45.6|11.9|region
Lombardie|IT|45.6|9.8|region
Piémont|IT|45|7.9|region
Ligurie|IT|44.3|8.6|region
Émilie-Romagne|IT|44.5|11.2|region
Ombrie|IT|43|12.5|region
Latium|IT|41.9|12.7|region
Campanie|IT|40.9|14.9|region
Pouilles|IT|41|16.6|region
Calabre|IT|39|16.5|region
Basilicate|IT|40.5|16.1|region
Abruzzes|IT|42.2|13.8|region
Marches|IT|43.4|13.1|region
Frioul-Vénétie Julienne|IT|46.1|13.1|region
Trentin-Haut-Adige|IT|46.4|11.3|region
Vallée d’Aoste|IT|45.74|7.4|region
Dolomites|IT|46.45|11.9|nature
Cinque Terre=Cinq Terres|IT|44.13|9.71|mer
Côte amalfitaine=Amalfi,Positano|IT|40.63|14.6|mer
Capri|IT|40.55|14.24|mer|ile
Lac de Côme|IT|46.02|9.26|nature
Lac de Garde|IT|45.6|10.7|nature
Andalousie|ES|37.4|-4.6|region
Catalogne|ES|41.7|1.6|region
Galice|ES|42.7|-7.9|region
Pays basque espagnol|ES|43.05|-2.6|region
Aragon|ES|41.5|-0.7|region
Navarre|ES|42.7|-1.6|region
Castille-et-León|ES|41.8|-4.8|region
Castille-La Manche|ES|39.5|-3|region
Estrémadure|ES|39.2|-6.1|region
Communauté valencienne|ES|39.5|-0.7|region
Baléares|ES|39.6|2.9|mer|ile
Canaries|ES|28.3|-15.7|mer|ile
Minorque|ES|39.95|4.1|mer|ile
Formentera|ES|38.7|1.46|mer|ile
Grande Canarie|ES|27.96|-15.6|mer|ile
Lanzarote|ES|29.04|-13.63|mer|ile
Fuerteventura|ES|28.4|-14|mer|ile
Costa Brava|ES|41.9|3.15|mer
Costa del Sol|ES|36.6|-4.6|mer
Costa Blanca|ES|38.4|-0.4|mer
Açores|PT|37.78|-25.5|nature|ile
Alentejo|PT|38.3|-7.9|region
Vallée du Douro|PT|41.17|-7.55|nature
Angleterre|GB|52.5|-1.5|region
Écosse|GB|56.8|-4.2|region
Pays de Galles|GB|52.3|-3.7|region
Irlande du Nord|GB|54.6|-6.7|region
Highlands|GB|57.4|-5|nature
Île de Skye|GB|57.3|-6.25|nature
Connemara|IE|53.5|-9.85|nature
Forêt-Noire|DE|48.3|8.2|nature
Bavière|DE|48.9|11.5|region
Flandre|BE|51.05|4.1|region
Wallonie|BE|50.3|4.9|region
Ardennes belges|BE|50.2|5.5|nature
Tyrol|AT|47.2|11.4|region
Valais|CH|46.2|7.6|region
Oberland bernois|CH|46.6|7.9|nature
Îles Lofoten|NO|68.2|13.9|nature|ile
Fjords de Norvège|NO|61.1|6.8|nature
Svalbard=Spitzberg|NO|78.2|15.6|nature|ile
Cap Nord|NO|71.17|25.78|nature
Laponie suédoise|SE|67.6|20|nature
Îles Féroé|DK|62.05|-6.85|nature|ile
Cyclades|GR|37|25.2|mer|ile
Rhodes|GR|36.2|28|mer|ile
Kos|GR|36.85|27.2|mer|ile
Paros|GR|37.07|25.18|mer|ile
Naxos|GR|37.05|25.48|mer|ile
Milos|GR|36.7|24.43|mer|ile
Zante=Zakynthos|GR|37.8|20.8|mer|ile
Céphalonie|GR|38.2|20.57|mer|ile
Péloponnèse|GR|37.5|22.3|region
Îles Ioniennes|GR|38.5|20.6|mer|ile
Météores|GR|39.72|21.63|nature
Dalmatie|HR|43.5|16.5|region
Istrie|HR|45.2|13.9|region
Hvar|HR|43.16|16.6|mer|ile
Lacs de Plitvice|HR|44.88|15.62|nature
Bouches de Kotor|ME|42.47|18.72|mer
Transylvanie|RO|46.3|24|region
Tatras|PL|49.25|19.95|nature
Mazurie|PL|53.85|21.5|nature
Sibérie|RU|60|100|region
Lac Baïkal|RU|53.5|108|nature
Côte turquoise|TR|36.5|29.8|mer
Pamukkale|TR|37.92|29.12|nature
Atlas marocain=Haut Atlas|MA|31.2|-7.9|nature
Sahara marocain|MA|30.5|-5|nature
Kabylie|DZ|36.6|4.5|region
Mer Rouge=Marsa Alam,Charm el-Cheikh|EG|26.6|34|mer
Sinaï|EG|28.6|33.9|nature
Croisière sur le Nil=Louxor,Assouan|EG|25.3|32.7|nature
Casamance|SN|12.8|-15.5|region
Saly|SN|14.44|-17|mer
Masaï Mara|KE|-1.5|35.1|nature
Serengeti|TZ|-2.3|34.8|nature
Kilimandjaro|TZ|-3.07|37.35|nature
Chutes Victoria|ZW|-17.92|25.85|nature
Parc Kruger|ZA|-24|31.5|nature
Route des Jardins|ZA|-34|22.8|nature
Delta de l’Okavango|BW|-19.3|22.8|nature
Nosy Be|MG|-13.3|48.3|mer|ile
Pétra|JO|30.33|35.44|nature
Wadi Rum|JO|29.57|35.42|nature
Mer Morte|JO|31.5|35.55|nature
Rajasthan|IN|26.6|73.8|region
Kerala|IN|10.4|76.4|region
Ladakh|IN|34.2|77.6|nature
Cachemire|IN|34|75|region
Himalaya népalais=Everest,Annapurna|NP|28.3|84.5|nature
Tibet|CN|31.5|88|region
Yunnan|CN|25|101.5|region
Grande Muraille|CN|40.43|116.57|nature
Hokkaido|JP|43.3|142.8|region|ile
Honshu|JP|36.5|138.5|region|ile
Kyushu|JP|32.7|131|region|ile
Shikoku|JP|33.7|133.5|region|ile
Okinawa|JP|26.5|127.9|mer|ile
Mont Fuji|JP|35.36|138.73|nature
Île de Jeju|KR|33.4|126.55|mer|ile
Krabi|TH|8.07|98.9|mer
Koh Phi Phi|TH|7.74|98.77|mer|ile
Koh Phangan|TH|9.74|100.03|mer|ile
Koh Tao|TH|10.1|99.84|mer|ile
Koh Lanta|TH|7.6|99.05|mer|ile
Delta du Mékong|VN|10|105.8|nature
Sapa|VN|22.34|103.84|nature
Hoi An|VN|15.88|108.33|ville
Phu Quoc|VN|10.23|104|mer|ile
Angkor=Siem Reap|KH|13.41|103.87|nature
Java|ID|-7.5|110|region|ile
Sumatra|ID|-0.5|101.5|region|ile
Îles Gili|ID|-8.35|116.05|mer|ile
Île de Komodo|ID|-8.55|119.45|nature|ile
Célèbes=Sulawesi|ID|-2|120.8|region|ile
Bornéo indonésien=Kalimantan|ID|-0.5|114|region|ile
Bornéo malais=Sabah,Sarawak|MY|5.3|117|region|ile
Langkawi|MY|6.35|99.8|mer|ile
Boracay|PH|11.97|121.92|mer|ile
Cebu|PH|10.3|123.9|mer|ile
Siargao|PH|9.85|126.05|mer|ile
Californie|US|36.8|-119.6|region
Floride|US|28.1|-81.6|region
Texas|US|31.4|-99.3|region
Grand Canyon|US|36.1|-112.1|nature
Yellowstone|US|44.6|-110.5|nature
Yosemite|US|37.8|-119.5|nature
Province de Québec|CA|48.5|-72|region
Rocheuses canadiennes|CA|51.4|-116.5|nature
Chutes du Niagara|CA|43.08|-79.08|nature
Yucatán|MX|20.7|-88.9|region
Riviera Maya=Playa del Carmen|MX|20.6|-87.1|mer
Varadero|CU|23.15|-81.25|mer
Patagonie argentine|AR|-47|-70|nature
Terre de Feu|AR|-54.6|-67.6|nature
Chutes d’Iguazú|AR|-25.7|-54.45|nature
Patagonie chilienne=Torres del Paine|CL|-51|-73|nature
Désert d’Atacama|CL|-23.3|-68.3|nature
Île de Pâques|CL|-27.12|-109.35|nature|ile
Amazonie brésilienne|BR|-4|-62|nature
Nordeste|BR|-8.5|-38.5|region
Îles Galápagos|EC|-0.7|-90.5|nature|ile
Machu Picchu|PE|-13.16|-72.55|nature
Amazonie péruvienne|PE|-4.5|-74|nature
Lac Titicaca|PE|-15.8|-69.6|nature
Salar d’Uyuni|BO|-20.2|-67.6|nature
Bora-Bora|PF|-16.5|-151.74|mer|ile
Moorea|PF|-17.53|-149.83|mer|ile
Îles Marquises|PF|-8.9|-140.1|nature|ile
Tasmanie|AU|-42|146.6|region|ile
Grande Barrière de corail|AU|-18.3|147.3|mer
Uluru=Ayers Rock|AU|-25.34|131.03|nature
Île du Sud|NZ|-43.9|170.5|nature|ile
Île du Nord|NZ|-38.8|175.9|nature|ile
Alsace|FR|48.3|7.5|region|GES
Lorraine|FR|48.8|6.3|region|GES
Champagne|FR|49|4|region|GES
Côte d’Azur|FR|43.6|7|mer|PAC
Provence|FR|43.7|5.4|region|PAC
Camargue|FR|43.5|4.5|nature|PAC
Luberon|FR|43.8|5.35|nature|PAC
Calanques|FR|43.21|5.45|mer|PAC
Auvergne|FR|45.6|3.1|region|ARA
Alpes françaises|FR|45.2|6.4|nature|ARA
Beaujolais|FR|46.1|4.6|nature|ARA
Vercors|FR|44.95|5.5|nature|ARA
Bourgogne|FR|47.1|4.4|region|BFC
Franche-Comté|FR|47.1|6.2|region|BFC
Pays basque|FR|43.35|-1.3|region|NAQ
Périgord|FR|45|0.7|nature|NAQ
Limousin|FR|45.8|1.6|region|NAQ
Poitou|FR|46.6|0.1|region|NAQ
Île d’Oléron|FR|45.92|-1.3|mer|NAQ
Pyrénées|FR|42.8|0.3|nature|OCC
Languedoc|FR|43.6|3.4|region|OCC
Roussillon|FR|42.6|2.6|region|OCC
Cévennes|FR|44.2|3.6|nature|OCC
Picardie|FR|49.7|2.8|region|HDF
Baie de Somme|FR|50.22|1.6|mer|HDF
Belle-Île-en-Mer|FR|47.33|-3.2|mer|BRE
Golfe du Morbihan|FR|47.58|-2.83|mer|BRE
Noirmoutier|FR|46.99|-2.25|mer|PDL
Châteaux de la Loire|FR|47.5|1.2|nature|CVL
Sologne|FR|47.5|1.9|nature|CVL`.split('\n').map(x=>{const[n,cc,lat,lon,type,p]=x.split('|'),[nom,a]=n.split('=');return{nom,alias:a?a.split(','):[],cc,lat:+lat,lon:+lon,type,reg:cc==='FR'?p:'',...(p==='ile'?{ile:true}:{}),pop:1}});

// ——— Longue liste : par pays, « nom,lat,lon,région,importance » pour les régions puis les villes
let loin=[],charge=null;
const charger=()=>charge||(charge=fetch('data/endroits.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{const o=[];for(const cc in j)for(const[i,type]of[[0,'region'],[1,'ville']])for(const x of(j[cc][i]||'').split(';')){if(!x)continue;const[nom,lat,lon,reg,pop]=x.split(',');o.push({nom,cc,lat:+lat,lon:+lon,type,reg:reg||'',pop:type==='region'?4:2+(+pop)})}loin=o}).catch(()=>{charge=null}));

// ——— Recherche
const cle=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const PETITS=/^(?:(?:en|au|aux|a|la|le|les|l|ile|iles|region|pays|du|de|des|d) )+/;
// Autres noms courants des pays, puis des lieux déjà dans l'app
const SURNOMS={US:['USA','Amérique'],AE:['EAU'],CD:['RDC','Zaïre'],NL:['Hollande'],GB:['UK','Grande-Bretagne'],MM:['Birmanie','Myanmar'],SZ:['Swaziland'],CZ:['République tchèque','Tchéquie'],MK:['Macédoine'],LK:['Ceylan'],PF:['Polynésie française'],RU:['Fédération de Russie'],TL:['Timor-Leste'],FM:['Micronésie'],DO:['Saint-Domingue'],BY:['Biélorussie']};
const AUTRES={'baie-d-halong':['Baie d’Along'],santorin:['Santorini','Thira'],majorque:['Mallorca','Palma'],'new-york':['NYC'],tahiti:['Papeete'],cuzco:['Cusco'],djerba:['Jerba']};
const cles=new WeakMap(),clesDe=(o,...noms)=>{let k=cles.get(o);if(!k){k=[...new Set(noms.flatMap(n=>{const c=cle(n),s=c.replace(PETITS,'');return s?[c,s]:[c]}))];cles.set(o,k)}return k};
// 0 : le nom exact, 1 : il commence pareil, 2 : un de ses mots commence pareil, 9 : rien
const accord=(ks,q)=>{let r=9;for(const k of ks)r=Math.min(r,k===q?0:k.startsWith(q)?1:(' '+k).includes(' '+q)?2:9);return r};
// Nombre de fautes entre deux mots (lettre en trop, oubliée, changée ou inversée), arrêté au-delà de m
function fautes(a,b,m){if(Math.abs(a.length-b.length)>m)return 9;let p2,p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const c=[i];let mn=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v;mn=Math.min(mn,v)}if(mn>m)return 9;p2=p;p=c}return p[b.length]}
const proche=(ks,q,m,loin)=>{let r=9;for(const k of ks){if(loin&&k[0]!==q[0])continue;for(const x of[k,k.slice(0,q.length),...(loin?[]:k.split(' ').filter(w=>w.length>3))])if(x.length>2)r=Math.min(r,fautes(q,x,m)+(x===k||x.length<q.length?0:.5))}return r};
// Tout ce qui se cherche, du plus connu au moins connu. Un même nom dans un même pays ne sort qu'une fois
function tout(){const o=COUNTRIES.map(r=>({k:r[0],o:CTRY[r[0]],p:0,ks:clesDe(CTRY[r[0]],r[2],...(SURNOMS[r[0]]||[]))}));const vus=new Set();
 const met=(x,k)=>{const ks=x.lieu?clesDe(x,x.nom,...(AUTRES[x.k]||[])):clesDe(x,x.nom,...(x.alias||[])),id=x.cc+ks[ks.length-1];if(vus.has(id))return;vus.add(id);o.push({k,o:x,p:x.pop||1,ks,aussi:x.lieu?[TYPE1[x.type],x.dom,x.reg&&REGIONS[x.reg]].filter(Boolean).map(cle):null})};
 for(const x of tousLieux())met(x,x.k);for(const x of CONNUS)met(x,x);for(const x of loin)met(x,x);return o}
function chercher(t){const q0=cle(t),q=q0.replace(PETITS,'')||q0;if(!q)return{l:[],zones:[]};const T=tout(),n=x=>Math.min(accord(x.ks,q0),accord(x.ks,q),x.aussi&&q.length>2?(' '+x.aussi[0]+' ').includes(` ${q} `)?.5:accord(x.aussi,q)<3?1.5:9:9);
 let zones=q.length>2?Object.entries(GROUPES).map(z=>[z,accord(clesDe(z[1],z[0]),q0)]).filter(z=>z[1]<2).sort((a,b)=>a[1]-b[1]):[];zones=zones.slice(0,zones[0]?.[1]===0?1:3).map(z=>z[0]);
 let l=T.map(x=>[x,n(x)]).filter(x=>x[1]<9&&(q.length>1||(x[0].p<2&&x[1]<2))).sort((a,b)=>a[1]-b[1]||a[0].p-b[0].p||a[0].o.nom.length-b[0].o.nom.length),flou=false;
 // Rien trouvé : on accepte une ou deux fautes de frappe
 if(!l.length&&!zones.length&&q.length>3){const m=q.length>7?2:1;flou=true;l=T.map(x=>[x,proche(x.ks,q,m,x.p>1)]).filter(x=>x[1]<=(x[0].p>1?m:m+.5)).sort((a,b)=>a[1]-b[1]||a[0].p-b[0].p).slice(0,5)}
 return{l:l.slice(0,30).map(x=>x[0].k),zones,flou,pays:!zones.length&&l[0]&&typeof l[0][0].k==='string'&&CTRY[l[0][0].k]&&(flou||l[0][1]===0||l.filter(x=>!x[0].p).length===1)?l[0][0].k:null}}
// Les coins connus d'un pays, complétés par ses plus grandes villes
function coinsDe(cc,n=16){const T=tout().filter(x=>x.p>0&&x.o.cc===cc&&x.o.type!=='ski'),c=T.filter(x=>x.p<2);return[...c,...(c.length<6?T.filter(x=>x.p>=2&&x.o.type==='ville').sort((a,b)=>a.p-b.p).slice(0,8-c.length):[])].slice(0,n).map(x=>x.k)}

// ——— Dire où c'est
const loinDe=(d,from)=>{const v=DEPARTS[from][0],g=vol0(d,from),r=g<100?Math.round(g/10)*10:g<2000?Math.round(g/50)*50:Math.round(g/100)*100,de=/^[AEIOUYÉÈÎ]/.test(v)?'d’':'de ';return g<30?`tout près ${de}${v}`:`à environ ${r.toLocaleString('fr-FR')} km ${de}${v}`};
// Petit globe tourné vers l'endroit : le pays en bleu, assez près pour le voir et assez loin pour reconnaître le continent. Épingle pour un lieu ou un petit pays
function globe(cv,d,W,bleu){const n=cv.clientWidth||132,r=Math.min(devicePixelRatio||1,3);cv.width=cv.height=n*r;const c=cv.getContext('2d'),S=W.hi||W.lo,k=W.colors,p=CTRY[d.cc];if(!S.f||!k)return false;
 const z=Math.max(1,Math.min(2.3,5.6-.72*Math.log10(Math.max(1,p.km2)))),R=n/2-1.5,P=d3.geoOrthographic().rotate([-d.lon,-d.lat*(z>1.4?1:.85)]).scale(R*z).translate([n/2,n/2]).clipAngle(90).precision(.5),path=d3.geoPath(P,c),f=S.f.filter(x=>x.cc===d.cc);
 c.scale(r,r);c.beginPath();c.arc(n/2,n/2,R,0,7);c.clip();c.fillStyle=k.sea2;c.fillRect(0,0,n,n);c.fillStyle=k.land;c.beginPath();for(const x of S.f)if(x.cc!==d.cc)path(x);c.fill();c.strokeStyle=k.edge;c.lineWidth=.5;c.beginPath();path(S.mesh);c.stroke();
 c.fillStyle=bleu;c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();for(const x of f)path(x);c.fill();c.stroke();
 if(d===p&&f.length&&p.km2>9000)return true;
 const[x,y]=P([d.lon,d.lat]);c.fillStyle='#ffcc2e';c.strokeStyle='#07272e';c.lineWidth=1.6;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-2.5,y-5,x-7,y-7.5,x-7,y-13);c.arc(x,y-13,7,Math.PI,0);c.bezierCurveTo(x+7,y-7.5,x+2.5,y-5,x,y);c.fill();c.stroke();c.fillStyle='#07272e';c.beginPath();c.arc(x,y-13,2.3,0,7);c.fill();return true}
return{charger,chercher,coinsDe,zone,loinDe,globe,GROUPES,CONNUS,get total(){return loin.length}}})();
