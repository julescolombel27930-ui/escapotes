// Sons de l'app, fabriqués en direct par le navigateur (Web Audio) : aucun fichier à charger, rien à payer, marche sans réseau.
// Chaque pays a une courte musique originale jouée par des instruments de sa région, puis une ambiance discrète (vagues, vent, grillons).
const Sons=(()=>{
const CLE='escapotes-son',hz=m=>440*2**((m-69)/12);
let ctx=null,mot=null,voulu=null,enCours=null,dernier=0,actif=true;try{actif=localStorage.getItem(CLE)!=='non'}catch{}

// ——— Instruments. moteur(c) marche aussi avec un contexte hors ligne, pour les tests
function moteur(c){
 const sr=c.sampleRate,G=(v,vers)=>{const g=c.createGain();g.gain.value=v;g.connect(vers);return g};
 const lim=c.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;lim.connect(c.destination);
 const sortie=G(.8,lim),conv=c.createConvolver(),ir=c.createBuffer(2,sr*1.6|0,sr);for(let k=0;k<2;k++){const d=ir.getChannelData(k);let l=0;for(let i=0;i<d.length;i++){l+=.35*((Math.random()*2-1)-l);d[i]=l*Math.exp(-i/sr*4.2)}}conv.buffer=ir;conv.connect(G(.55,sortie));
 const bruit=c.createBuffer(1,sr*2,sr);{const d=bruit.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const cache=new Map(),garde=(k,f)=>{let b=cache.get(k);if(!b){b=f();cache.set(k,b)}return b};
 const tampon=(n,f)=>{const b=c.createBuffer(1,n,sr),y=b.getChannelData(0);f(y);let m=1e-6;for(const v of y)m=Math.max(m,Math.abs(v));const fin=Math.min(n,sr*.03|0);for(let i=0;i<n;i++)y[i]=y[i]/m*(i>n-fin?(n-i)/fin:1);return b};
 // Corde pincée (Karplus-Strong). br : brillance de l'attaque, d : douceur, T : durée de vie
 const corde=(f,{br,d,T,buzz=0})=>tampon(Math.min(sr*3,sr*T*1.15)|0,y=>{const D=sr/f-d,N=Math.floor(D),fr=D-N,g=10**(-3/(f*T)),ex=new Float32Array(N);let l=0,mo=0;for(let i=0;i<N;i++){l+=br*((Math.random()*2-1)-l);ex[i]=l;mo+=l/N}const P=Math.max(1,N*.17|0),s=new Float32Array(y.length+N+2),o=N+2;
  for(let i=0;i<y.length;i++){const v=(i<N?(ex[i]-mo)-(i>=P?(ex[i-P]-mo)*.7:0):0)+g*((1-fr)*(s[i-N+o]||0)+fr*(s[i-N-1+o]||0));y[i]=v;s[i+o]=(1-d)*v+d*(i?y[i-1]:0)}if(buzz)for(let i=0;i<y.length;i++)y[i]=Math.tanh(y[i]*buzz)});
 // Lame ou cloche : somme de partiels [rapport, force, durée]
 const lame=(f,p)=>tampon(Math.min(4,Math.max(...p.map(x=>x[2]))*1.6)*sr|0,y=>{for(const[r,a,T]of p){const w=2*Math.PI*f*r/sr;if(f*r>sr*.45)continue;for(let i=0;i<y.length;i++)y[i]+=a*Math.sin(w*i)*Math.exp(-i/sr*4.6/T)}const at=sr*.002|0;for(let i=0;i<at;i++)y[i]*=i/at});
 const joueB=(b,t,v,vers,o={})=>{const s=c.createBufferSource();s.buffer=b;if(o.cents)s.detune?s.detune.value=o.cents:s.playbackRate.value=2**(o.cents/1200);if(o.pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.pan;p.connect(vers);vers=p}s.connect(G(v,vers));s.start(t);return s};
 const CORDES={guitare:{br:.5,d:.42,T:2},koto:{br:.85,d:.28,T:2.4},oud:{br:.55,d:.5,T:1.2,double:6},sitar:{br:.95,d:.18,T:2.6,buzz:2.2},mando:{br:.9,d:.33,T:.9,double:7},banjo:{br:1,d:.36,T:.6},kora:{br:.7,d:.38,T:2},uku:{br:.6,d:.45,T:.8},santur:{br:1,d:.24,T:1.5,double:8}};
 const LAMES={marimba:[[1,1,.7],[3.93,.28,.16],[9.2,.08,.05]],kalimba:[[1,1,1.3],[2,.1,.6],[5.4,.16,.14]],gamelan:[[1,1,2.4],[1.007,.8,2.4],[2.76,.4,1.1],[5.4,.16,.5]],steel:[[1,1,.9],[2.004,.7,.6],[3.01,.3,.35],[4.2,.1,.2]],cloche:[[1,1,1.8],[2.76,.45,.8],[5.4,.2,.35]]};
 const env=(g,t,d,v,a=.03,r=.09)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setValueAtTime(v,Math.max(t+a,t+d-r));g.gain.linearRampToValueAtTime(0,t+d+r)};
 const osc=(type,f,t,d,vers,cents=0)=>{const o=c.createOscillator();if(typeof type==='string')o.type=type;else o.setPeriodicWave(type);o.frequency.value=f;o.detune.value=cents;o.connect(vers);o.start(t);o.stop(t+d+.25);return o};
 const cuivre=c.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.62,.42,.22,.12,.07,.03,.02]));
 const filtre=(type,f,q,vers)=>{const x=c.createBiquadFilter();x.type=type;x.frequency.value=f;x.Q.value=q;x.connect(vers);return x};
 const souffle=(t,d,vers)=>{const s=c.createBufferSource();s.buffer=bruit;s.loop=true;s.connect(vers);s.start(t,Math.random());s.stop(t+d);return s};
 const TENUS={
  accordeon(f,t,d,v,x){const g=G(0,x),l=filtre('lowpass',2100,.6,g);env(g,t,d,v*.34,.025,.05);osc('sawtooth',f,t,d,l,-7);osc('sawtooth',f,t,d,l,7);osc('square',f/2,t,d,G(.35,l))},
  flute(f,t,d,v,x){const g=G(0,x);env(g,t,d,v*.75,.06,.08);const a=osc('sine',f,t,d,g),b=osc('triangle',f,t,d,G(.25,g)),l=c.createOscillator(),lg=c.createGain();l.frequency.value=5.2;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(11,t+Math.min(.45,d));l.connect(lg);for(const o of[a,b]){lg.connect(o.detune);o.detune.setValueAtTime(-35,t);o.detune.linearRampToValueAtTime(0,t+.07)}l.start(t);l.stop(t+d+.25);souffle(t,d+.1,filtre('bandpass',f*2,2.5,G(.12,g)))},
  cor(f,t,d,v,x){const g=G(0,x);env(g,t,d,v*.55,.11,.14);osc(cuivre,f,t,d,filtre('lowpass',f*6,.5,g))},
  didge(f,t,d,v,x){const g=G(0,x);env(g,t,d,v*.9,.05,.08);const p=filtre('bandpass',420,3.2,g),q=filtre('lowpass',240,1,g),o=osc('sawtooth',f,t,d,p);o.connect(q);for(let k=0;k<d/.2;k++)p.frequency.setTargetAtTime([420,900,520,1300,600][k%5],t+k*.2,.045)}};
 const note=(i,m,t,d,v,x,pan=0)=>{const f=hz(m);if(TENUS[i])return TENUS[i](f,t,d,v,x);const k=CORDES[i];if(k){const b=garde(i+m,()=>corde(f,k));joueB(b,t,v*.6,x,{pan});if(k.double)joueB(b,t+.011,v*.42,x,{cents:k.double,pan})}else joueB(garde(i+m,()=>lame(f,LAMES[i])),t,v*.5,x,{pan})};
 // Percussions
 const peau=(t,f,d,v,x,cl=.3)=>{const g=G(0,x),o=c.createOscillator();o.frequency.setValueAtTime(f*1.7,t);o.frequency.exponentialRampToValueAtTime(f,t+.05);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);o.start(t);o.stop(t+d+.02);if(cl)grain(t,.03,f*8,1,v*cl,x)};
 const grain=(t,d,f,q,v,x,type='bandpass')=>{const g=G(0,x);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);souffle(t,d+.02,filtre(type,f,q,g))};
 const PERC={b:(t,x)=>peau(t,72,.28,.75,x),t:(t,x)=>{peau(t,240,.1,.3,x,.8)},s:(t,x)=>grain(t,.07,6500,.6,.2,x,'highpass'),c:(t,x)=>{for(const k of[0,.011,.024])grain(t+k,.06,1500,1.3,.4,x)},k:(t,x)=>joueB(garde('bois',()=>lame(1150,[[1,1,.09],[2.4,.4,.04]])),t,.3,x),g:(t,x)=>joueB(garde('gong',()=>lame(98,[[1,1,3.4],[1.49,.7,2.6],[2.03,.6,2.2],[2.74,.45,1.6],[4.1,.2,.8]])),t,.55,x),n:(t,x)=>{for(let k=0;k<4;k++)joueB(garde('grelot'+k,()=>lame(3900+k*730,[[1,1,.16],[1.51,.6,.1]])),t+k*.006,.07,x,{pan:k/4-.4})},w:(t,x)=>joueB(garde('vache',()=>lame(590,[[1,1,.5],[1.48,.7,.4],[2.12,.35,.2],[3.3,.15,.12]])),t,.2,x,{pan:Math.random()*1.4-.7})};
 // n règle le volume pour que toutes les musiques sonnent aussi fort.
 // Partition : « note+note/durée », en demi-tons au-dessus de r ; « . » = silence ; u = durée d'une unité
 const voix=(txt,i,r,u,t0,v,x,gratte=.014)=>{let t=t0;for(const j of txt.split(' ')){const[n,d='1']=j.split('/'),D=d*u;if(n!=='.')n.split('+').forEach((q,k)=>note(i,r+ +q,t+k*gratte,D*.94,v*(n.includes('+')?.62:1),x,((+q%7)/7-.4)*.5));t+=D}return t-t0};
 const musique=(o,t,x)=>{x=G(o.n||1,x);let d=0;for(let k=0;k<(o.x||1);k++){const u=o.u*(o.acc||1)**k,L=voix(o.m,o.i,o.r,u,t+d,o.v||.8,x,o.g);if(o.b)voix(o.b,o.j||o.i,o.r,u,t+d,(o.v||.8)*.5,x);if(o.p)for(let q=0,T=0;T<L-u*.5;q++,T=q*u){const f=PERC[o.p[q%o.p.length]];if(f)f(t+d+T,x)}d+=L}return d};
 const oiseau=(t,x,pan)=>{const g=G(0,x),o=c.createOscillator(),f=2400+Math.random()*1800,n=2+Math.random()*4|0;o.connect(g);for(let k=0;k<n;k++){const a=t+k*.13;o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(f*(1.15+Math.random()*.3),a+.05);g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.055,a+.015);g.gain.linearRampToValueAtTime(0,a+.09)}o.start(t);o.stop(t+n*.13+.1)};
 const AMB={
  vagues(t,d,x){const g=G(.16,x),l=filtre('lowpass',700,.3,g);souffle(t,d,l);for(let k=0;k*4.6<d;k++){const a=t+k*4.6;g.gain.setTargetAtTime(.3,a+.6,.7);g.gain.setTargetAtTime(.07,a+2.3,.9);l.frequency.setTargetAtTime(1700,a+.6,.6);l.frequency.setTargetAtTime(480,a+2.2,.8)}},
  vent(t,d,x){const g=G(.12,x),l=filtre('bandpass',420,1.6,g);souffle(t,d,l);for(let k=0;k*2.1<d;k++){l.frequency.setTargetAtTime(300+Math.random()*480,t+k*2.1,.9);g.gain.setTargetAtTime(.1+Math.random()*.17,t+k*2.1,.9)}},
  grillons(t,d,x){for(const[f,p,pan]of[[4300,.62,.5],[4750,.87,-.5]]){const g=G(0,x),o=c.createOscillator();o.frequency.value=f;o.connect(g);for(let a=t+Math.random()*.4;a<t+d;a+=p)for(let k=0;k<3;k++){g.gain.setValueAtTime(0,a+k*.05);g.gain.linearRampToValueAtTime(.022,a+k*.05+.012);g.gain.linearRampToValueAtTime(0,a+k*.05+.034)}o.start(t);o.stop(t+d)}},
  oiseaux(t,d,x){for(let a=t+.5;a<t+d-1;a+=1.3+Math.random()*2.6)oiseau(a,x)}};
 const M=(i,l,t,x,v=.5)=>{for(const[m,a]of l)note(i,m,t+a,.3,v,x)};
 const EFFETS={
  tic:(t,x)=>joueB(garde('tic',()=>lame(1250,[[1,1,.05],[2.7,.3,.02]])),t,.09,x),
  vu:(t,x)=>{peau(t,95,.16,.55,x,.6);M('marimba',[[72,.05],[79,.14]],t,x,.6)},
  env:(t,x)=>M('kalimba',[[76,0],[83,.09],[88,.18]],t,x,.55),
  retire:(t,x)=>M('marimba',[[67,0],[60,.1]],t,x,.45),
  ok:(t,x)=>M('kalimba',[[72,0],[76,.07],[79,.14],[84,.21]],t,x,.6),
  note:(t,x)=>M('cloche',[[84,0],[79,.17]],t,x,.4),
  erreur:(t,x)=>M('marimba',[[51,0],[50,.13]],t,x,.7),
  avion:(t,x,d=.95)=>{const g=G(0,x),l=filtre('bandpass',260,.8,g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.34,t+d*.55);g.gain.linearRampToValueAtTime(0,t+d+.25);l.frequency.setValueAtTime(260,t);l.frequency.exponentialRampToValueAtTime(1900,t+d*.6);l.frequency.exponentialRampToValueAtTime(420,t+d+.25);souffle(t,d+.3,l)},
  des:(t,x)=>{for(let k=0,a=0;a<1.75;k++,a+=.055+k*.0065)joueB(garde('de'+k%3,()=>lame(900+k%3*210,[[1,1,.06],[2.3,.5,.03]])),t+a,.24,x,{pan:Math.sin(k)*.6});M('cloche',[[79,1.95],[84,2.05],[91,2.15]],t,x,.4)},
  caisse:(t,x)=>{grain(t,.05,3200,1,.3,x);grain(t+.09,.05,2300,1,.3,x);M('cloche',[[88,.15],[93,.21]],t,x,.6);for(let k=0;k<5;k++)joueB(garde('piece'+k%2,()=>lame(4200+k%2*650,[[1,1,.12],[1.6,.5,.08]])),t+.3+k*.055,.07,x)},
  fete:(t,x)=>{musique({i:'steel',r:72,u:.11,v:.8,m:'0 4 7 12/2 7 12/4'},t,x);for(const a of[.35,1.05,1.7,2.4]){const g=G(0,x),o=c.createOscillator();o.frequency.setValueAtTime(700,t+a-.35);o.frequency.exponentialRampToValueAtTime(2300,t+a);g.gain.setValueAtTime(.03,t+a-.35);g.gain.linearRampToValueAtTime(0,t+a);o.connect(g);o.start(t+a-.35);o.stop(t+a);peau(t+a,58,.5,.5,x,.4);for(let k=0;k<9;k++)grain(t+a+.08+Math.random()*.5,.03,4000+Math.random()*3000,2,.13,x)}}};
 return{c,sortie,conv,G,musique,AMB,EFFETS}}

