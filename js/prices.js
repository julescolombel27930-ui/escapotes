// Ordres de grandeur en euros, saisis à la main. Ce ne sont PAS des prix en direct.
// pays: [vol A/R depuis Paris hors pointe, nuit d'hôtel en chambre double, repas par jour, sur place par jour (transports + activités), meilleure période]
const PRICES={
AF:[800,45,12,25,"avr.–oct."],ZA:[720,65,25,30,"mai–sept."],AL:[150,45,20,15,"mai–sept."],DZ:[220,50,15,12,"mars–mai, sept.–nov."],DE:[110,95,35,20,"mai–sept."],
AD:[120,85,32,28,"déc.–mars"],AO:[850,110,35,30,"juin–sept."],AG:[780,160,45,30,"déc.–avr."],SA:[450,90,28,28,"nov.–févr."],AR:[950,55,25,25,"nov.–mars"],
AM:[260,45,18,18,"mai–oct."],AW:[780,170,50,35,"janv.–août"],AU:[1150,110,45,40,"sept.–nov."],AT:[130,110,38,25,"juin–sept."],AZ:[330,50,18,18,"avr.–juin, sept.–oct."],
BS:[850,200,60,40,"déc.–avr."],BH:[430,85,28,20,"nov.–mars"],BD:[720,35,9,12,"nov.–févr."],BB:[780,170,50,35,"déc.–avr."],BE:[60,95,36,18,"mai–sept."],
BZ:[900,75,28,35,"déc.–avr."],BJ:[580,45,13,15,"nov.–févr."],BT:[1100,90,15,110,"mars–avr., oct.–nov."],BY:[320,50,18,15,"mai–sept."],MM:[780,35,10,15,"nov.–févr."],
BO:[950,35,13,18,"mai–oct."],BA:[160,45,17,14,"mai–sept."],BW:[950,130,25,80,"mai–sept."],BR:[750,55,22,25,"sept.–mars"],BN:[850,60,18,18,"janv.–mai"],
BG:[120,45,18,14,"mai–sept."],BF:[560,40,11,14,"nov.–févr."],BI:[850,55,12,20,"juin–sept."],KH:[680,30,12,16,"nov.–févr."],CM:[620,50,14,16,"nov.–févr."],
CA:[560,120,45,32,"juin–oct."],CF:[950,90,20,25,"déc.–févr."],CL:[950,65,28,30,"nov.–mars"],CN:[560,45,16,20,"avr.–mai, sept.–oct."],CY:[180,75,30,20,"avr.–oct."],
CO:[650,45,16,20,"déc.–mars"],KM:[950,60,18,18,"mai–oct."],CG:[850,95,25,22,"juin–sept."],KP:[1400,120,25,80,"avr.–oct."],KR:[700,70,25,22,"avr.–mai, sept.–oct."],
CR:[720,75,28,38,"déc.–avr."],CI:[560,55,15,16,"nov.–févr."],HR:[150,85,32,22,"mai–sept."],CU:[680,45,20,22,"nov.–avr."],CW:[720,120,42,30,"janv.–sept."],
DK:[110,130,48,25,"mai–août"],DJ:[680,95,25,30,"nov.–mars"],DM:[820,95,32,28,"févr.–mai"],EG:[320,45,14,22,"oct.–avr."],AE:[380,95,35,38,"nov.–mars"],
EC:[850,45,17,28,"juin–sept."],ER:[800,60,15,18,"oct.–mars"],ES:[110,85,32,18,"avr.–oct."],EE:[170,75,30,18,"mai–sept."],SZ:[850,60,20,22,"mai–sept."],
US:[480,150,52,38,"avr.–juin, sept.–oct."],ET:[580,45,12,22,"oct.–mars"],FJ:[1500,120,32,38,"mai–oct."],FI:[190,115,42,35,"déc.–mars"],FR:[70,95,34,18,"mai–sept."],
GA:[780,90,28,28,"juin–sept."],GM:[520,50,15,16,"nov.–avr."],GE:[260,40,17,16,"mai–oct."],GH:[620,65,18,18,"nov.–mars"],GR:[180,80,30,20,"mai–oct."],
GD:[850,140,40,28,"janv.–avr."],GL:[950,170,55,90,"juin–sept."],GP:[480,90,35,28,"déc.–avr."],GT:[780,40,15,22,"nov.–avr."],GN:[650,60,15,15,"nov.–mars"],
GQ:[850,110,28,25,"déc.–févr."],GW:[620,55,15,18,"nov.–avr."],GY:[900,80,25,35,"sept.–nov."],GF:[560,95,34,35,"août–nov."],HT:[850,85,22,20,"nov.–mars"],
HN:[850,50,17,28,"févr.–avr."],HK:[600,110,32,20,"oct.–déc."],HU:[110,65,27,18,"avr.–oct."],MU:[780,95,26,30,"mai–nov."],CV:[380,60,22,22,"nov.–juin"],
MH:[2100,130,35,30,"janv.–mars"],SB:[1900,120,30,35,"mai–oct."],IN:[560,32,10,14,"oct.–mars"],ID:[750,38,14,20,"mai–sept."],IQ:[480,65,16,20,"oct.–avr."],
IR:[450,40,10,14,"mars–mai, sept.–nov."],IE:[90,130,42,25,"mai–sept."],IS:[260,165,60,65,"juin–août"],IL:[260,140,45,28,"mars–mai, sept.–nov."],IT:[110,95,35,20,"avr.–juin, sept.–oct."],
JM:[780,110,32,32,"déc.–avr."],JP:[780,85,28,26,"mars–mai, oct.–nov."],JO:[260,60,20,35,"mars–mai, sept.–nov."],KZ:[480,55,17,22,"mai–sept."],KE:[620,65,18,65,"juil.–oct."],
KG:[520,35,12,20,"juin–sept."],KI:[2300,90,25,20,"mai–oct."],XK:[160,45,15,12,"mai–sept."],KW:[430,95,28,18,"nov.–mars"],LA:[780,32,12,16,"nov.–févr."],
LS:[850,55,17,25,"mars–mai"],LV:[150,65,28,16,"mai–sept."],LB:[320,75,24,18,"mai–oct."],LR:[850,110,25,20,"déc.–avr."],LY:[500,70,18,20,"oct.–avr."],
LI:[160,160,55,28,"juin–sept."],LT:[140,65,27,16,"mai–sept."],LU:[80,125,42,15,"mai–sept."],MO:[620,95,28,18,"oct.–déc."],MK:[160,45,16,14,"mai–sept."],
MG:[950,45,13,30,"avr.–nov."],MY:[680,42,14,20,"mars–oct."],MW:[950,60,14,28,"mai–oct."],MV:[750,190,45,45,"nov.–avr."],ML:[600,45,12,15,"nov.–févr."],
MT:[150,85,32,18,"avr.–oct."],MA:[120,50,16,18,"mars–mai, sept.–nov."],MQ:[480,90,35,28,"déc.–avr."],MR:[500,50,14,22,"nov.–mars"],YT:[850,95,30,25,"mai–oct."],
MX:[620,60,20,25,"nov.–avr."],FM:[1900,110,30,35,"déc.–avr."],MD:[190,50,17,12,"mai–sept."],MC:[120,220,60,25,"mai–sept."],MN:[750,50,16,45,"juin–août"],
ME:[170,65,25,20,"mai–sept."],MZ:[850,70,20,32,"mai–oct."],NA:[850,85,22,50,"mai–oct."],NR:[2400,130,35,15,"mars–oct."],NP:[720,28,10,22,"mars–avr., oct.–nov."],
NI:[850,42,14,22,"déc.–avr."],NE:[650,55,13,15,"nov.–févr."],NG:[620,75,18,18,"nov.–févr."],NO:[170,135,55,40,"juin–août"],NC:[1300,120,42,35,"sept.–nov."],
NZ:[1350,110,42,45,"déc.–mars"],OM:[430,75,22,38,"oct.–mars"],UG:[780,60,15,60,"juin–août"],UZ:[480,42,12,16,"avr.–juin, sept.–oct."],PK:[620,38,10,16,"avr.–oct."],
PW:[1700,170,42,70,"déc.–avr."],PS:[280,75,22,18,"mars–mai, sept.–nov."],PA:[720,75,25,30,"déc.–avr."],PG:[1600,140,35,60,"mai–oct."],PY:[950,45,17,14,"mai–sept."],
NL:[90,135,40,22,"avr.–sept."],PE:[850,45,16,32,"mai–sept."],PH:[750,42,15,24,"déc.–avr."],PL:[90,60,25,16,"mai–sept."],PF:[1500,190,50,50,"mai–oct."],
PR:[680,140,45,30,"déc.–avr."],PT:[120,80,28,17,"avr.–oct."],QA:[480,95,32,28,"nov.–mars"],CD:[850,110,25,30,"juin–sept."],DO:[620,75,26,28,"déc.–avr."],
RE:[720,85,32,25,"mai–nov."],RO:[110,55,22,16,"mai–sept."],GB:[90,145,42,26,"mai–sept."],RU:[480,65,22,18,"mai–sept."],RW:[720,80,16,70,"juin–sept."],
KN:[900,170,45,30,"déc.–avr."],SM:[130,90,34,14,"mai–sept."],VC:[900,130,38,32,"déc.–avr."],LC:[820,160,42,32,"déc.–avr."],SV:[850,55,17,22,"nov.–avr."],
WS:[1900,110,28,25,"mai–oct."],ST:[780,85,22,25,"juin–sept."],SN:[430,50,15,18,"nov.–mai"],RS:[130,55,20,14,"mai–sept."],SC:[850,150,40,35,"avr.–oct."],
SL:[720,75,18,20,"nov.–avr."],SG:[620,140,28,26,"févr.–avr."],SK:[120,60,24,16,"mai–sept."],SI:[150,80,29,20,"mai–sept."],SO:[950,110,20,25,"déc.–févr."],
SD:[650,60,12,16,"nov.–févr."],SS:[950,130,22,25,"déc.–févr."],LK:[680,38,12,20,"déc.–mars"],SE:[130,115,42,24,"juin–août"],CH:[110,165,58,38,"juin–sept."],
SR:[820,65,20,30,"févr.–avr."],SY:[450,55,14,12,"avr.–oct."],TJ:[620,42,12,28,"juin–sept."],TW:[700,65,18,20,"oct.–déc."],TZ:[680,70,18,75,"juin–oct."],
TD:[850,90,18,30,"nov.–févr."],CZ:[100,75,26,18,"avr.–oct."],TH:[640,35,13,20,"nov.–mars"],TL:[1100,60,16,25,"mai–nov."],TG:[600,45,12,14,"nov.–févr."],
TO:[1900,100,28,28,"mai–oct."],TT:[800,90,25,25,"janv.–mai"],TN:[150,42,15,14,"avr.–oct."],TM:[720,65,15,45,"avr.–mai, sept.–oct."],TR:[180,55,20,22,"avr.–juin, sept.–oct."],
TV:[2600,110,25,12,"mai–oct."],UA:[260,45,16,12,"mai–sept."],UY:[950,75,32,20,"déc.–mars"],VU:[1700,110,30,40,"mai–oct."],VA:[110,130,38,18,"avr.–juin, sept.–oct."],
VE:[850,60,20,25,"déc.–avr."],VN:[680,30,12,17,"févr.–avr."],YE:[950,60,12,20,"oct.–févr."],ZM:[880,95,20,65,"mai–oct."],ZW:[880,90,20,55,"mai–oct."]
};
// Destinations où il faut lire les conseils officiels avant toute chose
const SENSIBLE=new Set("AF SY YE LY SO SS SD ML NE BF CF HT KP IR IQ UA RU BY TD LB IL PS VE PK CD MM BI ER NG".split(" "));
// Villes de départ : [nom, lat, lon, pays, supplément moyen par rapport à Paris (long-courrier)]
const DEPARTS={PAR:["Paris",48.86,2.35,"FR",0],LYS:["Lyon",45.76,4.84,"FR",70],MRS:["Marseille",43.3,5.37,"FR",80],NCE:["Nice",43.7,7.27,"FR",80],TLS:["Toulouse",43.6,1.44,"FR",90],BOD:["Bordeaux",44.84,-.58,"FR",90],NTE:["Nantes",47.22,-1.55,"FR",80],LIL:["Lille",50.63,3.06,"FR",70],SXB:["Strasbourg",48.57,7.75,"FR",90],BRU:["Bruxelles",50.85,4.35,"BE",20],GVA:["Genève",46.2,6.14,"CH",40],LUX:["Luxembourg",49.61,6.13,"LU",70],YUL:["Montréal",45.5,-73.57,"CA",40],CMN:["Casablanca",33.57,-7.59,"MA",60],ALG:["Alger",36.75,3.06,"DZ",90],TUN:["Tunis",36.8,10.18,"TN",80],DSS:["Dakar",14.7,-17.45,"SN",120],ABJ:["Abidjan",5.32,-4.02,"CI",120],RUN:["La Réunion",-20.89,55.46,"RE",160]};
const MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
// Style de voyage : multiplicateurs [hôtel, repas, sur place, vol]
const STYLES={routard:{n:"Routard",d:"dortoirs, street food",m:[.45,.65,.7,.95]},confort:{n:"Confort",d:"hôtel sympa, restos",m:[1,1,1,1]},luxe:{n:"Grand luxe",d:"belles adresses",m:[2.7,2,1.8,1.25]}};
// Combien d'unités pour 1 €, taux de marché du 25 décembre 2026 (données ouvertes fawazahmed0/exchange-api). Modifiables dans chaque dépense.
let TAUX_LE='2026-12-25';
const TAUX={AED:3.931,AFN:71.15,ALL:89.53,AMD:381.8,AOA:988.5,ARS:1745,AUD:1.642,AWG:1.916,AZN:1.82,BAM:1.956,BBD:2.141,BDT:133.7,BHD:0.4024,BIF:3220,BND:1.39,BOB:12.48,BRL:6.047,BSD:1.07,BTN:99.43,BWP:15.48,BYN:3.216,BZD:2.156,CAD:1.535,CDF:2483,CHF:0.9237,CLP:1085,CNY:7.154,COP:3638,CRC:474.5,CUP:25.7,CVE:110.3,CZK:24.46,DJF:190.4,DKK:7.475,DOP:65.01,DZD:149.7,EGP:57.67,ERN:16.05,ETB:172.8,EUR:1,FJD:2.481,GBP:0.8371,GEL:2.76,GHS:12.8,GMD:79.75,GNF:9602,GTQ:8.194,GYD:224.1,HKD:8.388,HNL:28.73,HTG:140.5,HUF:366.1,IDR:19720,ILS:3.539,INR:99.43,IQD:1623,IRR:2177000,ISK:135.8,JMD:169.7,JOD:0.7588,JPY:173.3,KES:139.1,KGS:93.6,KHR:4365,KMF:492,KPW:963.9,KRW:1428,KWD:0.3338,KZT:490.1,LAK:24240,LBP:95450,LKR:357,LRD:172.3,LSL:18.98,LYD:7.002,MAD:11.02,MDL:20.03,MGA:4962,MKD:61.52,MMK:2248,MNT:3878,MOP:8.64,MRU:43.67,MUR:50.77,MVR:16.53,MWK:1856,MXN:21.24,MYR:4.452,MZN:68.38,NAD:18.98,NGN:1494,NIO:39.37,NOK:10.63,NPR:159.2,NZD:1.985,OMR:0.412,PAB:1.07,PEN:3.737,PGK:4.846,PHP:68.6,PKR:296,PLN:4.428,PYG:6620,QAR:3.896,RON:5.349,RSD:117.8,RUB:87.82,RWF:1583,SAR:4.014,SBD:8.777,SCR:15.64,SDG:642.4,SEK:11.23,SGD:1.39,SLE:25.36,SOS:610.2,SRD:40.04,SSP:6475,STN:24.67,SYP:13920,SZL:18.98,THB:36.37,TJS:9.882,TMT:3.754,TND:3.325,TOP:2.578,TRY:55.25,TTD:7.27,TWD:35.3,TZS:3008,UAH:48.07,UGX:4629,USD:1.07,UYU:44.38,UZS:12980,VES:1012,VND:27740,VUV:131.7,WST:3.05,XAF:656,XCD:2.897,XCG:1.928,XOF:656,XPF:119.3,YER:253.2,ZAR:18.98,ZMW:24.4};
// Pays où le taux réel sur place peut être loin du taux publié
const TAUX_FLOU=new Set('IR KP SY VE CU LB MM SD SS YE LY NG BI ET MW AO BO'.split(' '));
