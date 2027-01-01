// Courses : trouver le rayon d'un produit, comprendre « yaourts soja pour Léa », repérer « y a plus de lait » dans la discussion.
const Rayon = (() => {
  // L'ordre est celui dans lequel on traverse un magasin : le lourd et le sec d'abord, le froid à la fin
  const R = {
    'Entretien': 'lessive,adoucissant,liquide vaisselle,tablettes lave-vaisselle,pastilles lave-vaisselle,sel lave-vaisselle,éponges,sacs poubelle,javel,vinaigre ménager,nettoyant,produit vitres,essuie-tout,sopalin,papier toilette,pq,mouchoirs,désodorisant,détachant,serpillière,gants de ménage',
    'Hygiène': 'shampooing,après-shampooing,gel douche,savon,dentifrice,brosse à dents,brosses à dents,déodorant,déo,rasoirs,mousse à raser,serviettes hygiéniques,serviettes,tampons,protège-slips,coton,cotons-tiges,crème hydratante,crème solaire,maquillage,démaquillant,parfum,gel cheveux,laque,pansements,préservatifs,bain de bouche,lingettes',
    'Bébé': 'couches,lait infantile,petits pots,lingettes bébé,biberon,compote bébé,liniment',
    'Animaux': 'croquettes,litière,pâtée,friandises chien,friandises chat,nourriture chat,nourriture chien,foin',
    'Maison': 'piles,ampoules,bougies,allumettes,briquet,papier cuisson,papier alu,aluminium,film alimentaire,sacs congélation,cahier,cahiers,stylos,colle,classeur,feuilles,scotch,cartouches,charbon,cadeau,chaussettes,collants',
    'Boissons': 'eau,eau gazeuse,jus,jus d’orange,jus de pomme,coca,soda,limonade,ice tea,thé glacé,sirop,bière,bières,vin,cidre,champagne,lait d’avoine,lait de soja,lait d’amande,lait de riz,boisson avoine,boisson soja',
    'Petit déj et sucré': 'café,capsules café,dosettes,thé,tisane,chocolat,chocolat en poudre,céréales,muesli,granola,confiture,miel,pâte à tartiner,nutella,biscuits,gâteaux,cookies,bonbons,chewing-gum,compotes,compote,sucre,farine,levure,sucre vanillé,brioche,pain de mie,biscottes,barres de céréales,madeleines,pépites de chocolat,flocons d’avoine,crème de marrons,pop-corn,lait concentré',
    'Épicerie salée': 'pâtes,spaghetti,macaroni,coquillettes,riz,semoule,quinoa,lentilles,pois chiches,haricots rouges,haricots blancs,huile,huile d’olive,vinaigre,moutarde,ketchup,mayonnaise,sauce tomate,sauce soja,coulis de tomate,concentré de tomate,tomates pelées,sel,poivre,épices,bouillon,thon,sardines,maïs,cornichons,olives,chips,cacahuètes,noix de cajou,amandes,soupe,purée,lait de coco,tortillas,wraps,nouilles,couscous,pesto,crackers,conserves,chapelure,croûtons',
    'Boulangerie': 'pain,baguette,baguettes,croissants,pains au chocolat,chocolatines,pain burger,pains burger,pita,viennoiseries,tarte',
    'Fruits et légumes': 'pommes,poires,bananes,oranges,clémentines,mandarines,citrons,kiwis,raisin,fraises,framboises,myrtilles,pêches,abricots,melon,pastèque,ananas,mangue,avocats,tomates,concombre,salade,carottes,pommes de terre,patates,patates douces,oignons,ail,échalotes,courgettes,aubergines,poivrons,brocoli,chou-fleur,chou,haricots verts,épinards,champignons,poireaux,betteraves,radis,navets,potiron,courge,butternut,endives,fenouil,céleri,gingembre,persil,basilic,coriandre,menthe,ciboulette,fruits,légumes,roquette,mâche',
    'Viande et poisson': 'poulet,blancs de poulet,escalopes,dinde,bœuf,steaks,steak haché,steaks hachés,viande hachée,porc,côtelettes,rôti,saucisses,merguez,chipolatas,agneau,veau,canard,saumon,cabillaud,poisson,crevettes,moules,viande',
    'Frais': 'lait,beurre,beurre doux,beurre demi-sel,margarine,œufs,yaourts,yaourts soja,yaourts grecs,fromage,fromage blanc,fromage râpé,gruyère,emmental,comté,camembert,mozzarella,parmesan,feta,chèvre,crème fraîche,crème,crème liquide,jambon,lardons,saucisson,bacon,pâte feuilletée,pâte brisée,pâte à pizza,petits-suisses,crème dessert,danette,mousse au chocolat,tofu,steaks végétaux,houmous,tarama,saumon fumé,surimi,ravioles,gnocchis,skyr,kiri,babybel,pâtes fraîches,jus frais',
    'Surgelés': 'glace,glaces,frites,pizza surgelée,pizza,légumes surgelés,poisson pané,nuggets,cordons bleus,glaçons,sorbet,surgelés'
  };
  const sansAccent = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`-]/g, ' ').replace(/[^a-z0-9% ]/g, ' ').replace(/\s+/g, ' ').trim();
  const mot = m => (m.length > 3 ? m.replace(/[sx]$/, '') : m);
  const norme = s => sansAccent(s).split(' ').map(mot).join(' ');
  const sansQte = s => String(s).replace(/^\s*(\d+([.,]\d+)?\s*(x|kg|g|l|cl|ml|litres?|paquets?|packs?|bo[iî]tes?|bouteilles?|briques?|tubes?|pots?)?(?![a-zà-ÿ])\s*(de |d['’])?)/i, '').replace(/\s*x\s*\d+\s*$/i, '').trim() || String(s).trim();
  const MOTS = Object.entries(R).flatMap(([r, l]) => l.split(',').map(p => ({ p, n: norme(p), r }))).sort((a, b) => b.n.length - a.n.length);

  // Le produit connu le plus long l'emporte : « lait de coco » n'est pas du lait
  function trouve(nom) { const n = ' ' + norme(sansQte(nom)) + ' '; const m = MOTS.find(x => n.includes(' ' + x.n + ' ')); return m ? m.r : 'Autre' }
  const slug = s => norme(sansQte(s)).replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'x';
  const maj = s => s.charAt(0).toUpperCase() + s.slice(1);

  // « 6 œufs, yaourts soja pour Léa » → deux articles, le second pour Léa. gens = [{id, nom}]
  function lire(texte, gens = []) {
    return String(texte).split(/[;\n]|,(?!\d)/).map(s => s.trim()).filter(Boolean).slice(0, 40).map(s => {
      let nom = s, qui = null; const m = s.match(/^(.+?)\s+pour\s+(.+)$/i);
      if (m) {
        const noms = m[2].split(/\s+et\s+|\s*\+\s*|\s*&\s*/i).map(sansAccent);
        if (noms.length === 1 && /^(tous|tout le monde|la maison|toute la maison|nous)$/.test(noms[0])) { nom = m[1]; qui = [] }
        else { const ids = noms.map(x => gens.find(g => sansAccent(g.nom) === x)?.id); if (ids.every(Boolean)) { nom = m[1]; qui = [...new Set(ids)] } }
      }
      return { nom: maj(nom.slice(0, 80)), qui };
    });
  }
  // Un message qui parle d'un manque : « y a plus de lait », « faut racheter du pain et des œufs »
  function manque(texte) {
    const m = String(texte).match(/(?:\b(?:n['’]?(?:a|y a|avons)\s+plus|y\s?a\s+plus|a plus|reste plus|manque|(?:r)?acheter|(?:il |nous |me |te )*faut(?: prendre)?|prends?|prendre|ram[eè]nes?|ramener))\s+(?:de la |de l['’]|du |des |de |d['’]|le |la |les |un |une )([^.!?\n]{2,60})/i);
    if (!m) return [];
    return m[1].replace(/\s+(stp|svp|s['’]il (te|vous) pla[iî]t|merci|demain|ce soir|ce midi|au passage|en rentrant|à la maison).*$/i, '').split(/\s*,\s*|\s+et\s+/).map(s => s.replace(/^(de la |de l['’]|du |des |de |d['’]|le |la |les |une? )/i, '').trim()).filter(s => s && MOTS.some(x => (' ' + norme(s) + ' ').includes(' ' + x.n + ' '))).slice(0, 5).map(maj);
  }
  function propose(debut, max = 6) { const n = norme(debut); return n.length < 2 ? [] : MOTS.filter(x => x.n.startsWith(n)).sort((a, b) => a.n.length - b.n.length).slice(0, max).map(x => maj(x.p)) }
  return { NOMS: [...Object.keys(R), 'Autre'], trouve, slug, lire, manque, propose, sansAccent, maj };
})();
if (typeof module !== 'undefined') module.exports = Rayon;
