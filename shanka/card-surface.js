// Material-specific interactive finishes; all effects composite above authentic photographs.
const plan={'01':'holo','02':'mono','03':'water','04':'scatter','05':'chase','06':'holo','07':'elastic','08':'sand','09':'constellation','10':'flip','11':'sand','12':'hands','13':'glass','14':'chase','15':'prismtap','16':'mono','17':'pixel','18':'holo'};
const labels={holo:'摸摸看吧',mono:'轻轻涂抹',water:'点点看吧',chase:'向上拨动光芒',elastic:'扯扯看吧',sand:'摇摇看吧',scatter:'散散看吧',flip:'左右滑动，翻个面',constellation:'点亮星尘',prismtap:'点触棱镜'};
export const kindFor=id=>plan[id]||'quiet';
export const promptFor=id=>({'06':'轻触虹光','18':'触碰月色','14':'拨起流光','11':'摇动金砂'}[id]||labels[kindFor(id)]||'');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
export const follow=(x,target,dt)=>x+(target-x)*(1-Math.exp(-dt*13));
export const rippleEnvelope=t=>t<0||t>=1.75?0:smooth(t/.14)*(1-smooth((t-.48)/1.27));
export const scatterAmount=t=>t<=0||t>=2.1?0:t<.46?smooth(t/.46):1-smooth((t-.46)/1.64);
export function shakeImpulse(p,du,dv,w,h){const gain=.65+(p.shape||0)*.65;p.vx=clamp(p.vx+du*w*6.8*gain,-620,620);p.vy=clamp(p.vy+dv*h*5.4*gain-Math.min(290,Math.hypot(du,dv)*420)*gain,-620,620)}
export function sandStep(p,dt,gx,gy,w,h){
 p.vx=clamp((p.vx+gx*dt)*Math.exp(-dt*1.8),-440,440);p.vy=clamp((p.vy+gy*dt)*Math.exp(-dt*1.8),-440,440);
 p.x+=p.vx*dt;p.y+=p.vy*dt;
 if(p.x<p.r){p.x=p.r;p.vx=Math.abs(p.vx)*.24}if(p.x>w-p.r){p.x=w-p.r;p.vx=-Math.abs(p.vx)*.24}
 if(p.y<p.r){p.y=p.r;p.vy=Math.abs(p.vy)*.24}if(p.y>h-p.r){p.y=h-p.r;p.vy=-Math.abs(p.vy)*.24;p.vx*=.91}
}
function photoPlacement(image,w,h){const k=Math.min(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*k,ih=image.naturalHeight*k;return{x:(w-iw)/2,y:(h-ih)/2,w:iw,h:ih}}
const TAU=Math.PI*2;
// Continuous refraction field. The original photograph is sampled per pixel by
// the wave's local normal; no opaque ring, segmented wedge or synthesized image.
function makeWaterGL(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false});if(!gl)return null;
 const vert='attribute vec2 pos;varying vec2 uv;void main(){uv=vec2((pos.x+1.)*.5,(1.-pos.y)*.5);gl_Position=vec4(pos,0.,1.);}';
 const fragment=`precision highp float; varying vec2 uv; uniform sampler2D image; uniform vec2 size; uniform vec4 wave[2];
 void main(){float span=min(size.x,size.y);vec2 metric=size/span;vec2 disp=vec2(0.);float mask=0.,shine=0.,shade=0.;
 for(int i=0;i<2;i++){vec4 q=wave[i];if(q.z>=0.){vec2 off=(uv-q.xy)*metric;float d=length(off),t=q.z;float front=.52*t;float f=d-front;float envelope=exp(-pow(f/.135,2.))*q.w;float phase=f*95.;vec2 n=off/max(.001,d);float waveSlope=sin(phase)*envelope;disp+=n*waveSlope*.0312/metric;
 float local=abs(sin(phase))*envelope;mask=max(mask,local*.96);float facing=.32+.68*max(0.,dot(n,normalize(vec2(-.7,-.9))));shine+=pow(max(0.,sin(phase+.65)),13.)*envelope*facing*.325;shade+=pow(max(0.,-sin(phase+.3)),8.)*envelope*.104;}}
 vec3 col=texture2D(image,clamp(uv+disp,.001,.999)).rgb;col=col*(1.-shade)+vec3(.87,.96,1.)*shine;
 gl_FragColor=vec4(clamp(col,0.,1.),clamp(mask+shine*.65,0.,.96));}`;
 function shader(type,source){const a=gl.createShader(type);gl.shaderSource(a,source);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(a));return a}
 try{
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('water program link');gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const sz=gl.getUniformLocation(program,'size'),waves=gl.getUniformLocation(program,'wave[0]');let uploaded='';
 return {draw(s,t){if(!s.image.naturalWidth)return;gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);if(uploaded!==s.image.src){gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s.image);uploaded=s.image.src}const data=new Float32Array([0,0,-1,0,0,0,-1,0]);s.waves=s.waves.filter(q=>t-q.t<1750);s.waves.forEach((q,i)=>{const a=(t-q.t)/1000;data.set([q.u,q.v,a,rippleEnvelope(a)],i*4)});gl.uniform2f(sz,s.w,s.h);gl.uniform4fv(waves,data);gl.drawArrays(gl.TRIANGLES,0,6)},clear(){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)},dispose(){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}};
 }catch(e){console.warn('Water shader unavailable',e.message);return null}
}
function drawWater(s,t){
 const {ctx,w,h,image}=s,span=Math.min(w,h),p=photoPlacement(image,w,h);
 s.waves=s.waves.filter(q=>t-q.t<1750);
 if(!image.naturalWidth)return;
 for(const q of s.waves){
  const age=(t-q.t)/1000,alpha=rippleEnvelope(age),cx=q.u*w,cy=q.v*h;
  for(let j=0;j<3;j++){
   const a=age-j*.165;if(a<0)continue;
   const rr=span*(.018+.53*a),bw=span*(.025+.013*(1-a/1.75)),amp=alpha*(1-j*.22);
   if(rr<=1)continue;
   // Each curved waveband samples the actual print with a directionally displaced image.
   // The offset reverses at the trough, rather than overlaying a painted circle.
   for(let k=0;k<16;k++){
    const a0=k*TAU/16,a1=(k+1)*TAU/16+.012,mid=(a0+a1)/2;
    for(let i=0;i<2;i++){
     const r0=Math.max(0,rr+(i-1)*bw),r1=rr+i*bw;
     ctx.save();ctx.beginPath();ctx.arc(cx,cy,r1,a0,a1);ctx.arc(cx,cy,r0,a1,a0,true);ctx.closePath();ctx.clip();
     const shift=(i?1:-1)*amp*(5.46+span*.0208),dx=Math.cos(mid)*shift,dy=Math.sin(mid)*shift;
     ctx.globalAlpha=clamp(amp*.92,0,.97);ctx.drawImage(image,p.x+dx,p.y+dy,p.w,p.h);ctx.restore();
    }
   }
   // Fresnel highlights favor the upper-left incident-light direction.
   ctx.save();ctx.globalAlpha=amp*.71;ctx.strokeStyle='#f4ffff';ctx.lineWidth=1.2+amp*1.05;ctx.beginPath();ctx.arc(cx,cy,rr+.2,Math.PI*.95,Math.PI*1.78);ctx.stroke();
   ctx.globalAlpha=amp*.38;ctx.strokeStyle='#23535c';ctx.lineWidth=1.1;ctx.beginPath();ctx.arc(cx,cy,rr+bw*.45,.05,Math.PI*.9);ctx.stroke();ctx.restore();
  }
 }
}
function initSand(s){
 const count=280,span=Math.min(s.w,s.h);
 s.grains=Array.from({length:count},(_,i)=>{
  const r=span*(.00355+Math.pow(Math.random(),2.7)*.00736),x=r+Math.random()*(s.w-r*2),y=s.h*(.18+Math.random()*.79);
  return{x,y,vx:(Math.random()-.5)*24,vy:(Math.random()-.5)*18,r,tone:i%5,phase:Math.random()*TAU,shape:Math.random()};
 });
}
// Reusable integer-linked spatial bins eliminate string/Map/list allocation per frame.
export function collideSand(grains,w,h,grid){
 const size=16,cols=Math.ceil(w/size)+2,rows=Math.ceil(h/size)+2;
 if(!grid.head||grid.head.length!==cols*rows){grid.head=new Int32Array(cols*rows);grid.next=new Int32Array(grains.length)}
 const head=grid.head,next=grid.next;head.fill(-1);
 for(let i=0;i<grains.length;i++){const p=grains[i],ix=clamp(Math.floor(p.x/size)+1,1,cols-2),iy=clamp(Math.floor(p.y/size)+1,1,rows-2);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){for(let j=head[(iy+b)*cols+ix+a];j>=0;j=next[j]){const q=grains[j],dx=p.x-q.x,dy=p.y-q.y,ds=dx*dx+dy*dy,need=(p.r+q.r)*.86;if(ds>.000001&&ds<need*need){const dist=Math.sqrt(ds),k=(need-dist)/dist*.5;p.x+=dx*k;p.y+=dy*k;q.x-=dx*k;q.y-=dy*k;p.vx*=.88;p.vy*=.88;q.vx*=.88;q.vy*=.88}}}
  const k=iy*cols+ix;next[i]=head[k];head[k]=i
 }
 for(const p of grains){p.x=clamp(p.x,p.r,w-p.r);p.y=clamp(p.y,p.r,h-p.r)}
}
const sandAtlases=new Map();
function sandAtlas(id,colors){if(sandAtlases.has(id))return sandAtlases.get(id);const atlas=colors.map(color=>Array.from({length:3},(_,shape)=>Array.from({length:4},(_,glint)=>{
 const c=document.createElement('canvas');c.width=c.height=80;const d=c.getContext('2d');d.translate(40,40);const r=10,g=glint/3;
 d.fillStyle='#2e394b66';d.fillRect(-r*.92,-r*.34,r*1.8,r*1.2);
 const metal=d.createLinearGradient(-r,-r,r,r);metal.addColorStop(0,'#fffef4');metal.addColorStop(.21,color);metal.addColorStop(.65,color);metal.addColorStop(1,'#293b454d');d.fillStyle=metal;d.beginPath();d.ellipse(0,0,r*(shape===1?1.30:.78),r*.65,0,0,TAU);d.fill();
 d.globalAlpha=.36+.64*g;d.fillStyle='#fffef3';d.fillRect(-r*.65,-r*.35,r*.95,1.15);
 if(shape===2&&glint>=2){const glow=d.createRadialGradient(0,0,0,0,0,28);glow.addColorStop(0,'#fffef4ed');glow.addColorStop(.14,'#fffdf5b0');glow.addColorStop(1,'#fff0');d.fillStyle=glow;d.fillRect(-28,-28,56,56);d.fillStyle='#fffef6';d.fillRect(-r*2.4,-.55,r*4.8,1.1);d.fillRect(-.55,-r*1.8,1.1,r*3.6)}return c})));sandAtlases.set(id,atlas);return atlas}
