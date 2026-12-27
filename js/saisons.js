// Quand partir : la meilleure période (météo) et la moins chère (vol + hôtel) pour chaque destination.
// Ce sont des repères habituels, saisis à la main le 27 décembre 2026 : grandes tendances des comparateurs de vols au départ de Paris
// et saisons touristiques de chaque région. Ce ne sont PAS des prix en direct.
// Chaque courbe donne, de janvier à décembre, le prix par rapport à la moyenne. Le budget de l'app s'en sert aussi : les deux disent donc la même chose.
const COURBES={
 nord:[[.87,.89,.94,1.05,1.02,1.1,1.3,1.35,1.02,.97,.88,1.15],'c’est la saison froide, avec des jours plus courts'],
 alpes:[[1.05,1.15,1,.89,.88,1,1.15,1.2,.97,.93,.86,1.2],'entre le ski et l’été, une partie des hôtels et des remontées ferme'],
 japon:[[.88,.86,.96,1.12,1,.93,1.15,1.2,1,1.03,.94,1.12],'c’est l’hiver'],
 chine:[[.95,.96,.89,1.03,1,1,1.22,1.25,1.02,1.08,.88,1.08],''],
 asie:[[1.1,1.02,.98,1.02,.88,.9,1.12,1.15,.87,.94,.97,1.25],'il fait très chaud ou il pleut souvent'],
 bali:[[.96,.95,.96,1,.88,1,1.25,1.3,1,.97,.9,1.2],'en novembre, les pluies commencent'],
 golfe:[[1.12,1.1,1.05,1.05,.9,.88,.97,1.02,.88,.98,.96,1.25],'il fait très chaud, autour de 40 °C'],
 cyclones:[[1.08,1.1,.98,1.02,.9,.9,1.15,1.18,.87,.89,.95,1.3],'il pleut plus, et c’est la saison des cyclones de juin à novembre'],
 pluie:[[1.1,1.06,.98,1.02,.9,.9,1.15,1.18,.87,.89,.95,1.25],'il pleut plus souvent'],
 austral:[[1.05,1,.97,.95,.87,.89,1.12,1.15,.98,1,1,1.25],'c’est l’automne et le début de l’hiver là-bas'],
 andes:[[.95,.89,.87,.98,.96,1.05,1.25,1.3,1.05,1.02,.9,1.15],'c’est la saison des pluies'],
 iles:[[1.02,.95,.88,1.02,.88,.9,1.15,1.2,.98,1.1,1.02,1.25],'en mars, il peut encore beaucoup pleuvoir'],
 safari:[[.97,.95,.93,.88,.86,1,1.22,1.28,1.02,.98,.89,1.15],'c’est la saison des pluies'],
 ouest:[[.96,.94,.87,.98,.94,1,1.25,1.25,.98,.89,.94,1.25],''],
 laponie:[[1.15,1.15,1.1,.9,.86,.97,1.02,1.02,.89,.89,.95,1.3],'il n’y a souvent plus de neige, ou pas encore'],
 canaries:[[1.03,1.05,1.02,1.05,.88,.9,1.1,1.2,.96,1.02,.89,1.2],'']
};
const COURBE={};for(const[k,l]of Object.entries({
 nord:'FR BE LU NL DE MC GB IE DK SE NO FI IS EE LV LT ES PT IT VA SM MT GR CY PL CZ SK HU SI HR BA RS ME XK AL MK BG RO UA BY MD RU TR GE AM AZ MA DZ TN US CA GL IL PS LB SY JO IR KZ KG TJ UZ TM AF MN',
 alpes:'AT CH LI AD',japon:'JP KR',chine:'CN HK MO TW KP',asie:'TH KH LA MM VN MY SG BN PH IN BD LK NP BT PK MV PW FM MH',bali:'ID TL',golfe:'AE QA BH KW OM SA YE IQ EG LY',
 cyclones:'AG BS BB BZ CU DM DO GD GP HT JM KN LC MQ MX PR VC',pluie:'AW CW TT CR PA NI HN SV GT CO VE GY SR GF',austral:'AU NZ ZA LS SZ AR CL UY PY BR',
 andes:'PE BO EC ZM ZW BW NA MZ MW MG KM FJ PF NC VU WS TO TV SB PG KI NR',iles:'MU RE SC YT',safari:'KE TZ UG RW BI SS',
 ouest:'SN CV GM GN GW SL LR CI GH TG BJ BF ML NE NG MR CM GA CG CD GQ AO ST CF TD SD ET ER DJ SO'}))for(const c of l.split(' '))COURBE[c]=k;