// ——— Musiques, une par région du monde. Phrases originales sur les gammes et les rythmes de chaque région
const MUS={
 musette:{n:.8,i:'accordeon',r:69,u:.255,v:.62,m:'7/2 8 7 3 5 3/2 2 0/3 -1 2 5 3 2 -1 0/3 7 8 11 12/3',b:'-12 3+7 3+7 -12 3+7 3+7 -7 5+8 5+8 -12 3+7 3+7 -5 -1+5 -1+5 -5 -1+5 -1+5 -12 3+7 3+7 -5 -1+5 -1+5 -12+0/3'},
 flamenco:{n:2,i:'guitare',r:52,u:.19,g:.026,m:'0+7+12+16+19/2 0+7+12+16+19 1+8+13+17/2 1+8+13+17 3+10+15+19/2 3+10+15+19 1+8+13+17/2 20 17 16 13 12/2 16 13 12 10 8 7 0+7+12+16+19/5',p:'c..c..c.c.c.'},
 fado:{n:2,i:'guitare',r:57,u:.175,m:'0 7 12 15 19 15 12 7 -4 3 8 12 15 12 8 3 -5 2 7 11 14 17 14 11 0+7+12+15/6',b:'24/3 22 20/2 19/2 20/2 19/2 15/4 14/2 17/2 14/2 11/2 12/6',j:'mando'},
 tarentelle:{n:1.8,i:'mando',r:64,u:.13,x:2,acc:.92,m:'0 0 0 3 2 0 2 2 2 5 3 2 3 3 3 7 5 3 2 3 2 0/3',b:'-12/3 -5/3 -5/3 -10/3 -9/3 -5/3 -5/3 -12/3',j:'guitare',p:'s.ss.s'},
 celte:{n:.65,i:'kora',r:62,u:.165,m:'0 2 4 7/2 9 7 4 2 0/2 2 4 7 9 12/2 14 12 9 7 9/2 7 4/2 2 0/4',b:'-12+-5/12 -10+-3/12 -12+-5/10',j:'flute'},
 alpin:{n:.65,i:'cor',r:53,u:.21,m:'0/3 4/2 7/3 12/5 10/1 7/2 4/2 7/3 0/6',p:'w..w.....w....w.'},
 fanfare:{n:.65,i:'accordeon',r:65,u:.18,v:.6,m:'0 4 7/2 9/2 7/2 4 5 7/2 2/2 5/2 4 2 0/2 7/2 12/4',b:'-12 4+7 -5 4+7 -12 4+7 -5 4+7 -12 4+7 -10 5+11 -5 5+11 -12 4+7 -5 4+7 -12+0+4/4',p:'b.s.'},
 nordique:{n:.45,i:'kalimba',r:69,u:.23,v:.9,m:'0/2 7/2 10 12/4 7/2 5 3/2 5 7/4 0/2 3 0/6',b:'-12/9 -4/9 -12/10',j:'flute'},
 slave:{n:1.8,i:'mando',r:57,u:.17,x:2,acc:.78,m:'0/2 2 3 2 2 0/2 7 7 8 7 5 5 3/2 2 3 5 3 2 -1 0/4',b:'-12 0+3 -5 0+3 -12 0+3 -5 0+3 -7 5+8 -12 3+7 -5 -1+5 -5 -1+5 -12 0+3 0+3/2',j:'guitare'},
 balkan:{n:1.05,i:'mando',r:62,u:.125,m:'0 0 0 1 1 4 4 5 5 5 4 4 1 1 4 4 4 5 5 7 7 8 8 7 5 4 5 4 1/3 4/2 1/2 0/7',b:'-12/3 -5/2 -5/2 -7/3 -12/2 -12/2 -12/3 -7/2 -7/2 -12/3 -5/2 -5/2 -11/3 -5/4 -12/7',j:'oud',p:'b..t.t.'},
 oriental:{n:1,i:'oud',r:50,u:.165,v:.95,m:'0/2 1 4 5/2 4 1 4/2 5 7 8/2 7 5 7 8 7 5 4 5 4 1 0/2 -1 1 0/4',b:'-12/8 -12/8 -7/8 -12/6',p:'bt.tb.t.'},
 mandingue:{n:.95,i:'kora',r:65,u:.135,m:'0 7 12 16 12 7 4 7 -5 4 7 12 9 7 4 2 0 7 12 16 19 16 12 7 5 9 12 17 16 12 9 7 0+7+12+16/6',b:'-12/8 -17/8 -12/8 -7/8 -12/6',p:'b.t.btt.'},
 afrique:{n:.8,i:'marimba',r:60,u:.15,v:.95,m:'0 4 7 12 9 7 4 7 5 9 12 17 14 12 9 12 7 11 14 19 17 14 11 7 12 9 7 4 0/4',b:'-12 . . -5 . . -12 . -7 . . 0 . . -7 . -5 . . 2 . . -5 . -12 . . -5 -12/4',p:'b.s.t.sb'},
 inde:{n:.65,i:'sitar',r:61,u:.18,v:.75,m:'0/2 1 4 5/2 4 5 7/2 8 7 5 4 5 7 8/2 11 12/3 11 8 7 5 4 1 0/5',b:'-12 -5 0 0 -12 -5 0 0 -12 -5 0 0 -12 -5 0 0 -12 -5 0 0 -12 -5 0 0 -12 -5 0 0 -12/3',p:'b.tt.bt.'},
 chine:{n:1.6,i:'koto',r:62,u:.175,m:'12 9 7 4 2 0 2 4 7/3 9 12 14 16/3 14 12 9/2 12 9 7 4 2 4 0/6',b:'-12+-5/8 -12+-5/8 -8+-3/8 -12/6',p:'g...............k...k...k.......'},
 japon:{n:.62,i:'koto',r:62,u:.25,v:.9,m:'0/2 1 5/2 7/2 10 12/4 10 7 5 1/2 5 1 0/6',b:'./5 12/8 ./3 0/7',j:'flute'},
 coree:{n:.95,i:'koto',r:57,u:.21,v:.9,m:'0/2 5/2 7/2 10 7 5/2 3 5 7/2 10 12 10/2 7 5 0/5',b:'-12/6 -12/6 -7/6 -12/6',p:'b..t.b.t.b..'},
 siam:{n:1.6,i:'santur',r:67,u:.145,m:'0 2 4 7 9 7 4 2 4 7 9 12 14 12 9 7 9 9 7 7 4 4 2 2 0/2 7/2 12/4',b:'-12/4 -5/4 -12/4 -5/4 -3/4 -5/4 -12/6',j:'gamelan',p:'k...s...'},
 gamelan:{n:.8,i:'gamelan',r:60,u:.165,v:.75,m:'0 3 1 3 7 3 8 7 12 8 7 3 8 7 3 1 0 3 1 3 7 8 12 8 7/2 3/2 0/5',b:'-12/8 -5/8 -12/8 -9/4 -12/5',p:'g.......k...k...'},
 austral:{n:.45,i:'didge',r:38,u:.2,v:.9,m:'0/7 ./1 0/3 0/3 ./1 0/8',p:'k.k.kk.kk.k.k.kk'},
 pacifique:{n:1.2,i:'uku',r:67,u:.165,g:.017,m:'0+4+9/2 0+4+9 0+4+9 . 0+4+9 5+9+12/2 5+9+12 5+9+12 . 5+9+12 7+11+14/2 7+11+14 7+11+14 . 7+11+14 0+4+9/2 0+4+9 0+4+7+12/5',b:'12/3 9 7/2 9/3 12 14/2 14/3 11 9/2 7/8',j:'steel',p:'b.sss.s'},
 country:{n:.9,i:'banjo',r:55,u:.105,v:.9,m:'0 4 7 12 7 4 7 12 14 12 7 4 7 12 7 4 5 9 12 17 12 9 12 17 16 12 9 5 9 12 9 5 7 11 14 19 14 11 14 17 16 12 7 4 3 4 0/2 0+7+12+16/6',b:'-12/4 -5/4 -12/4 -5/4 -7/4 0/4 -7/4 0/4 -5/4 2/4 -12/4 -5/4 -12/4',j:'guitare',p:'b.s.'},
 mariachi:{n:.9,i:'marimba',r:67,u:.155,m:'0+4 0+4 5+9 4+7/2 2+5 0+4 -1+2 0+4 2+5/3 2+5 2+5 7+11 5+9/2 4+7 2+5 4+7 5+9 0+4/3 7 9 11 12/4',b:'-12 0+4+7 0+4+7 -5 0+4+7 0+4+7 -5 -1+5 -1+5 -10 -1+5 -1+5 -5 -1+5 -1+5 -10 -1+5 -1+5 -5 -1+5 -1+5 -12 0+4+7 0+4+7 -5 -1+5 -1+5 -12+0+4/4',j:'guitare',p:'b.sbs.'},
 caraibes:{n:.85,i:'steel',r:64,u:.14,m:'0 . 4 7/2 9 7 4 5 . 9 12/2 9 5 9 7 . 11 14/2 12 11 9 7/3 4/2 0/4',b:'-12 . . -5 . . -12 . -7 . . 0 . . -7 . -5 . . 2 . . -5 . -12 . -5 . -12/4',j:'marimba',p:'bs.sbs.s'},
 samba:{n:.5,i:'guitare',r:50,u:.13,g:.01,m:'0+7+10+14/2 0+7+10+14/3 0+7+10+14/3 -2+5+9+14/2 -2+5+9+14/3 -2+5+9+14/3 -4+3+7+12/2 -4+3+7+12/3 -4+3+7+12/3 -5+2+5+11/2 -5+2+5+11/3 -5+2+5+11/3 0+7+10+14/6',b:'26/3 24 22/2 21/4 19/6 21/2 19/3 17 15/2 14/4 17/2 14/2 14/8',j:'flute',p:'bssbsbss'},
 andes:{n:.38,i:'flute',r:69,u:.18,v:.7,m:'0/2 3 5 7/3 5 3 0/2 -2/2 0/4 7/2 10 7 5/3 3 5 3 0/6',b:'0+3+7 . 0+3+7 0+3+7 -2+3+7 . -2+3+7 -2+3+7 -4+0+3 . -4+0+3 -4+0+3 0+3+7 . 0+3+7 0+3+7 -2+3+7 . -2+3+7 -2+3+7 0+3+7 . 0+3+7 0+3+7 0+3+7/4',j:'uku',p:'b..b.b..'},
 tango:{n:1,i:'accordeon',r:64,u:.2,v:.62,m:'0 . 0 3 2 0 -1 0/3 7/2 8 7 5 3 2/3 5 3 2 -1 0/2 7 0/3',b:'-12+0+3 . -12+0+3 . -12+0+3 . -12+0+3 -5+-1+2 -12+0+3 . -12+0+3 . -7+0+5 . -7+0+5 . -5+-1+2 . -5+-1+2 . -5+-1+2 . -12+0+3 -5+-1+2 -12+0+3',j:'guitare'},
 perse:{n:.9,i:'santur',r:62,u:.105,m:'7 7 7 7 8 8 7 7 5 5 7 7 5 5 4 4 5 5 4 4 1 1 4 4 5 5 7 7 8 8 11 11 12 12 11 8 7 5 4 1 0/6',b:'-12/8 -5/8 -12/8 -7/8 -5/8 -12/6',j:'oud',p:'b..tb.t.'},
 steppe:{n:.9,i:'oud',r:55,u:.12,v:.95,m:'0 0+7 0+7 0 0+7 0+7 3 3+10 3+10 5 5+12 5+12 7 7+14 7+14 10 7+14 7+14 5 5+12 5+12 3 3+10 3+10 0 0+7 0+7 -2 0+7 -2+5 0+7/6',p:'b.tb.t'},
 neige:{n:1.3,i:'cloche',r:72,u:.19,v:.6,m:'0 4 7 12/2 11 9 7 5 9 12 17/2 16 14 12 7 11 14 19 17 14 12/6',b:'-12+4/8 -7+5/8 -5+2/6 -12+4/6',j:'kalimba',p:'n.n.n.n.'}};
