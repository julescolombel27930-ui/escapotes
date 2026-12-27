// Lieux précis : régions, stations, plages, villes. Prix : ordres de grandeur en euros, saisis à la main, sauf les forfaits (voir plus bas).
const REGIONS={ARA:'Auvergne-Rhône-Alpes',BFC:'Bourgogne-Franche-Comté',BRE:'Bretagne',CVL:'Centre-Val de Loire',COR:'Corse',GES:'Grand Est',HDF:'Hauts-de-France',IDF:'Île-de-France',NOR:'Normandie',NAQ:'Nouvelle-Aquitaine',OCC:'Occitanie',PDL:'Pays de la Loire',PAC:'Provence-Alpes-Côte d’Azur'};
const TYPESL={region:'Régions',ski:'Ski',mer:'Mer',ville:'Villes',nature:'Nature',bivouac:'Bivouac'},TYPE1={region:'région',ski:'station de ski',mer:'bord de mer',ville:'ville',nature:'nature',bivouac:'bivouac'},genre=d=>d.rando?'rando seulement':TYPE1[d.type];
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const LIEU={};
const pose=(type,txt,f)=>{for(const l of txt.trim().split('\n')){const p=l.split('|'),o={type,...f(p)};o.lieu=o.k=slug(o.nom);LIEU[o.k]=o}};
// Nom | région | lat | lon | [nuit en chambre double, repas par jour, sorties par jour] | décor | île
const enFrance=p=>({nom:p[0],cc:'FR',reg:p[1],lat:+p[2],lon:+p[3],p:p[4].split(',').map(Number),sc:p[5]||'',ile:p[6]==='ile'});
const ailleurs=p=>({nom:p[0],cc:p[1],lat:+p[2],lon:+p[3],p:p[4].split(',').map(Number),sc:p[5]||'',ile:p[6]==='ile'});
pose('region',`Auvergne-Rhône-Alpes|ARA|45.5|4.6|85,33,18|montagne
Bourgogne-Franche-Comté|BFC|47.2|4.8|80,32,16|vieilleville
Bretagne|BRE|48.2|-2.9|88,32,18|port
Centre-Val de Loire|CVL|47.5|1.4|85,31,20|vieilleville
Corse|COR|42.15|9.1|110,35,24|port|ile
Grand Est|GES|48.6|5.9|82,31,16|vieilleville
Hauts-de-France|HDF|50.1|2.8|82,31,15|port
Île-de-France|IDF|48.7|2.5|115,38,24|FR
Normandie|NOR|49|0.1|92,33,17|port
Nouvelle-Aquitaine|NAQ|45.2|0.2|90,32,18|plage
Occitanie|OCC|43.7|2.3|85,31,17|vieilleville
Pays de la Loire|PDL|47.5|-0.8|85,31,17|port
Provence-Alpes-Côte d’Azur|PAC|43.9|6.1|105,35,20|plage`,enFrance);
// Stations : Nom | région ou pays | lat | lon | [nuit, repas, sorties] | forfait adulte 1 jour / 6 jours | domaine
// Tarifs publics 2026-2027 relevés sur le web le 25 décembre 2026. « ~ » : pas trouvé, donc estimé.
const station=fr=>p=>{const[a,b]=p[5].split('/');return{nom:p[0],cc:fr?'FR':p[1],reg:fr?p[1]:'',lat:+p[2],lon:+p[3],p:p[4].split(',').map(Number),sc:'ski',f1:+a.replace('~',''),f6:+b.replace('~',''),e1:a[0]==='~',e6:b[0]==='~',dom:p[6]||''}};
pose('ski',`Praz-sur-Arly|ARA|45.838|6.572|100,34,8|52/260|Espace Diamant
Les Saisies|ARA|45.757|6.535|110,34,8|52/260|Espace Diamant
Megève|ARA|45.857|6.617|210,46,14|65/~325|Évasion Mont-Blanc
Combloux|ARA|45.897|6.64|115,35,8|52.5/~262|
Chamonix|ARA|45.924|6.87|150,40,12|76.5/~380|
Les Contamines|ARA|45.821|6.727|110,34,8|~50/~255|
La Clusaz|ARA|45.905|6.424|130,37,9|56.5/~285|La Clusaz – Manigod
Le Grand-Bornand|ARA|45.942|6.428|120,35,8|52/~262|
Morzine|ARA|46.179|6.709|125,37,10|73/373|Portes du Soleil
Les Gets|ARA|46.159|6.67|130,37,10|73/373|Portes du Soleil
Avoriaz|ARA|46.191|6.774|150,40,10|73/373|Portes du Soleil
Châtel|ARA|46.267|6.841|115,35,9|73/373|Portes du Soleil
Flaine|ARA|46.005|6.69|125,37,8|63/~318|Grand Massif
Samoëns|ARA|46.083|6.728|115,35,8|63/~318|Grand Massif
Val Thorens|ARA|45.298|6.58|185,43,12|84.2/421|Les 3 Vallées
Les Menuires|ARA|45.324|6.538|150,39,9|~70/350|Les Menuires – Saint-Martin
Méribel|ARA|45.397|6.566|200,45,12|84.2/421|Les 3 Vallées
Courchevel|ARA|45.415|6.634|260,55,15|77/385|Vallée de Courchevel
Tignes|ARA|45.469|6.906|165,41,11|78/468|Tignes – Val d’Isère
Val d’Isère|ARA|45.448|6.98|220,47,14|78/468|Tignes – Val d’Isère
La Plagne|ARA|45.507|6.677|140,38,9|78/412|Paradiski
Les Arcs|ARA|45.572|6.829|145,38,9|71/368|Les Arcs – Peisey-Vallandry
La Rosière|ARA|45.627|6.85|125,36,8|~56/~280|
Valloire|ARA|45.165|6.43|110,34,8|~50/~250|
Val Cenis|ARA|45.28|6.9|100,33,7|~46/~230|
Alpe d’Huez|ARA|45.092|6.068|145,38,11|68/336.5|Alpe d’Huez Grand Domaine
Les Deux Alpes|ARA|45.007|6.122|125,37,11|68/333|
Chamrousse|ARA|45.109|5.875|95,33,7|45.5/246.5|
Villard-de-Lans|ARA|45.071|5.551|95,33,8|46/266|Villard – Corrençon
Le Mont-Dore|ARA|45.575|2.81|80,30,7|~42/~210|
Super-Besse|ARA|45.506|2.853|85,30,7|~43/~215|
Le Lioran|ARA|45.086|2.748|85,30,7|~43/~215|
Serre Chevalier|PAC|44.946|6.55|115,35,9|68/345|
Montgenèvre|PAC|44.931|6.723|110,34,8|58.5/301|Monts de la Lune
Vars|PAC|44.573|6.683|110,34,8|58/298|La Forêt Blanche
Risoul|PAC|44.624|6.636|100,33,8|58/298|La Forêt Blanche
Les Orres|PAC|44.498|6.556|95,32,7|45.5/239|
Pra Loup|PAC|44.369|6.604|100,33,7|51/259|
Auron|PAC|44.225|6.93|95,33,7|44/217|
Isola 2000|PAC|44.186|7.157|105,34,7|44/217|
Saint-Lary|OCC|42.817|0.323|95,32,8|54.7/285|
Cauterets|OCC|42.889|-0.115|90,32,8|46/276|
La Mongie|OCC|42.91|0.18|90,32,7|55/294|Grand Tourmalet
Peyragudes|OCC|42.796|0.44|90,32,7|51/276|
Font-Romeu|OCC|42.505|2.036|85,31,8|49.5/256|Font-Romeu – Pyrénées 2000
Les Angles|OCC|42.578|2.069|85,31,8|47/235|
Ax-les-Thermes|OCC|42.72|1.838|85,31,8|47.5/247|Ax 3 Domaines
Métabief|BFC|46.773|6.352|75,30,6|~34/171.8|
Les Rousses|BFC|46.484|6.062|85,32,7|~41/~205|
La Bresse|GES|48.005|6.875|85,31,7|~39/~200|
Gérardmer|GES|48.073|6.877|90,31,7|~32/~165|`,station(true));
pose('ski',`Zermatt|CH|46.021|7.749|260,70,18|~98/~460|
Verbier|CH|46.096|7.228|240,66,18|~88/~410|
Crans-Montana|CH|46.313|7.48|190,60,15|~82/~380|
Cervinia|IT|45.934|7.63|130,38,9|~62/~325|
Courmayeur|IT|45.797|6.97|150,40,10|~66/~345|
Livigno|IT|46.538|10.135|120,36,9|~62/~320|
Val Gardena|IT|46.556|11.756|170,42,10|89/453|Dolomiti Superski
Innsbruck|AT|47.269|11.404|120,38,12|~58/~300|
Kitzbühel|AT|47.446|12.392|180,45,12|~79/423|KitzSki
Sölden|AT|46.966|11.007|170,43,11|~80/478.5|Ötztal
Sankt Anton|AT|47.13|10.268|190,45,12|85/468|Ski Arlberg
Pas de la Casa|AD|42.543|1.733|95,30,8|~64/~330|Grandvalira
Baqueira-Beret|ES|42.7|0.94|130,35,9|74/359|
Sierra Nevada|ES|37.095|-3.398|110,32,9|~60/~310|`,station(false));
pose('mer',`Marseille|PAC|43.296|5.37|95,33,18|port
Nice|PAC|43.703|7.266|115,36,20|plage
Cannes|PAC|43.552|7.017|140,40,22|plage
Saint-Tropez|PAC|43.268|6.64|220,50,35|port
Arcachon|NAQ|44.652|-1.168|115,35,18|plage
Lacanau|NAQ|44.978|-1.077|100,32,24|plage
Biarritz|NAQ|43.483|-1.559|125,36,24|plage
La Rochelle|NAQ|46.16|-1.151|105,34,18|port
Île de Ré|NAQ|46.2|-1.42|130,36,18|port
Montpellier|OCC|43.611|3.877|90,32,17|plage
Collioure|OCC|42.526|3.083|105,33,17|port
Le Touquet|HDF|50.522|1.59|120,35,18|plage
Saint-Malo|BRE|48.649|-2.026|110,34,17|port
Quiberon|BRE|47.484|-3.12|105,33,17|port
Crozon|BRE|48.25|-4.49|90,31,15|port
Deauville|NOR|49.36|0.075|135,38,20|plage
Étretat|NOR|49.707|0.206|100,33,14|port
La Baule|PDL|47.286|-2.39|120,35,18|plage
Les Sables-d’Olonne|PDL|46.497|-1.783|100,32,17|plage
Ajaccio|COR|41.919|8.738|110,35,22|port|ile
Calvi|COR|42.567|8.757|120,36,22|plage|ile
Porto-Vecchio|COR|41.591|9.28|130,37,24|plage|ile`,enFrance);
pose('ville',`Paris|IDF|48.857|2.352|135,40,25|FR
Disneyland Paris|IDF|48.87|2.78|150,45,75|FR
Lyon|ARA|45.764|4.836|95,34,18|vieilleville
Avignon|PAC|43.949|4.806|95,33,17|vieilleville
Bordeaux|NAQ|44.838|-0.579|100,34,18|vieilleville
Sarlat|NAQ|44.89|1.217|85,31,20|vieilleville
Toulouse|OCC|43.605|1.444|88,32,17|vieilleville
Carcassonne|OCC|43.213|2.351|85,31,16|vieilleville
Strasbourg|GES|48.573|7.752|100,33,17|vieilleville
Colmar|GES|48.08|7.358|95,33,16|vieilleville
Lille|HDF|50.629|3.057|90,33,16|vieilleville
Mont-Saint-Michel|NOR|48.636|-1.511|120,35,16|port
Nantes|PDL|47.218|-1.554|90,32,17|vieilleville
Puy du Fou|PDL|46.89|-0.93|115,32,45|vieilleville
Dijon|BFC|47.322|5.041|85,32,16|vieilleville
Amboise|CVL|47.41|0.98|95,32,22|vieilleville`,enFrance);
pose('nature',`Annecy|ARA|45.899|6.129|115,35,20|montagne
Vallon-Pont-d’Arc|ARA|44.407|4.395|85,30,26|montagne
Gorges du Verdon|PAC|43.75|6.33|90,31,26|montagne`,enFrance);
pose('ville',`Madrid|ES|40.417|-3.704|105,34,20|ES
Séville|ES|37.389|-5.984|95,30,18|ES
Barcelone|ES|41.387|2.17|125,35,22|ES
Lisbonne|PT|38.722|-9.139|110,29,18|PT
Porto|PT|41.158|-8.629|95,27,17|PT
Rome|IT|41.903|12.496|125,35,22|IT
Venise|IT|45.44|12.316|155,40,22|IT
Florence|IT|43.77|11.256|125,35,22|IT
Naples|IT|40.852|14.268|90,29,20|IT
Milan|IT|45.464|9.19|130,36,20|IT
Londres|GB|51.507|-0.128|175,46,28|GB
Édimbourg|GB|55.953|-3.188|145,41,24|GB
Dublin|IE|53.35|-6.26|165,44,25|IE|ile
Amsterdam|NL|52.367|4.904|165,42,24|NL
Bruxelles|BE|50.847|4.357|105,37,18|vieilleville
Bruges|BE|51.209|3.225|115,37,17|vieilleville
Berlin|DE|52.52|13.405|100,34,20|DE
Munich|DE|48.137|11.575|120,37,20|DE
Europa-Park|DE|48.266|7.722|150,38,65|DE
Genève|CH|46.204|6.143|190,58,28|CH
Vienne|AT|48.208|16.373|110,38,24|vieilleville
Prague|CZ|50.076|14.438|85,27,18|vieilleville
Budapest|HU|47.498|19.04|75,26,20|vieilleville
Cracovie|PL|50.065|19.945|62,24,16|vieilleville
Copenhague|DK|55.676|12.568|155,50,26|port
Stockholm|SE|59.329|18.069|130,44,24|port
Athènes|GR|37.984|23.728|90,29,18|GR
Istanbul|TR|41.008|28.978|70,21,20|TR
Marrakech|MA|31.63|-7.99|55,17,22|MA
Fès|MA|34.03|-5|42,14,15|MA
Le Caire|EG|30.044|31.236|45,14,22|EG
Dubaï|AE|25.205|55.271|110,36,40|AE
New York|US|40.713|-74.006|230,58,42|US
Los Angeles|US|34.052|-118.244|190,55,42|US
San Francisco|US|37.775|-122.419|200,57,38|US
Las Vegas|US|36.17|-115.14|130,55,60|US
Montréal|CA|45.502|-73.567|125,44,26|CA
Québec|CA|46.813|-71.208|130,44,26|CA
Mexico|MX|19.433|-99.133|65,19,20|MX
Rio de Janeiro|BR|-22.907|-43.173|70,24,26|BR
Buenos Aires|AR|-34.604|-58.382|60,26,20|AR
Bangkok|TH|13.756|100.502|42,14,20|TH
Tokyo|JP|35.677|139.65|105,30,26|JP
Kyoto|JP|35.012|135.768|95,29,24|JP
Osaka|JP|34.694|135.502|85,28,24|JP
Séoul|KR|37.566|126.978|75,26,22|KR
Hanoï|VN|21.028|105.834|32,12,15|VN
Sydney|AU|-33.869|151.209|140,48,36|AU
Jaipur|IN|26.912|75.787|30,10,14|IN
Le Cap|ZA|-33.925|18.424|80,26,32|ZA`,ailleurs);
pose('mer',`Valence|ES|39.47|-0.376|95,30,18|plage
Ibiza|ES|38.907|1.42|160,42,45|plage|ile
Majorque|ES|39.6|2.95|115,33,25|plage|ile
Tenerife|ES|28.29|-16.6|95,28,25|plage|ile
Algarve|PT|37.1|-8.3|90,28,22|plage
Sicile|IT|37.6|14|85,29,22|plage|ile
Sardaigne|IT|40.1|9|110,32,25|plage|ile
Crète|GR|35.24|24.81|80,27,22|GR|ile
Corfou|GR|39.624|19.92|85,28,22|GR|ile
Santorin|GR|36.393|25.461|180,40,30|GR|ile
Mykonos|GR|37.445|25.329|190,45,45|GR|ile
Split|HR|43.508|16.44|95,32,24|port
Dubrovnik|HR|42.65|18.094|125,36,26|port
Antalya|TR|36.897|30.713|65,20,22|plage
Agadir|MA|30.428|-9.598|50,16,18|plage
Essaouira|MA|31.509|-9.76|48,15,18|port
Djerba|TN|33.8|10.86|48,15,16|plage|ile
Hammamet|TN|36.4|10.616|45,15,14|plage
Hurghada|EG|27.257|33.81|55,18,25|plage
Miami|US|25.76|-80.19|190,55,38|plage
Hawaï|US|20.8|-156.3|250,60,50|plage|ile
Cancún|MX|21.161|-86.851|95,26,30|plage
Tulum|MX|20.211|-87.465|110,28,30|plage
Punta Cana|DO|18.582|-68.405|120,30,32|plage|ile
Carthagène|CO|10.391|-75.479|65,19,22|plage
Bali|ID|-8.41|115.19|45,14,22|ID|ile
Lombok|ID|-8.65|116.32|40,13,20|plage|ile
Phuket|TH|7.88|98.39|55,17,28|plage
Koh Samui|TH|9.512|100.014|58,17,28|plage|ile
Baie d’Halong|VN|20.91|107.18|45,14,45|VN
Goa|IN|15.299|74.124|38,12,16|plage
Palawan|PH|9.84|118.74|45,15,28|plage|ile
Zanzibar|TZ|-6.16|39.3|75,17,30|plage|ile
Tahiti|PF|-17.65|-149.43|190,50,50|plage|ile`,ailleurs);
pose('nature',`Interlaken|CH|46.686|7.863|180,58,50|CH
Madère|PT|32.75|-17|90,28,28|montagne|ile
Laponie|FI|66.5|25.73|170,45,95|nord
Cappadoce|TR|38.643|34.83|80,20,45|TR
Merzouga|MA|31.1|-4.01|55,15,35|desert
Banff|CA|51.178|-115.571|190,50,45|CA
Cuzco|PE|-13.532|-71.967|42,15,35|PE
Chiang Mai|TH|18.788|98.985|30,11,20|jungle`,ailleurs);
// Bivouacs : seulement des spots connus, où dormir dehors est permis (t), organisé avec un camp ou un guide (c), ou interdit : on y marche et on dort en refuge (r). Règles relues en décembre 2026.
// Nom|pays|lat|lon|€ par nuit et par personne|bons mois|décor|t, c ou r|la règle|région française ou ile|page officielle
const spot=p=>{const v=PRICES[p[1]];return{nom:p[0],cc:p[1],lat:+p[2],lon:+p[3],nuit:+p[4],mois:p[5],sc:p[6],camp:p[7]==='c',rando:p[7]==='r',regle:p[8],reg:REGIONS[p[9]]?p[9]:'',ile:p[9]==='ile'||p[9]==='COR',site:p[10]||'',p:[v[1],v[2],Math.round(v[3]*.5)]}};
pose('bivouac',`Lac de la Muzelle|FR|44.951|6.094|0|juil.–sept.|lac|t|De 19 h à 9 h, seulement dans la zone balisée près du lac. Ailleurs, c’est interdit à moins de 500 m de l’eau.|ARA|https://www.ecrins-parcnational.fr/sites/ecrins-parcnational.com/files/article/27274/2606148arretebivouacvf1.pdf
Vallée des Merveilles|FR|44.058|7.446|0|juil.–sept.|lac|t|Seulement sur l’aire balisée à côté du refuge des Merveilles ou de Fontanalba, le soir et la nuit. Interdit partout ailleurs autour des gravures.|PAC|https://www.mercantour-parcnational.fr/sites/mercantour-parcnational.fr/files/2026-06/Depliant-cartographie%20Merveilles%202026.pdf
Oulettes de Gaube|FR|42.793|-0.142|0|juil.–sept.|montagne|t|De 19 h à 9 h, à plus d’une heure de marche de la route, avec une petite tente où l’on ne tient pas debout. Au pied du Vignemale, près du refuge.|OCC|https://pyrenees-parcnational.fr/sites/pyrenees-parcnational.fr/files/2026-08/Guide_bonnes_pratiques_et_reglementation.pdf
Col de la Vanoise|FR|45.391|6.795|6|juil.–sept.|montagne|t|Seulement à côté du refuge, quand il est gardé, de 19 h à 8 h. Peu de places : réservation obligatoire auprès du gardien.|ARA|https://www.savoie.fr/upload/docs/application/pdf/2025-06/brochure_bivouac_-_parc_national_de_la_vanoise.pdf.pdf
GR20|FR|42.379|8.945|12|juin–sept.|montagne|t|Seulement à côté des refuges, en réservant son emplacement avant de partir. Le bivouac sauvage est interdit sur tout le parcours.|COR|https://pnr-resa.corsica/
Cirque de Mafate|RE|-21.058|55.423|5|mai–oct.|montagne|t|Une nuit près des sentiers ou des gîtes, de la tombée de la nuit au petit matin, ou dans un camping des îlets. Feu interdit.|ile|https://www.departement974.fr/sites/default/files/livret_conseils_aux_randonneurs_1_compressed.pdf
Seewlisee|CH|46.8108|8.7151|22|juil.–sept.|lac|t|Seulement avec un permis à réserver avant sur seewlisee.ch : 20 francs par nuit et par personne, places limitées. Sans permis, la tente est interdite.||https://www.seewlisee.ch/
Lago di Sfii|CH|46.2643|8.496|0|juil.–sept.|lac|t|Au Tessin, la loi permet la tente pour un bivouac en montagne : une seule nuit, en petit groupe. Lac à 1 900 m, boucle de 4 h 40 depuis Cimalmotto.||https://www.ascona-locarno.com/en/hike/details/Cimalmotto-Lake-Sfii-Cimalmotto/33116790
Val Bedretto|CH|46.4943|8.4716|0|juil.–sept.|montagne|t|Au Tessin, la loi permet la tente pour un bivouac en montagne. À une heure de marche d’All’Acqua : demande au gardien de la cabane Piansecco où te mettre.||https://capannapiansecco.ch/
Mutschensattel|CH|47.2367|9.4052|0|juil.–sept.|montagne|t|Une nuit en petite tente est en général tolérée au-dessus de la forêt. Je n’ai pas trouvé la règle de la commune : appelle Wildhaus avant. À 3 h 15 de marche.
Glacier d’Aletsch|CH|46.4408|8.0921|50|juil.–oct.|montagne|r|Le bivouac n’est pas autorisé. Balade de 12 km, environ 3 h 45, jusqu’au lac de Märjelen. Pour la nuit : le refuge Gletscherstube, à réserver.||https://www.aletscharena.ch/en/here-now/live/news/article/is-bivouacking-allowed-in-the-aletsch-arena
Lac d’Oeschinen|CH|46.4984|7.7267|50|juin–oct.|CH|r|Dormir dehors est interdit, même en hamac : jusqu’à 2 000 francs d’amende. Boucle d’environ 3 h, avec des passages étroits. Refuges et campings à Kandersteg.||https://www.oeschinensee.ch/en/outdoor-guidelines/
Cinq lacs de Zermatt|CH|46.0134|7.8003|50|juil.–sept.|CH|r|Camper est interdit à tous les lacs. Balade de 11 km, environ 3 h 15, avec vue sur le Cervin. Pour la nuit : un camping officiel ou un refuge.||https://zermatt.swiss/fr/info/durabilite/r%C3%A8gles-de-conduite
Fälensee et Saxer Lücke|CH|47.2516|9.4176|50|juin–oct.|montagne|r|Le camping sauvage est interdit. Balade de 9 km, environ 3 h 45, depuis le Hoher Kasten, avec une descente raide. Pour la nuit : l’auberge Bollenwees.||https://www.appenzell.ch/fileadmin/template_appenzell/user_upload/06_Dokumente/Broschueren_Flyer/Alpsteinpass_Broschuere.pdf
Creux du Van|CH|46.9325|6.7235|50|mai–oct.|montagne|r|Camper est interdit dans la zone protégée. Boucle de 15 km, environ 4 h 35, depuis Noiraigue, autour d’une falaise géante. Le chien reste en laisse.||https://www.ne.ch/autorites/DDTE/SFFN/nature/Documents/Haut%20Plateau%20du%20Creux%20du%20Van/20230612_Texte_regles_visiteurs_compl%C3%A8tes.pdf
Plaine de la Greina|CH|46.6185|8.9988|50|juil.–sept.|montagne|r|Camping et bivouac interdits. Deux jours de marche, très sauvage. La cabane Terri est fermée et doit rouvrir en juin 2027 : réserve avant de partir.||https://terrihuette.ch/
Trolltunga|NO|60.124|6.74|0|juin–sept.|lac|t|Seulement sur les zones de tente marquées sur la carte officielle, loin des ruisseaux et des lacs. Longue marche : partir tôt et surveiller la météo.||https://trolltunga.com/plan-your-trip/camping-on-the-mountain/
Plage de Kvalvika|NO|68.079|13.118|0|juin–août|nord|t|Autorisé sur la plage, dans le parc national. Aucun équipement : fais bouillir l’eau et remporte tout. D’autres plages des Lofoten interdisent les tentes.|ile|https://visitlofoten.com/en/?p=3229
Abisko et la Kungsleden|SE|68.358|18.783|8|juil.–sept.|nord|t|Dans le parc d’Abisko, seulement sur les sites prévus. Plus loin sur la Kungsleden, une nuit ou deux par endroit, loin des maisons.||https://www.sverigesnationalparker.se/en/parks/abisko-national-park/visit-the-park/staying-in-the-park/
Loch Coruisk|GB|57.208|-6.164|0|mai–sept.|lac|t|En Écosse, la tente est permise dans la nature : petit groupe, deux ou trois nuits au plus, aucune trace. Sur l’île de Skye.|ile|https://www.outdooraccess-scotland.scot/
Landmannalaugar|IS|63.991|-19.06|24|juil.–sept.|volcan|t|Seulement au camping à côté du refuge, à réserver. Même règle à chaque étape du trek du Laugavegur.||https://www.fi.is/en
Refuge de Góriz|ES|42.663|0.015|17|juin–sept.|montagne|t|Seul endroit autorisé du secteur d’Ordesa, au pied du Mont Perdu. Places limitées : réservation obligatoire sur le site du refuge.||https://www.aragon.es/ordesa
Lahemaa|EE|59.59|25.8|0|juin–août|foret|t|Gratuit sur les aires de l’État (RMK), souvent avec foyer et tables. Dans le parc, tente et feu seulement sur ces aires.||https://rmk.ee/en/category/exploring-nature/where-to-go/national-parks/
Vallée de Juta|GE|42.579|44.746|5|juil.–août|montagne|t|La tente est légale et bien acceptée. Près du village, demande avant de t’installer ; garde tes distances avec les chiens de troupeau.
Arctic Circle Trail|GL|66.97|-52|0|juin–sept.|nord|t|Bivouac libre et sans permis sur les 165 km, avec quelques cabanes. Aucun réseau en route : laisse ton itinéraire à quelqu’un.||https://visitgreenland.com/activities/arctic-circle-trail/
Refuge du Toubkal|MA|31.063|-7.938|25|mai–oct.|montagne|c|Un guide de montagne officiel est obligatoire, avec des contrôles sur le sentier. Le camp se monte près des refuges, vers 3 200 m.
Dunes de l’Erg Chebbi|MA|31.15|-3.99|40|oct.–avr.|desert|c|On dort dans un camp monté dans les dunes, réservé avec un guide de Merzouga. Le bivouac tout seul n’est pas clairement autorisé.
Wadi Rum|JO|29.575|35.42|36|mars–mai, sept.–nov.|desert|c|Entrée de la zone protégée : 5 dinars. On dort dans un camp bédouin réservé à l’avance. La tente tout seul n’est pas clairement autorisée.
Jebel Shams|OM|23.197|57.2|0|oct.–mars|desert|t|La tente est permise sur les terrains publics, au bord du grand canyon. Reste loin des villages et du vide ; nuits froides.
Spitzkoppe|NA|-21.824|15.19|11|mai–oct.|savane|t|Seulement sur les emplacements du camp des habitants, au pied des rochers. Entrée comprise ; réserve en haute saison.
Sesriem et Sossusvlei|NA|-24.487|15.8|33|mai–oct.|desert|t|Seulement au camping officiel de Sesriem, à l’entrée du parc. Dormir ailleurs dans les dunes est interdit. Réserve longtemps avant.
Kamikochi|JP|36.276|137.67|5|mai–oct.|foret|t|Seulement sur les campings de la vallée, comme Tokusawa : sans réservation si tu as ta tente. Ouvert de mi‑avril à mi‑novembre.||https://visitmatsumoto.com/en/stay/tokusawa-camp-ground
Lac Son‑Koul|KG|41.84|75.15|15|juin–sept.|steppe|c|Nuit en yourte chez les bergers, de juin à mi‑septembre, à 3 000 m. La tente est acceptée : demande au camp le plus proche.
Mont Rinjani|ID|-8.411|116.457|90|mai–oct.|volcan|c|Fermé de janvier à mars. Permis en ligne et guide agréé obligatoires. Camps fixes sur le cratère, tentes portées par l’équipe.|ile
Yosemite|US|37.732|-119.516|3|juin–sept.|foret|t|Permis obligatoire pour chaque nuit dans la nature : 10 $ par demande et 5 $ par personne. Les places partent des mois avant.||https://www.nps.gov/yose/planyourvisit/wildpermits.htm
Berg Lake|CA|53.145|-119.158|15|juin–sept.|lac|t|Seulement sur les sept campings du sentier. Réservation obligatoire de fin mai à fin septembre ; supplément pour les visiteurs étrangers en 2027.||https://bcparks.ca/mount-robson-park/berg-lake-trail/
Fitz Roy, camp Poincenot|AR|-49.288|-72.96|12|nov.–mars|montagne|t|Seulement sur les camps du parc, à réserver en ligne. Aucun feu. L’entrée du parc se paie en plus.||https://amigospnlosglaciares.org/
Torres del Paine|CL|-50.942|-72.96|45|nov.–mars|lac|t|Seulement dans les campings du parc, à réserver des mois à l’avance. Camper ailleurs ou faire du feu : c’est l’expulsion.||https://parquetorresdelpaine.cl/
Volcan Acatenango|GT|14.501|-90.876|75|nov.–avr.|volcan|c|Guide agréé obligatoire ; le camp fait face au volcan Fuego. L’accès peut fermer du jour au lendemain selon les éruptions.
Trek de Santa Cruz|PE|-8.95|-77.58|13|mai–sept.|lac|t|Billet du parc Huascarán obligatoire, nuits sur les camps du parcours. Demande à Huaraz si un guide est exigé : la règle change.
Abel Tasman|NZ|-40.956|173.056|14|nov.–avr.|mer|t|Seulement sur les campings du sentier, à réserver toute l’année. Sans réservation, c’est l’amende.|ile|https://www.doc.govt.nz/abeltasmantrack
Whitehaven Beach|AU|-20.283|149.039|5|mai–oct.|mer|t|Permis à acheter avant de venir en bateau. Tentes seulement, aucun feu, et il faut apporter toute son eau.|ile|https://parks.qld.gov.au/parks/whitsunday-islands/camping/whitehaven-beach-whitsunday-island
Wineglass Bay|AU|-42.17|148.31|3|oct.–avr.|mer|t|Petits camps pour marcheurs, sans réservation, avec le pass des parcs. Réchaud seulement, peu d’eau ; ferme les jours de grand risque d’incendie.|ile|https://parks.tas.gov.au/explore-our-parks/freycinet-national-park/freycinet-peninsula-circuit/freycinet-overnight-walker-camping`,spot);
Object.assign(LIEU['praz-sur-arly'],{ouv:'19 déc. 2026 au 3 avril 2027',lo:75,bal:1,site:'https://prazsurarly.labellemontagne.com/fr/forfaits/',acces:'En train, descends à Sallanches, puis bus Y83 (environ 40 minutes, 1,70 € l’aller).'});
// Lieu ajouté par la bande : on part des prix du pays, corrigés selon le type d'endroit
const PROFIL={region:[.95,1,1],ski:[1.05,1,.45],mer:[1.15,1.05,1.1],ville:[1.15,1.1,1.1],nature:[1,1,1.2]},SCP={region:'vieilleville',ski:'ski',mer:'plage',ville:'vieilleville',nature:'montagne'},_perso=new WeakMap();
function lieuPerso(k){const x=typeof Store!=='undefined'&&Object.hasOwn(Store.d.lieux,k)?Store.d.lieux[k]:null;if(!x||!CTRY[x.cc])return;let o=_perso.get(x);if(!o){const t=PROFIL[x.type]?x.type:'ville',pp=PRICES[x.cc];o={k,lieu:k,perso:true,nom:String(x.nom||'Lieu'),cc:x.cc,reg:REGIONS[x.reg]?x.reg:'',type:t,lat:+x.lat||CTRY[x.cc].lat,lon:+x.lon||CTRY[x.cc].lon,p:PROFIL[t].map((m,i)=>pp[i+1]*m),sc:(t==='ville'||t==='region')&&SCENES[x.cc]&&x.cc!=='FR'?x.cc:t==='region'&&TYPEOF[x.cc]||SCP[t],ile:!!x.ile||x.reg==='COR'};
 if(t==='ski')Object.assign(o,{f1:x.f1>0?+x.f1:50,f6:x.f6>0?+x.f6:x.f1>0?x.f1*5:250,e1:!(x.f1>0),e6:!(x.f6>0),dom:''});_perso.set(x,o)}return o}
// Une destination, pays (deux lettres) ou lieu
const DEST=k=>typeof k!=='string'?k:Object.hasOwn(CTRY,k)?CTRY[k]:Object.hasOwn(LIEU,k)?LIEU[k]:lieuPerso(k);
const tousLieux=()=>[...Object.values(LIEU),...(typeof Store!=='undefined'?Object.keys(Store.d.lieux).map(lieuPerso).filter(Boolean):[])];
