// Globe et carte plate, sur deux canvas : fond (pays) et dessus (avions, repères)
class World{
 // Lit une couleur de css/app.css sans passer par un élément : Safari sur iPhone se trompe quand la carte est cachée, et le globe devenait tout blanc
 static teinte(n){const r=document.documentElement,t=r.dataset.theme,nuit=t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches,v=getComputedStyle(r).getPropertyValue(n).trim(),m=v.match(/^light-dark\((.*)\)$/s);if(!m)return v;let p=0,i=0;for(;i<m[1].length;i++){const c=m[1][i];if(c==='(')p++;else if(c===')')p--;else if(c===','&&!p)break}return(nuit?m[1].slice(i+1):m[1].slice(0,i)).trim()}
 constructor(base,over,o){Object.assign(this,{base,over,o});this.b=base.getContext('2d');this.v=over.getContext('2d');this.rot=[-12,-24];this.k=1;this.mode='globe';this.ty=0;this.vel=[0,0];this.pad={l:0,t:0,r:0,b:0};this.auto=!matchMedia('(prefers-reduced-motion:reduce)').matches;this.calm=!this.auto;this.dirty=true;this.moving=0;this.arcs=[];this.pins=[];this.hover=null;this.lo=[];this.hi=null;
  this.puffs=Array.from({length:11},(_,i)=>({lon:i*34+((i*53)%20),lat:((i*41)%96)-46,s:.6+((i*7)%5)/7}));
  this.ro=new ResizeObserver(()=>this.size());this.ro.observe(base.parentElement);this.bind();this.raf=requestAnimationFrame(t=>this.tick(t))}
 async load(){const get=async(u)=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r.json()};
  const prep=(topo)=>{const f=topojson.feature(topo,topo.objects.countries).features;for(const x of f)x.cc=this.o.code(x);
   // Les données dessinent la France et l'outre-mer d'un seul tenant : on rend chaque morceau à son territoire
   const fr=f.find(x=>x.cc==='FR');if(fr?.geometry.type==='MultiPolygon'){const zone=([x,y])=>x<-50&&y<7?'GF':x<-50&&y<15.2?'MQ':x<-50?'GP':x>50?'RE':x>40?'YT':'FR',g={};for(const p of fr.geometry.coordinates)(g[zone(p[0][0])]=g[zone(p[0][0])]||[]).push(p);f.splice(f.indexOf(fr),1,...Object.entries(g).map(([cc,c])=>({...fr,cc,geometry:{type:'MultiPolygon',coordinates:c}})))}
   for(const x of f)x.b=d3.geoBounds(x);return{f,mesh:topojson.mesh(topo,topo.objects.countries,(a,b)=>a!==b)}};
  this.lo=prep(await get('data/countries-110m.json'));this.dirty=true;
  get('data/countries-50m.json').then(t=>{this.hi=prep(t);this.dirty=true}).catch(()=>{})}
 size(){const p=this.base.parentElement,d=Math.min(devicePixelRatio||1,2);this.w=p.clientWidth;this.h=p.clientHeight;for(const c of[this.base,this.over]){c.width=this.w*d;c.height=this.h*d;c.style.width=this.w+'px';c.style.height=this.h+'px'}this.b.setTransform(d,0,0,d,0,0);this.v.setTransform(d,0,0,d,0,0);this.css();this.dirty=true}
 css(){const g=World.teinte;this.colors={sea1:g('--sea1'),sea2:g('--sea2'),grid:g('--grid'),land:g('--land'),edge:g('--edge'),halo:g('--halo'),ink:g('--ink')};this.dirty=true}
 get box(){const{l,t,r,b}=this.pad,w=this.w-l-r,h=this.h-t-b;return{cx:l+w/2,cy:t+h/2,w,h}}
 proj(){const{cx,cy,w,h}=this.box;
  if(this.mode==='globe'){this.R=Math.min(w,h)/2*.94*this.k;return d3.geoOrthographic().rotate(this.rot).scale(this.R).translate([cx,cy]).clipAngle(90).precision(.6)}
  const s=Math.max(Math.min(w/5.7,h/2.75),h/4.6)*this.k;this.R=s;const p=d3.geoNaturalEarth1().rotate([this.rot[0],0]).scale(s).translate([cx,cy]);const y=p([-this.rot[0],-this.rot[1]])[1];p.translate([cx,cy-(y-cy)]);return p}
 draw(){if(!this.w||!this.colors)return;const c=this.b,P=this.P=this.proj(),path=d3.geoPath(P,c),{cx,cy}=this.box,k=this.colors;c.clearRect(0,0,this.w,this.h);
  if(this.mode==='globe'){const g=c.createRadialGradient(cx,cy,this.R*.96,cx,cy,this.R*1.13);g.addColorStop(0,k.halo);g.addColorStop(1,k.halo.replace(/[\d.]+\)$/,'0)'));c.fillStyle=g;c.beginPath();c.arc(cx,cy,this.R*1.13,0,7);c.fill()}
  const g=c.createRadialGradient(cx-this.R*.35,cy-this.R*.4,this.R*.1,cx,cy,this.R*(this.mode==='globe'?1:2.8));g.addColorStop(0,k.sea1);g.addColorStop(1,k.sea2);c.fillStyle=g;c.beginPath();path({type:'Sphere'});c.fill();
  c.strokeStyle=k.grid;c.lineWidth=1;c.beginPath();path(this.grat||(this.grat=d3.geoGraticule().step([20,20])()));c.stroke();
  const still=!this.moving&&this.hi,S=still?this.hi:this.lo;if(!S.f)return;
  const by=new Map();for(const f of S.f){const col=this.o.color(f.cc)||k.land;if(!by.has(col))by.set(col,[]);by.get(col).push(f)}
  for(const[col,fs]of by){c.fillStyle=col;c.beginPath();for(const f of fs)path(f);c.fill()}
  c.strokeStyle=k.edge;c.lineWidth=still?.9:.7;c.lineJoin='round';c.beginPath();path(S.mesh);c.stroke();
  // Petites îles et territoires : une pastille
  for(const q of this.o.dots){const[x,y]=P([q.lon,q.lat])||[];if(x==null||!this.vis(q.lon,q.lat))continue;c.fillStyle=this.o.color(q.cc)||k.land;c.strokeStyle=k.edge;c.beginPath();c.arc(x,y,Math.min(6,2.4+this.k*.7),0,7);c.fill();c.stroke()}
  // Lieux : tous les points d'abord, puis les noms qui ne recouvrent ni un point, ni un repère, ni un autre nom
  this.poses=[];if(this.k>=3.2&&this.o.lieux){const vus=[],pris=[];for(const q of this.o.lieux()){if(!this.vis(q.lon,q.lat))continue;const p=P([q.lon,q.lat]);if(!p||p[0]<-20||p[1]<-20||p[0]>this.w+20||p[1]>this.h+20)continue;vus.push([q,p[0],p[1]]);this.poses.push([q.k,p[0],p[1]])}
   c.strokeStyle='#07272e';c.lineWidth=1.4;for(const[q,x,y]of vus.slice().reverse()){c.fillStyle=q.c;c.beginPath();c.arc(x,y,4.5,0,7);c.fill();c.stroke()}
   if(this.k>=4.6){for(const n of this.pins||[]){const p=P([n.lon,n.lat]);if(p)pris.push([p[0]-15,p[1]-38,p[0]+15,p[1]+2])}
    c.textAlign='left';c.textBaseline='middle';c.font='700 13px Figtree,system-ui,sans-serif';c.lineJoin='round';const croise=(b,z)=>b[0]<z[2]&&b[2]>z[0]&&b[1]<z[3]&&b[3]>z[1];
    for(const[q,x,y]of vus){const w=c.measureText(q.nom).width;for(const b of[[x+8,y-9,x+12+w,y+9],[x-12-w,y-9,x-8,y+9]]){if(pris.some(z=>croise(b,z))||vus.some(([,a,d])=>(a!==x||d!==y)&&croise(b,[a-5,d-5,a+5,d+5])))continue;pris.push(b);c.lineWidth=3.5;c.strokeStyle='rgba(255,255,255,.92)';c.strokeText(q.nom,b[0]+1,y);c.fillStyle='#07272e';c.fillText(q.nom,b[0]+1,y);break}}}}
  if(this.hover){const f=(this.hi||S).f.find(f=>f.cc===this.hover);if(f){c.fillStyle='rgba(255,255,255,.34)';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();path(f);c.fill();c.stroke()}}}
 vis(lon,lat){return this.mode!=='globe'||d3.geoDistance([lon,lat],[-this.rot[0],-this.rot[1]])<1.5}
 overlay(t){const c=this.v,P=this.P;c.clearRect(0,0,this.w,this.h);if(!P)return;
  if(this.mode==='globe'&&this.k<1.7&&this.auto){const o=.5*Math.min(1,(1.7-this.k)*2.4);for(const q of this.puffs){const lon=((q.lon+t/900)%360+540)%360-180,d=d3.geoDistance([lon,q.lat],[-this.rot[0],-this.rot[1]]);if(d>1.42)continue;const[x,y]=P([lon,q.lat]),z=Math.cos(d),r=this.R*.052*q.s*(.45+z*.55);c.globalAlpha=o*Math.min(1,z*2.2);c.fillStyle='#fff';c.beginPath();c.ellipse(x,y,r*2.1,r*.62,0,0,7);c.ellipse(x-r*.5,y-r*.5,r*.85,r*.75,0,0,7);c.ellipse(x+r*.6,y-r*.32,r*.68,r*.6,0,0,7);c.fill()}c.globalAlpha=1}
  c.lineCap='round';this.arcs.forEach((a,i)=>{const I=a.i||(a.i=d3.geoInterpolate(a.a,a.b)),D=a.d||(a.d=d3.geoDistance(a.a,a.b));if(D<.05)return;const lift=this.mode==='globe'?.22:.0,pt=u=>{const g=I(u),q=P(g);if(!q||!this.vis(g[0],g[1]))return null;const{cx,cy}=this.box,h=1+Math.sin(u*Math.PI)*D*lift;return this.mode==='globe'?[cx+(q[0]-cx)*h,cy+(q[1]-cy)*h]:[q[0],q[1]-Math.sin(u*Math.PI)*D*this.R*.12]};
   const per=5200+D*3600,u=this.auto?((t+i*1700)%per)/per:.62;c.strokeStyle=a.c;c.lineWidth=2.4;c.setLineDash([2,7]);c.beginPath();let pen=0,last=null;for(let s=0;s<=30;s++){const q=pt(s/30);if(!q||(last&&Math.hypot(q[0]-last[0],q[1]-last[1])>this.w*.4)){pen=0;last=q;continue}pen?c.lineTo(...q):c.moveTo(...q);pen=1;last=q}c.stroke();c.setLineDash([]);
   const q=pt(u),n=pt(Math.min(1,u+.012));if(q&&n){c.save();c.translate(...q);c.rotate(Math.atan2(n[1]-q[1],n[0]-q[0]));const z=.75+Math.sin(u*Math.PI)*.5;c.scale(z,z);c.fillStyle='#fff';c.strokeStyle='rgba(6,40,46,.55)';c.lineWidth=1.2;c.beginPath();c.moveTo(13,0);c.quadraticCurveTo(10,-3,4,-3);c.lineTo(-3,-12);c.lineTo(-6,-12);c.lineTo(-3,-3);c.lineTo(-8,-2.6);c.lineTo(-11,-6);c.lineTo(-13,-6);c.lineTo(-11.5,0);c.lineTo(-13,6);c.lineTo(-11,6);c.lineTo(-8,2.6);c.lineTo(-3,3);c.lineTo(-6,12);c.lineTo(-3,12);c.lineTo(4,3);c.quadraticCurveTo(10,3,13,0);c.fill();c.stroke();c.restore()}});
  c.textAlign='center';c.textBaseline='middle';for(const p of this.pins){if(!this.vis(p.lon,p.lat))continue;const q=P([p.lon,p.lat]);if(!q)continue;const[x,y]=q,b=this.auto?Math.sin(t/420+p.lon)*2:0;c.fillStyle=p.c;c.strokeStyle=p.s||'#fff';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-5,y-8,x-12,y-12+b,x-12,y-21+b);c.arc(x,y-21+b,12,Math.PI,0);c.bezierCurveTo(x+12,y-12+b,x+5,y-8,x,y);c.fill();c.stroke();c.fillStyle=p.ink||'#07272e';c.font='800 12px Figtree,system-ui,sans-serif';c.fillText(p.n,x,y-20.5+b)}}
 tick(t){const dt=Math.min(60,t-(this.lt||t));this.lt=t;
  if(!document.hidden&&this.w&&this.base.offsetParent){
   if(this.fly){const f=this.fly,u=Math.max(0,Math.min(1,(t-f.t0)/f.ms)),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;this.rot=[f.a[0]+f.d[0]*e,f.a[1]+f.d[1]*e];const dip=f.dip*Math.sin(u*Math.PI);this.k=f.k0+(f.k1-f.k0)*e-dip;this.touch();if(u>=1){this.fly=null;f.done(true)}}
   else if(!this.drag&&(Math.abs(this.vel[0])>.01||Math.abs(this.vel[1])>.01)){this.rot[0]+=this.vel[0]*dt/16;this.rot[1]+=this.vel[1]*dt/16;this.vel=this.vel.map(v=>v*Math.pow(.94,dt/16));this.clamp();this.touch()}
   else if(this.auto&&!this.calm&&!this.drag&&!this.hover){this.rot[0]+=dt*.0055;this.touch()}
   if(this.moving&&t>this.moving){this.moving=0;this.dirty=true}
   if(this.dirty){this.dirty=false;this.draw()}
   this.overlay(t)}
  this.raf=requestAnimationFrame(x=>this.tick(x))}
 touch(){this.moving=performance.now()+160;this.dirty=true}
 clamp(){this.rot[1]=Math.max(-82,Math.min(82,this.rot[1]));this.k=Math.max(.85,Math.min(40,this.k))}
 flyTo(lat,lon,k=2.2,ms=1000,turns=0){this.stop();return new Promise(done=>{let dl=((-lon-this.rot[0])%360+540)%360-180;dl+=360*turns;const a=[...this.rot];this.calm=true;this.vel=[0,0];if(matchMedia('(prefers-reduced-motion:reduce)').matches)ms=1;this.fly={a,d:[dl,-lat*(this.mode==='globe'?.92:1)-a[1]],k0:this.k,k1:k,dip:Math.min(.5,Math.abs(dl)/360)*(this.k>1?1:.3),ms,t0:performance.now(),done}})}
 // Interrompre un vol : celui qui l'attend doit le savoir, sinon il attend pour toujours
 stop(){const f=this.fly;this.fly=null;f?.done(false)}
 zoom(f){this.stop();this.k*=f;this.clamp();this.calm=true;this.touch()}
 setMode(m){this.stop();this.mode=m;this.k=1;if(m==='plat'){this.rot=[-10,-12];this.calm=true}this.touch()}
 screen(cc){const c=this.o.at(cc);return c&&this.P&&this.vis(c[1],c[0])?this.P([c[1],c[0]]):null}
 pick(x,y){const P=this.P;if(!P)return null;let best=null,m=13;for(const[k,a,b]of this.poses||[]){const d=Math.hypot(a-x,b-y);if(d<m){m=d;best=k}}if(best)return best;for(const q of this.o.small){if(!this.vis(q.lon,q.lat))continue;const p=P([q.lon,q.lat]);if(!p)continue;const d=Math.hypot(p[0]-x,p[1]-y);if(d<m){m=d;best=q.cc}}
  if(best&&m<7)return best;if(this.mode==='globe'){const{cx,cy}=this.box;if(Math.hypot(x-cx,y-cy)>this.R)return null}
  const g=P.invert([x,y]);if(!g||isNaN(g[0]))return best;const S=(this.hi||this.lo).f||[];for(const f of S){const[[a,b],[c,d]]=f.b;if(g[1]<b-.1||g[1]>d+.1||(a<=c&&(g[0]<a-.1||g[0]>c+.1)))continue;if(f.cc&&d3.geoContains(f,g))return f.cc}return best}
 bind(){const el=this.over,pts=new Map();let moved=0,start=null,pinch=0;
  const xy=e=>{const r=el.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  el.addEventListener('pointerdown',e=>{try{el.setPointerCapture(e.pointerId)}catch{}pts.set(e.pointerId,xy(e));moved=0;start=xy(e);this.stop();this.vel=[0,0];this.drag=true;this.calm=true;if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}});
  el.addEventListener('pointermove',e=>{const p=xy(e);if(!pts.has(e.pointerId)){if(e.pointerType==='mouse'){const h=this.pick(...p);if(h!==this.hover){this.hover=h;this.dirty=true}this.o.hover(h,p);el.style.cursor=h?'pointer':'grab'}return}
   const q=pts.get(e.pointerId);pts.set(e.pointerId,p);if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.k*=d/pinch;pinch=d;moved=99;this.clamp();this.touch();return}
   const dx=p[0]-q[0],dy=p[1]-q[1];moved+=Math.abs(dx)+Math.abs(dy);if(moved<5)return;const s=57.3/this.R;this.rot[0]+=dx*s;this.rot[1]-=dy*s;this.vel=[dx*s*.9,-dy*s*.9];this.clamp();this.touch();this.o.hover(null)});
  const up=e=>{if(!pts.delete(e.pointerId))return;if(pts.size)return;this.drag=false;pinch=0;if(e.type==='pointerup'&&moved<6){this.vel=[0,0];const cc=this.pick(...start);if(cc)this.o.pick(cc,start)}};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('pointerleave',()=>{if(this.hover){this.hover=null;this.dirty=true}this.o.hover(null)});
  el.addEventListener('wheel',e=>{e.preventDefault();this.stop();this.calm=true;this.k*=Math.exp(-e.deltaY*.0016);this.clamp();this.touch()},{passive:false})}
}