const CARTE={};for(const[k,v]of Object.entries({musette:'FR BE LU MC',flamenco:'ES AD',fado:'PT CV',tarentelle:'IT VA SM MT',celte:'IE GB',alpin:'CH AT LI SI',fanfare:'DE NL',nordique:'IS NO SE FI DK GL EE LV LT',slave:'RU UA BY PL CZ SK HU',balkan:'GR CY AL MK BG RS BA ME HR XK RO MD TR',oriental:'MA DZ TN LY EG JO SA AE QA BH KW OM YE IQ SY LB PS IL MR SD DJ SO',mandingue:'SN ML GM GN GW BF NE CI LR SL GH TG BJ NG',afrique:'ZA AO BW BI CM CF KM CG CD GQ ER SZ ET GA KE LS MG MW MU YT MZ NA UG RE RW ST SC SS TZ TD ZM ZW',inde:'IN NP BD LK PK BT MV',chine:'CN TW HK MO',japon:'JP',coree:'KR KP',siam:'TH VN KH LA MM',gamelan:'ID MY SG BN TL PH',austral:'AU',pacifique:'NZ FJ MH SB KI FM NR NC PW PG PF WS TO TV VU',country:'US CA',mariachi:'MX GT HN SV NI CR PA BZ',caraibes:'CU JM DO HT TT BB BS AG DM GD KN LC VC AW CW PR GY SR GP MQ GF VE',samba:'BR',andes:'PE BO EC CL CO',tango:'AR UY PY',perse:'IR AF GE AM AZ',steppe:'KZ KG MN UZ TM TJ'}))for(const c of v.split(' '))CARTE[c]=k;
const FOND={plage:'vagues',ile:'vagues',port:'vagues',desert:'vent',jungle:'oiseaux',savane:'grillons',montagne:'vent',nord:'vent',steppe:'vent'},FONDP={};for(const[k,v]of Object.entries({vagues:'MV CU NZ PT GR AU',vent:'IS NO CH MA EG JO AE PE CL NP',grillons:'KE ZA MG',oiseaux:'BR ID KH LK LA VN TH IN'}))for(const c of v.split(' '))FONDP[c]=k;
const choix=k=>{const d=DEST(k),ski=d.type==='ski';return{mus:ski?'neige':CARTE[d.cc]||'nordique',fond:ski?'vent':d.rando?'oiseaux':d.type==='bivouac'?({mer:'vagues',savane:'grillons',foret:'grillons',lac:'grillons'}[d.sc]||'vent'):d.type==='mer'?'vagues':d.type==='nature'?'oiseaux':d.type==='ville'||d.type==='region'?'':FONDP[d.cc]||FOND[TYPEOF[d.cc]]||''}};