function drawSand(s,t,dt){
 if(!s.grains)initSand(s);
 const {ctx,w,h}=s,age=(t-s.lastInput)/1000;
 s.gx=follow(s.gx,s.tx,dt);s.gy=follow(s.gy,s.ty,dt);
 const alpha=s.sandShown?.97:smooth((t-s.started)/240)*.97;if(t-s.started>=240)s.sandShown=true;
 const colors=s.id==='08'?['#839bb0','#d0e9fd','#a4c2da','#fff5db','#998dbb']:['#f8d29a','#f6e7d5','#fdc182','#fffdf4','#8e7866'];
 for(let step=0;step<2;step++){for(const p of s.grains)sandStep(p,dt/2,s.gx,s.gy,w,h);collideSand(s.grains,w,h,s.grid)}
 if(!s.debugAt||t-s.debugAt>120){s.debugAt=t;const n=s.grains.length;let x=0,y=0;for(const p of s.grains){x+=p.x;y+=p.y} s.canvas.dataset.sandCenter=(x/n).toFixed(1)+','+(y/n).toFixed(1)}
 const atlas=sandAtlas(s.id,colors);
 for(const p of s.grains){
  const speed=Math.hypot(p.vx,p.vy),glint=.48+.52*Math.pow(Math.max(0,Math.sin(p.phase+t*.004+s.gx*.006)),3),angle=p.phase+speed*.006,k=Math.round(glint*3),shape=p.shape>.92?2:p.shape>.6?1:0,sz=p.r*8;
  const cos=Math.cos(angle),sin=Math.sin(angle),d=s.ratio;ctx.setTransform(cos*d,sin*d,-sin*d,cos*d,p.x*d,p.y*d);ctx.globalAlpha=alpha*(.5+.48*glint);ctx.drawImage(atlas[p.tone][shape][k],-sz/2,-sz/2,sz,sz)
 }
 ctx.setTransform(s.ratio,0,0,s.ratio,0,0);ctx.globalAlpha=1;

}
// The light is a free body: release transfers the gesture velocity, not the cursor position.
export function flickLaunch(p,vx,vy){p.vx=clamp(vx*1.05,-1.8,1.8);p.vy=clamp(vy*1.1,-2.7,1.3);if(Math.abs(p.vy)<.32)p.vy=-.72;p.flying=true;p.held=false}
export function flickStep(p,dt){
 if(p.held)return;
 p.vx*=Math.exp(-dt*.62);p.vy+=1.48*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
 if(p.x<.08){p.x=.08;p.vx=Math.abs(p.vx)*.68}if(p.x>.92){p.x=.92;p.vx=-Math.abs(p.vx)*.68}
 if(p.y<.08){p.y=.08;p.vy=Math.abs(p.vy)*.46}
 if(p.y>=.86){p.y=.86;if(p.vy>.16)p.vy=-p.vy*.39;else{p.vy=0;p.vx*=Math.exp(-dt*8);if(Math.abs(p.vx)<.025){p.vx=0;p.flying=false}}}
}
export const flipDecision=(dx,dy,width)=>Math.abs(dx)>Math.max(38,width*.13)&&Math.abs(dx)>Math.abs(dy)*1.12;
function drawChase(s,t,dt){
 const {ctx,w,h}=s,b=Math.min(w,h),p=s.light,hot=s.id==='05',moving=p.flying||p.held;
 if(moving)flickStep(p,dt);
 if(moving){s.trail.push({x:p.x,y:p.y,t});if(s.trail.length>42)s.trail.shift()}
 s.trail=s.trail.filter(q=>t-q.t<650);
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let i=1;i<s.trail.length;i++){const q=s.trail[i],r=s.trail[i-1],age=1-(t-q.t)/650;ctx.globalAlpha=age*age*.82;ctx.strokeStyle=hot?'#ffe0a0':'#a4f1ff';ctx.lineWidth=1.5+age*3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(r.x*w,r.y*h);ctx.lineTo(q.x*w,q.y*h);ctx.stroke()}
 const cx=p.x*w,cy=p.y*h,r=b*(moving?.20:.095),angle=Math.atan2(p.vy,p.vx);
 ctx.translate(cx,cy);ctx.rotate(moving?angle:0);ctx.scale(moving?1.3:1,.82);
 const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#fffefb');g.addColorStop(.075,'#fffef5');g.addColorStop(.22,hot?'#ffcb8dc9':'#b2e9ffdf');g.addColorStop(.52,hot?'#ffcf7a43':'#a3d9ff48');g.addColorStop(1,'#fff0');ctx.globalAlpha=.96;ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
 ctx.globalAlpha=.86;ctx.strokeStyle=hot?'#fff3cc':'#e4faff';ctx.lineWidth=.8;for(let i=0;i<5;i++){const a=i*TAU/5+t*.00055;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.12,Math.sin(a)*r*.12);ctx.lineTo(Math.cos(a)*r*.54,Math.sin(a)*r*.54);ctx.stroke()}
 ctx.restore();canvasLightDebug(s);
}
function canvasLightDebug(s){s.canvas.dataset.lightPosition=s.light.x.toFixed(3)+','+s.light.y.toFixed(3);s.canvas.dataset.flight=String(s.light.flying)}
function drawConstellation(s,t){
 const {ctx,w,h}=s,b=Math.min(w,h);s.waves=s.waves.filter(q=>t-q.t<2700);
 for(const q of s.waves){const a=(t-q.t)/1000,opacity=smooth(a/.18)*(1-smooth((a-1.45)/1.25)),r=b*(.035+.26*smooth(a/.75)),cx=q.u*w,cy=q.v*h;ctx.save();ctx.globalCompositeOperation='screen';let last=null;
 for(let i=0;i<11;i++){const angle=i*2.399963+q.u*7,rr=r*(.28+.72*scatterSeed(i,q.v*100)),x=cx+Math.cos(angle)*rr,y=cy+Math.sin(angle)*rr,k=.45+.55*scatterSeed(i+2,q.u*100);if(last){ctx.globalAlpha=opacity*.29;ctx.strokeStyle='#d7f1ff';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(x,y);ctx.stroke()}last={x,y};
 const gl=ctx.createRadialGradient(x,y,0,x,y,b*.031*k);gl.addColorStop(0,'#fffdf6');gl.addColorStop(.18,'#e1f5ffdc');gl.addColorStop(.52,'#b8d8ff38');gl.addColorStop(1,'#fff0');ctx.globalAlpha=opacity;ctx.fillStyle=gl;ctx.beginPath();ctx.arc(x,y,b*.031*k,0,TAU);ctx.fill();ctx.strokeStyle='#fffef4';ctx.lineWidth=.75;ctx.beginPath();ctx.moveTo(x-b*.013*k,y);ctx.lineTo(x+b*.013*k,y);ctx.moveTo(x,y-b*.017*k);ctx.lineTo(x,y+b*.017*k);ctx.stroke()}ctx.restore()}
}
function drawPrism(s,t){
 const {ctx,w,h,image}=s,b=Math.min(w,h),pos=photoPlacement(image,w,h);s.waves=s.waves.filter(q=>t-q.t<2300);if(!image.naturalWidth)return;
 for(const q of s.waves){const a=(t-q.t)/1000,alpha=smooth(a/.20)*(1-smooth((a-1.2)/1.1)),r=b*(.06+.22*smooth(a/.65));const cx=q.u*w,cy=q.v*h;
 for(let i=0;i<7;i++){const a0=i*TAU/7+a*.45,a1=(i+1)*TAU/7+a*.45,m=(a0+a1)/2;ctx.save();ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a0)*r,cy+Math.sin(a0)*r);ctx.lineTo(cx+Math.cos(a1)*r,cy+Math.sin(a1)*r);ctx.closePath();ctx.clip();ctx.globalAlpha=alpha*.88;const d=b*.022*alpha*(i%2?1:-1);ctx.drawImage(image,pos.x+Math.cos(m)*d,pos.y+Math.sin(m)*d,pos.w,pos.h);ctx.globalCompositeOperation='screen';const g=ctx.createLinearGradient(cx,cy,cx+Math.cos(m)*r,cy+Math.sin(m)*r);g.addColorStop(0,'#fff0');g.addColorStop(.68,'#fff0');g.addColorStop(1,['#d0f5ef99','#ffe2aa99','#cfb3ff99','#b8e1ff99'][i%4]);ctx.fillStyle=g;ctx.fillRect(cx-r,cy-r,r*2,r*2);ctx.restore();ctx.save();ctx.globalAlpha=alpha*.53;ctx.strokeStyle='#f7feff';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a0)*r,cy+Math.sin(a0)*r);ctx.lineTo(cx+Math.cos(a1)*r,cy+Math.sin(a1)*r);ctx.stroke();ctx.restore()}
 }
}
function scatterSeed(x,y){const z=Math.sin(x*134.27+y*71.83)*43758.5453;return z-Math.floor(z)}
function drawScatter(s,t){
 const {ctx,w,h,image}=s;if(!image.naturalWidth)return;
 s.waves=s.waves.filter(q=>t-q.t<2100);const q=s.waves.at(-1);if(!q)return;
 const a=scatterAmount((t-q.t)/1000),p=photoPlacement(image,w,h),span=Math.min(w,h),tile=clamp(span*.026,8,18),radius=span*.31,cx=q.u*w,cy=q.v*h;
 ctx.drawImage(image,p.x,p.y,p.w,p.h);const pieces=[];
 for(let y=Math.max(p.y,Math.floor((cy-radius)/tile)*tile);y<Math.min(p.y+p.h,cy+radius);y+=tile)for(let x=Math.max(p.x,Math.floor((cx-radius)/tile)*tile);x<Math.min(p.x+p.w,cx+radius);x+=tile){
  const nx=(x+tile*.5-cx)/radius,ny=(y+tile*.5-cy)/radius,d=Math.hypot(nx,ny);if(d>1)continue;
  const weight=Math.pow(1-d,.55),r=scatterSeed(x,y),r2=scatterSeed(y+1,x),tx=Math.min(tile,p.x+p.w-x),ty=Math.min(tile,p.y+p.h-y),force=a*weight;
  const dx=(nx*(.56+r*.65)+(r-.5)*.75)*radius*force,dy=(ny*(.56+r2*.65)+(r2-.5)*.75)*radius*force;
  pieces.push({x,y,tx,ty,dx,dy,r,force});ctx.clearRect(x-.3,y-.3,tx+.6,ty+.6);
 }
 for(const b of pieces){
  const nw=image.naturalWidth,nh=image.naturalHeight,sx=(b.x-p.x)/p.w*nw,sy=(b.y-p.y)/p.h*nh,sw=b.tx/p.w*nw,sh=b.ty/p.h*nh;
  ctx.save();ctx.translate(b.x+b.tx*.5+b.dx,b.y+b.ty*.5+b.dy);ctx.rotate((b.r-.5)*1.25*b.force);const scale=1-.42*b.force;ctx.scale(scale,scale);
  ctx.drawImage(image,sx,sy,sw,sh,-b.tx*.5,-b.ty*.5,b.tx,b.ty);
  if(b.force>.12){ctx.globalAlpha=b.force*.36;ctx.strokeStyle='#e6f8ff';ctx.lineWidth=.7;ctx.strokeRect(-b.tx*.5+.5,-b.ty*.5+.5,b.tx-1,b.ty-1)}ctx.restore();
 }
}
export function createSurface(id,wrap,image){
 const kind=kindFor(id);if(!['water','sand','chase','scatter','constellation','prismtap'].includes(kind))return null;
 let canvas=document.createElement('canvas');canvas.className='surface-play surface-'+kind;canvas.setAttribute('aria-hidden','true');canvas.dataset.kind=kind;canvas.dataset.active='false';wrap.append(canvas);
 let wet=null,ctx=null;
 if(kind==='water'){
  wet=makeWaterGL(canvas);
  if(!wet){const fallback=canvas.cloneNode(false);canvas.replaceWith(fallback);canvas=fallback;ctx=canvas.getContext('2d')}
 }else ctx=canvas.getContext('2d');
 if(!wet&&!ctx)return null;canvas.dataset.renderer=wet?'webgl':'canvas2d';
 const s={id,kind,canvas,ctx,image,w:0,h:0,ratio:1,frame:0,last:0,lastInput:0,started:0,waves:[],grains:null,x:.5,y:.5,tx:.5,ty:.5,a:0,ta:0,gx:0,gy:340,trail:[],light:{x:.5,y:.86,vx:0,vy:0,flying:false,held:false},gesture:null,grid:{},resizeDirty:true};
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{s.resizeDirty=true;if(s.frame===0&&canvas.dataset.active==='true')start(performance.now())}):null;observer?.observe(wrap);
 function size(){if(!s.resizeDirty&&s.w>1&&s.h>1)return true;const w=wrap.clientWidth,h=wrap.clientHeight;if(w<2||h<2)return false;s.resizeDirty=false;if(w!==s.w||h!==s.h){if(s.grains)for(const p of s.grains){p.x*=w/s.w;p.y*=h/s.h}const d=Math.min(devicePixelRatio||1,innerWidth<701?1.85:2,1750/Math.max(w,h));canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);s.w=w;s.h=h;s.ratio=d;canvas.dataset.pixelRatio=d.toFixed(2)}return true}
 function tick(t){s.frame=0;if(!canvas.isConnected||!size()){canvas.dataset.active='false';return}
  const dt=clamp((t-(s.last||t-16))/1000,.001,.04);s.last=t;if(ctx){ctx.setTransform(s.ratio,0,0,s.ratio,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,s.w,s.h)}
  if(kind==='water'){if(wet)wet.draw(s,t);else drawWater(s,t)}else if(kind==='sand')drawSand(s,t,dt);else if(kind==='scatter')drawScatter(s,t);else if(kind==='constellation')drawConstellation(s,t);else if(kind==='prismtap')drawPrism(s,t);else drawChase(s,t,dt);
  const alive=kind==='chase'?(s.light.flying||s.light.held||s.trail.length>0):['water','scatter','constellation','prismtap'].includes(kind)?s.waves.length>0:t-s.lastInput<5200;
  canvas.dataset.active=alive||kind==='sand'||kind==='chase'?'true':'false';if(alive)s.frame=requestAnimationFrame(tick);else{if(kind!=='sand'&&kind!=='chase'){if(wet)wet.clear();else ctx.clearRect(0,0,s.w,s.h)}s.last=0;s.started=0}
 }
 function start(t){if(!s.frame){s.started=t;s.last=0;s.frame=requestAnimationFrame(tick)}}
 function activate(){if(kind==='chase')start(performance.now())}
 function grab(u,v){if(kind!=='chase'||s.light.flying||Math.hypot(u-s.light.x,v-s.light.y)>.22)return false;const now=performance.now();s.light.held=true;s.light.vx=s.light.vy=0;s.gesture={u,v,t:now,vx:0,vy:0};start(now);return true}
 function input(u,v,held=false){if(['water','scatter','constellation','prismtap'].includes(kind))return;const now=performance.now();
  if(kind==='chase'){const p=s.light,g=s.gesture,previous=s.hover;s.hover={u,v,t:now};if(p.held&&g){const dt=clamp((now-g.t)/1000,.012,.16),vx=(u-g.u)/dt,vy=(v-g.v)/dt;g.vx=g.vx*.30+vx*.70;g.vy=g.vy*.30+vy*.70;g.u=u;g.v=v;g.t=now;p.x=clamp(u,.08,.92);p.y=clamp(v,.08,.88);p.vx=g.vx;p.vy=g.vy;start(now)}
   else if(!held&&!p.flying&&previous&&now-previous.t<180&&Math.hypot(previous.u-p.x,previous.v-p.y)<.19){const dt=clamp((now-previous.t)/1000,.012,.16),du=u-previous.u,dv=v-previous.v;if(Math.hypot(du,dv)>.035){flickLaunch(p,du/dt,dv/dt);start(now)}}return}
  if(!s.frame){s.x=s.tx=u;s.y=s.ty=v;s.lastInput=now}const du=u-(s.lastU??.5),dv=v-(s.lastV??.5);s.lastU=u;s.lastV=v;if(s.grains&&Math.hypot(du,dv)>.009){for(const p of s.grains)shakeImpulse(p,du,dv,s.w,s.h);canvas.dataset.shakes=String((Number(canvas.dataset.shakes)||0)+1)}s.tx=(u-.5)*1612;s.ty=(v-.40)*1365+130;s.lastInput=now;start(now)
 }
 function release(){if(kind==='chase'){if(s.light.held){const g=s.gesture;s.gesture=null;flickLaunch(s.light,g?.vx||0,g?.vy||-.7);start(performance.now())}return}if(kind==='sand'){s.tx=0;s.ty=420;if(s.frame)s.lastInput=performance.now()-500}}
 function tap(u,v){if(!['water','scatter','constellation','prismtap'].includes(kind))return;const t=performance.now();if(kind==='scatter')s.waves=[];s.waves.push({u:clamp(u,0,1),v:clamp(v,0,1),t});if(s.waves.length>(kind==='constellation'?5:2))s.waves.shift();start(t)}
 function stop(){if(s.frame)cancelAnimationFrame(s.frame);s.frame=0;s.last=0;s.started=0;s.waves=[];s.trail=[];s.light={x:.5,y:.86,vx:0,vy:0,flying:false,held:false};s.gesture=null;s.hover=null;canvas.dataset.active='false';if(wet)wet.clear();else ctx.clearRect(0,0,canvas.width,canvas.height)}
 function destroy(){stop();observer?.disconnect();wet?.dispose()}
 return {kind,input,release,tap,grab,activate,stop,destroy,canvas}
}