// Coins où le pays entier ne donne pas la bonne réponse : [pays, est-ce ici ?, meilleure période, courbe]
const COINS=[
 ['US',d=>d.lat<31&&d.lon>-88,'nov.–avr.','cyclones'],['US',d=>d.lon<-150&&d.lat<24,'avr.–juin, sept.–oct.','canaries'],['US',d=>d.lat>55,'juin–août','nord'],
 ['ES',d=>d.lat<30,'oct.–mai','canaries'],['PT',d=>d.lon<-22,'juin–sept.','nord'],['PT',d=>d.lon<-15,'avr.–oct.','nord'],
 ['FI',d=>d.lat>65,'déc.–mars','laponie'],['FI',()=>true,'mai–sept.','nord'],['SE',d=>d.lat>65.5,'déc.–mars','laponie'],
 ['TH',d=>d.lat>9&&d.lat<10.4&&d.lon>99.6&&d.lon<100.4,'janv.–août','asie'],['MY',d=>d.lat>5&&d.lon<101,'nov.–avr.','asie'],
 ['VN',d=>d.lat>19,'mars–avr., oct.–nov.','asie'],['VN',d=>d.lat>12,'févr.–août','asie'],['VN',()=>true,'déc.–avr.','asie'],
 ['IN',d=>d.lat>32,'juin–sept.','asie'],['LK',d=>d.lon>81.2,'mai–sept.','asie'],['CN',d=>d.lat<20.6&&d.lon<112,'nov.–mars','chine'],
 ['AU',d=>d.lat>-20,'mai–oct.','andes'],['AU',d=>d.lat>-28&&d.lon<142&&d.lon>120,'mai–sept.','andes'],['AU',d=>d.lat<-39,'déc.–mars','austral'],
 ['ZA',d=>d.lat<-32,'nov.–mars','austral'],['EC',d=>d.lon<-88,'janv.–mai','andes'],['BR',d=>d.lat>-9&&d.lon<-54,'juin–nov.','austral'],
 ['IT',d=>d.type==='mer','mai–sept.','nord'],['TR',d=>d.type==='mer','mai–oct.','nord']];
const coin=d=>CTRY[d.cc]===d?null:COINS.find(([c,ici])=>c===d.cc&&ici(d));
const courbe=d=>COURBES[coin(d)?.[3]||COURBE[d.cc]];
// Prix de chaque mois par rapport à la moyenne de l'année
const saison=d=>courbe(d)[0];
const MOIS3=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
// « mars–mai, oct.–nov. » → numéros des mois, et l'inverse
const lisMois=t=>[...new Set(t.split(', ').flatMap(p=>{const[a,b=a]=p.split('–').map(x=>MOIS3.indexOf(x)),l=[];for(let i=a;;i=(i+1)%12){l.push(i);if(i===b||l.length>11)break}return l}))];
const ditMois=l=>{const s=new Set(l);if(s.size>11)return'toute l’année';return[...s].filter(i=>!s.has((i+11)%12)).sort((a,b)=>a-b).map(a=>{let b=a;while(s.has((b+1)%12))b=(b+1)%12;return a===b?MOIS3[a]:MOIS3[a]+'–'+MOIS3[b]}).join(', ')};
// Les mois au plus bas, à 4,5 % près. Au ski, seulement quand les pistes sont ouvertes
function periode(d){
 if(d.type==='ski'){const sud=d.lat<0,m=i=>sud?(i+6)%12:i;return{bien:(sud?[6,7,8]:[0,1,2]),moins:[0,3].map(m),note:sud?'':'hors vacances scolaires ; en avril, la neige peut manquer en bas des pistes'}}
 // Bivouac : les mois propres au spot, et le moins cher parmi ceux-là
 if(d.type==='bivouac'){const s=saison(d),bien=lisMois(d.mois),min=Math.min(...bien.map(i=>s[i]));return{bien,moins:bien.filter(i=>s[i]<=min*1.045),note:d.rando?'parmi les bons mois pour cette rando':'parmi les mois où on peut y dormir dehors'}}
 const c=courbe(d),min=Math.min(...c[0]),moins=c[0].flatMap((x,i)=>x<=min*1.045?[i]:[]);
 return{bien:lisMois(coin(d)?.[2]||PRICES[d.cc][4]),moins,note:c[1]}}