// ——— Lecture. Le navigateur n'autorise le son qu'après un premier geste
function prete(){if(!ctx){const A=self.AudioContext||self.webkitAudioContext;if(!A)return false;
  // Sur iPhone : se mélange à la musique en cours et respecte le mode silencieux
  try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
  ctx=new A;mot=moteur(ctx)}if(ctx.state!=='running')ctx.resume?.().catch(()=>{});return true}
const geste=()=>{if(!actif||document.hidden)return;if(prete()&&voulu&&!enCours)lance(voulu)};
for(const e of['pointerup','touchend','keydown'])addEventListener(e,geste,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend?.().catch(()=>{});else if(actif)ctx.resume?.().catch(()=>{})});
function lance(k){coupe();const{mus,fond}=choix(k),t=ctx.currentTime+.12,g=mot.G(1,mot.sortie);g.connect(mot.G(.32,mot.conv));const d=mot.musique(MUS[mus],t,g);
 if(fond){const f=mot.G(0,g),D=d+22;f.gain.setValueAtTime(0,t);f.gain.linearRampToValueAtTime(1,t+1.5);f.gain.setValueAtTime(1,t+D-5);f.gain.linearRampToValueAtTime(0,t+D);mot.AMB[fond](t,D,f)}enCours={g,k}}
function coupe(){if(!enCours)return;const{g}=enCours,t=ctx.currentTime;enCours=null;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.35);setTimeout(()=>g.disconnect(),500)}
const joue=(n,d)=>{if(!actif||!ctx||ctx.state!=='running'||document.hidden)return;dernier=performance.now();const g=mot.G(1,mot.sortie);g.connect(mot.G(.14,mot.conv));mot.EFFETS[n](ctx.currentTime+.005,g,d);setTimeout(()=>g.disconnect(),6000)};
// Un petit « tic » pour les boutons qui n'ont pas déjà leur propre son
addEventListener('click',e=>{if(e.target.closest?.('button,a,label,summary')&&performance.now()-dernier>90)joue('tic')});
return{joue,choix,moteur,MUS,get actif(){return actif},get etat(){return{ctx:ctx?.state||null,enCours:enCours?.k||null}},
 pays(k){voulu=k;if(!actif||!ctx||document.hidden)return;prete();lance(k)},
 stopPays(){voulu=null;coupe()},
 bascule(){actif=!actif;try{localStorage.setItem(CLE,actif?'oui':'non')}catch{}if(actif){prete();if(voulu)lance(voulu);else joue('ok')}else coupe();return actif}}})();
