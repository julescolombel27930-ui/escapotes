// Particules sur canvas, par-dessus la scène
class Fx{
 constructor(cv){this.cv=cv;this.c=cv.getContext('2d');this.p=[];this.on=false;this.ro=new ResizeObserver(()=>this.size());this.ro.observe(cv)}
 size(){const d=Math.min(devicePixelRatio||1,1.5);this.w=this.cv.clientWidth;this.h=this.cv.clientHeight;this.cv.width=this.w*d;this.cv.height=this.h*d;this.c.setTransform(d,0,0,d,0,0)}
 start(type,cols){this.stop();if(matchMedia('(prefers-reduced-motion:reduce)').matches||type==='none'||type==='birds')return;this.type=type;this.cols=cols;this.p=[];this.on=true;this.size();this.t0=this.last=performance.now();this.next=0;this.puffs={};
  const n={petals:34,leaves:26,snow:90,sparkle:0,confetti:46,sand:60,fire:34,lanterns:22,rain:110,bubbles:26,notes:12}[type]||0;const k=Math.min(1,this.w/900+.35);for(let i=0;i<n*k;i++)this.p.push(this.make(true));
  const loop=t=>{if(!this.on)return;const dt=Math.min(50,t-this.last)/16.7;this.last=t;this.draw(t,dt);this.id=requestAnimationFrame(loop)};this.id=requestAnimationFrame(loop)}
 stop(){this.on=false;cancelAnimationFrame(this.id);if(this.w)this.c.clearRect(0,0,this.w,this.h)}
 col(){return this.cols[Math.random()*this.cols.length|0]}
 make(any){const R=Math.random,w=this.w,h=this.h,o={x:R()*w,y:any?R()*h:-20,c:this.col(),a:R()*7,s:1,vx:0,vy:0,r:0};
  switch(this.type){
   case'petals':return{...o,s:4+R()*6,vx:.4+R()*.9,vy:.5+R()*.9,r:(R()-.5)*.06};
   case'leaves':return{...o,s:5+R()*7,vx:.7+R()*1.2,vy:.6+R(),r:(R()-.5)*.08};
   case'snow':return{...o,s:1+R()*2.8,vx:(R()-.5)*.6,vy:.5+R()*1.1};
   case'confetti':return{...o,s:4+R()*5,vx:(R()-.5),vy:1+R()*1.6,r:(R()-.5)*.2};
   case'sand':return{...o,x:any?R()*w:-20,y:h*(.35+R()*.65),s:.8+R()*2,vx:2.4+R()*4,vy:(R()-.5)*.4};
   case'fire':return{...o,y:h*(.3+R()*.7),s:1.4+R()*2.2,vx:(R()-.5)*.4,vy:(R()-.5)*.3};
   case'lanterns':return{...o,y:any?R()*h*.8:h*.85,s:5+R()*9,vx:(R()-.4)*.25,vy:-.25-R()*.4};
   case'rain':return{...o,s:9+R()*12,vx:-1.6,vy:9+R()*6};
   case'bubbles':return{...o,y:any?h*(.6+R()*.4):h+10,s:2+R()*6,vx:0,vy:-.4-R()*.7};
   case'notes':return{...o,y:any?R()*h:h*.8,s:15+R()*13,vx:.3+R()*.4,vy:-.5-R()*.5};
  }return o}
 puff(c){if(this.puffs[c])return this.puffs[c];const k=document.createElement('canvas');k.width=k.height=128;const x=k.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,c);g.addColorStop(.5,c+'bb');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,128,128);return this.puffs[c]=k}
 draw(t,dt){const{c,w,h,type}=this;c.clearRect(0,0,w,h);const el=t-this.t0;
  if(type==='powder'&&el>this.next){this.next=el+(el<2500?380:1500);const z=Math.min(1,.35+w/1500),x=w*(.04+Math.random()*.92),y=h*(.6+Math.random()*.36),col=this.col();for(let i=0;i<6;i++)this.p.push({k:'puff',x,y,c:col,s:(14+Math.random()*22)*z,g:(.5+Math.random()*.7)*z,vx:(Math.random()-.5)*5.4*z,vy:(-1.2-Math.random()*4)*z,l:1});for(let i=0;i<14;i++)this.p.push({k:'dot',x,y,c:col,s:1.5+Math.random()*3,vx:(Math.random()-.5)*10,vy:-3-Math.random()*8,l:1})}
  if(type==='fireworks'&&el>this.next){this.next=el+700+Math.random()*900;const x=w*(.1+Math.random()*.8),y=h*(.08+Math.random()*.34),col=this.col(),n=34;for(let i=0;i<n;i++){const a=i/n*6.283,v=1.6+Math.random()*1.5;this.p.push({k:'dot',x,y,c:col,s:2.2,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,slow:1})}}
  if(type==='shooting'&&el>this.next){this.next=el+900+Math.random()*1700;this.p.push({k:'star',x:Math.random()*w*.7,y:Math.random()*h*.3,vx:9,vy:4,l:1,c:'#fff'})}
  if(type==='sparkle'&&el>this.next){this.next=el+90;this.p.push({k:'spk',x:w*(.3+Math.random()*.4),y:h*(.1+Math.random()*.7),l:1,s:3+Math.random()*6,vx:0,vy:0,c:this.col()})}
  const out=[];
  for(const p of this.p){p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=(p.r||.02)*dt;
   if(p.k){p.l-=(p.k==='puff'?.0125:p.slow?.014:p.k==='star'?.02:p.k==='spk'?.03:.013)*dt;if(p.l<=0)continue;out.push(p);c.globalAlpha=Math.max(0,p.k==='puff'?p.l*.62:p.l);
    if(p.k==='puff'){p.vx*=.96;p.vy*=.95;p.s+=p.g*dt;c.drawImage(this.puff(p.c),p.x-p.s,p.y-p.s,p.s*2,p.s*2)}
    else if(p.k==='star'){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*9,p.y-p.vy*9);c.stroke()}
    else if(p.k==='spk'){const s=p.s*Math.sin(p.l*3.14);c.fillStyle=p.c;c.beginPath();c.moveTo(p.x,p.y-s);c.quadraticCurveTo(p.x,p.y,p.x+s,p.y);c.quadraticCurveTo(p.x,p.y,p.x,p.y+s);c.quadraticCurveTo(p.x,p.y,p.x-s,p.y);c.quadraticCurveTo(p.x,p.y,p.x,p.y-s);c.fill()}
    else{p.vy+=(p.slow?.025:.16)*dt;c.fillStyle=p.c;c.beginPath();c.arc(p.x,p.y,p.s,0,7);c.fill()}
    continue}
   if(p.x>w+30||p.x<-40||p.y>h+30||p.y<-40){const q=this.make(false);if(type==='petals'||type==='leaves')q.x=Math.random()*w*1.1-w*.2;out.push(q);continue}
   out.push(p);c.globalAlpha=.9;c.fillStyle=p.c;c.save();c.translate(p.x,p.y);
   if(type==='petals'){c.rotate(p.a);c.scale(1,.55+.45*Math.sin(p.a*2));c.beginPath();c.moveTo(0,-p.s);c.bezierCurveTo(p.s,-p.s*.6,p.s*.8,p.s*.7,0,p.s);c.bezierCurveTo(-p.s*.8,p.s*.7,-p.s,-p.s*.6,0,-p.s);c.fill();p.x+=Math.sin(p.a*3)*.4}
   else if(type==='leaves'){c.rotate(p.a);c.scale(1,.4+.6*Math.abs(Math.sin(p.a*2)));c.beginPath();c.moveTo(-p.s,0);c.quadraticCurveTo(0,-p.s*.9,p.s,0);c.quadraticCurveTo(0,p.s*.9,-p.s,0);c.fill()}
   else if(type==='confetti'){c.rotate(p.a);c.scale(1,Math.sin(p.a*2));c.fillRect(-p.s/2,-p.s/3,p.s,p.s*.66)}
   else if(type==='rain'){c.globalAlpha=.4;c.strokeStyle=p.c;c.lineWidth=1.4;c.beginPath();c.moveTo(0,0);c.lineTo(-2,p.s);c.stroke()}
   else if(type==='fire'){c.globalAlpha=.35+.65*Math.abs(Math.sin(t/600+p.a*3));c.beginPath();c.arc(0,0,p.s,0,7);c.fill();c.globalAlpha*=.25;c.beginPath();c.arc(0,0,p.s*3,0,7);c.fill()}
   else if(type==='lanterns'){const s=p.s;c.globalAlpha=.25;c.beginPath();c.arc(0,0,s*2.1,0,7);c.fill();c.globalAlpha=.95;c.beginPath();c.moveTo(-s*.6,-s);c.lineTo(s*.6,-s);c.lineTo(s*.8,s*.7);c.lineTo(-s*.8,s*.7);c.fill();c.fillStyle='#fff6d0';c.fillRect(-s*.4,s*.2,s*.8,s*.5)}
   else if(type==='bubbles'){c.globalAlpha=.6;c.strokeStyle=p.c;c.lineWidth=1.4;c.beginPath();c.arc(Math.sin(t/500+p.s)*4,0,p.s,0,7);c.stroke()}
   else if(type==='notes'){c.rotate(Math.sin(t/500+p.s)*.25);const s=p.s/20;c.beginPath();c.ellipse(-4*s,8*s,5*s,3.8*s,-.4,0,7);c.fill();c.fillRect(0,-10*s,2*s,18*s);c.beginPath();c.moveTo(2*s,-10*s);c.quadraticCurveTo(11*s,-7*s,8*s,2*s);c.quadraticCurveTo(8*s,-4*s,2*s,-5*s);c.fill()}
   else{if(type==='sand')c.globalAlpha=.55;c.beginPath();c.arc(0,0,p.s,0,7);c.fill()}
   c.restore()}
  c.globalAlpha=1;this.p=out}
}
