import {kindFor,promptFor,createSurface,flipDecision} from './card-surface.js?v=2026-v33';
import {makePackMesh} from './pack-mesh.js?v=unfurl37f';
const REV='2026-unfurl-v37',assetRev=path=>globalThis.lenURL?globalThis.lenURL(path):path+(path.includes('?')?'&':'?')+'v='+REV;
const preloadImage=path=>{const image=new Image();image.src=assetRev(path);return image.decode?image.decode().catch(()=>{}):new Promise(resolve=>{if(image.complete)return resolve();image.onload=image.onerror=resolve})};
const fetchJSON=path=>fetch(assetRev(path),{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(path+' '+r.status);return r.json()});
const brandReady=preloadImage('assets/len-brand.webp');
for(let i=0;i<5;i++)void preloadImage('assets/microfoil-v27-'+i+'.webp');
const [cards,coverMap,photoPalettes]=await Promise.all([fetchJSON('cards.json'),fetchJSON('cover-manifest.json'),fetchJSON('assets/particle-palettes.json')]);
// A preload failure must never silently turn into a blank card. Keep validated
// decoded images, retry fresh URLs, and provide independently encoded JPGs.
const coverImages=new Map(),pixelImages=new Map(),fullPhotos=new Map();
function decodedImage(url,timeout=6500){
 return new Promise((resolve,reject)=>{const im=new Image(),timer=setTimeout(()=>fail(new Error('image timeout')),timeout);let done=false;
 function fail(e){if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;reject(e)}
 function ok(){if(done)return;if(!im.naturalWidth||!im.naturalHeight){fail(new Error('empty image'));return}done=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(im)}
 im.onload=ok;im.onerror=()=>fail(new Error('image fetch failed: '+url));im.src=url;if(im.complete&&im.naturalWidth)ok()
 })
}
async function readCover(item){
 const entry=coverMap[item.id],src=assetRev(entry.path),backup=assetRev('assets/'+item.id+'-cover-v21-fallback.jpg');
 for(const url of [src,src+'&retry=1',backup,backup+'&retry=1'])try{const im=await decodedImage(url);if(im.naturalWidth*4!==im.naturalHeight*3)throw new Error('wrong cover ratio');coverImages.set(item.id,im);return}catch(e){}
 // Last resort: crop the authentic full-size original with the same stored geometry.
 try{const raw=await decodedImage(assetRev(item.photo)+'&cover-rescue=1'),out=document.createElement('canvas');out.width=960;out.height=1280;out.getContext('2d').drawImage(raw,...entry.sourceRect,0,0,960,1280);
 const im=await decodedImage(out.toDataURL('image/jpeg',.91));coverImages.set(item.id,im);return}catch(e){console.warn('Cover delayed',item.id)}
}
async function readPixel(item){if(!item.mosaic)return;try{pixelImages.set(item.id,await decodedImage(assetRev('assets/'+item.id+'-cover-v20-mosaic.png')))}catch(e){try{pixelImages.set(item.id,await decodedImage(assetRev('assets/'+item.id+'-cover-v20-mosaic.png')+'&retry=1'))}catch(e){}}}
// The pouch has no dependency on photo decoding. Prioritise the first
// displayed cover and update the others as their validated variants arrive.
const coverJobs=new Map();
const priority=[...cards].sort((a,b)=>Math.abs(+a.id-6)-Math.abs(+b.id-6));
for(const item of priority)coverJobs.set(item.id,readCover(item).then(()=>{
 document.documentElement.dataset.verifiedCoverCount=String(coverImages.size);
}));
for(const item of cards.filter(x=>x.mosaic))void readPixel(item);
await brandReady;
document.documentElement.dataset.verifiedCoverCount=String(coverImages.size);
const $=s=>document.querySelector(s),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ease=x=>1-Math.pow(1-clamp(x,0,1),3);
const unbox=$('#unbox'), pack=$('#packStage'), grip=$('#grip'), gallery=$('#gallery'), belt=$('#belt'), track=$('#cards'), viewer=$('#viewer'), large=$('#large'), canvas=$('#effects'), ctx=canvas.getContext('2d');
const profile=$('#profilePage');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const START_CARD=Math.max(0,cards.findIndex(c=>c.id==='06'));
// Preload the un-cropped original separately, so the focus view opens at the source ratio.
async function readFull(item){
 for(const url of [assetRev(item.photo),assetRev(item.photo)+'&retry=1'])try{const im=await decodedImage(url);fullPhotos.set(item.id,im);return im}catch(e){}
 return null
}
const fullQueue=[];
let loadingFull=0;const fullPending=new Map();
function queueFull(item){if(fullPhotos.has(item.id)||fullPending.has(item.id))return;const i=fullQueue.findIndex(x=>x.id===item.id);if(i>=0)fullQueue.splice(i,1);fullQueue.unshift(item);pumpFull()}
function pumpFull(){while(loadingFull<2&&fullQueue.length){const item=fullQueue.shift();if(fullPhotos.has(item.id)||fullPending.has(item.id))continue;loadingFull++;const job=readFull(item);fullPending.set(item.id,job);job.finally(()=>{loadingFull--;fullPending.delete(item.id);setTimeout(pumpFull,0)});if(item.mosaic)void preloadImage(item.mosaic)}}
pumpFull();
for(let i=0;i<6;i++)void preloadImage('assets/optic-v33-'+i+'.webp');
function makeCardImage(item,big){
 // Reuse exact validated element in the collection. No second network request for an already-loaded cover.
 let img=big?(fullPhotos.get(item.id)||new Image()):(coverImages.get(item.id)||new Image());
 if(!big&&!img.getAttribute('src')&&coverJobs.has(item.id)){
  coverJobs.get(item.id).then(()=>{img.src=coverImages.get(item.id)?.src||assetRev(coverMap[item.id].path)});
  return img
 }
 if(!img.getAttribute('src')){
  img.src=big?assetRev(item.photo):assetRev('assets/'+item.id+'-cover-v21-fallback.jpg');
  let attempts=0;img.addEventListener('error',async()=>{if(attempts++)return;
   if(big){const valid=await readFull(item);if(valid)img.src=valid.src;else img.src=coverImages.get(item.id)?.src||assetRev(item.photo)+'&retry=2'}
   else{await readCover(item);const valid=coverImages.get(item.id);if(valid)img.src=valid.src}
  })
 }
 return img
}
const colors=['#ad9570','#a77b67','#7d9da9','#5f8a78','#7c91ab','#a7b9a9','#bda49c','#939b9a','#c6a577','#a1aebd','#c9a258','#b3aa9c','#c79a76','#7fa4b5','#b4b0a3','#84b3c7','#6ea48e','#8cbfb0'];
document.querySelector('#experience').addEventListener('dragstart',e=>{if(e.target.closest('img,canvas,.slot,.pack-stage'))e.preventDefault()});
const holoIds=new Set(['01','06','18']), refractIds=new Set(['13']), stretchIds=new Set(['07']);
const cardPrompt=item=>({'06':'轻触珍珠','08':'摇落新雪','12':'牵一牵红线','13':'轻敲杯沿','17':'轻触屏幕'}[item.id]||promptFor(item.id));
const states=new WeakMap(),slots=[],revealed=new Set(),paintStrokes=new Map(),modes=['glitter','mono','horizontal','horizontal','vertical','prism','glitter','vertical','horizontal','prism','glitter','prism','spin','vertical','spin','mono','pixel','prism'];let openingAnimations=[];let focus=0,opened=false,tearState=null,tearT=0,tearV=0,targetT=0,ripFrame=0,burstAt=0,running=false,particles=[],popTimers=[],selected=0,gyroBase=null,gyroEnabled=false,gyroWarned=false,mouseAt=0,effectsFrame=0;let tearTrace=[],traceEnd=0,traceDistance=0;
const px=(v)=>v+'px';
function hexMix(hex, k){let a=hex.match(/[0-9a-f]{2}/ig).map(v=>parseInt(v,16));return '#'+a.map(v=>Math.round(k>=0?v+(255-v)*k:v*(1+k)).toString(16).padStart(2,'0')).join('')}
function build(el,item,big=false){el.replaceChildren();let rot=document.createElement('div');rot.className='card-rotator';let front=document.createElement('div');front.className='card-front';let c=colors[+item.id-1];front.style.setProperty('--m-dark',hexMix(c,-.61));front.style.setProperty('--m-mid',hexMix(c,-.07));front.style.setProperty('--m-hi',hexMix(c,.65));let pw=document.createElement('div');pw.className='photo-wrap';let img=makeCardImage(item,big);img.alt=item.title;img.draggable=false;pw.append(img);let mode=modes[+item.id-1];front.dataset.mode=mode;front.dataset.cardId=item.id;front.dataset.play=kindFor(item.id);if(stretchIds.has(item.id))front.dataset.elastic='true';if(holoIds.has(item.id))front.dataset.optic='hologram';else if(refractIds.has(item.id))front.dataset.optic='refraction';else front.dataset.optic='reflection';front.dataset.finish=['sun-silk','silver-dots','horizontal-wave','pixel-prism','vertical-linen','pearl-facet','sakura-dust','vertical-frost','gold-grating','wing-prism','autumn-spark','ink-patina','amber-orbit','rain-column','window-orbit','sky-silver','digital-grid','jade-lunar'][+item.id-1];front.style.setProperty('--foil-angle',([28,110,0,90,90,126,48,90,0,119,60,35,70,90,135,38,90,116][+item.id-1])+'deg');front.append(pw);if(mode==='pixel'&&item.mosaic){let pix=big?new Image():(pixelImages.get(item.id)||new Image());if(!pix.getAttribute('src'))pix.src=big?assetRev(item.mosaic):assetRev('assets/'+item.id+'-cover-v20-mosaic.png');pix.alt='';pix.className='pixel-preview';pw.append(pix);const pixelReady=()=>front.classList.add('pixel-ready');if(pix.complete&&pix.naturalWidth)pixelReady();else{pix.addEventListener('load',pixelReady,{once:true});pix.addEventListener('error',()=>{pix.style.display='none';pixelReady()},{once:true})}}if(mode==='mono'){let mono=document.createElement('canvas');mono.className='mono-preview';mono.setAttribute('aria-hidden','true');pw.append(mono)}if(revealed.has(item.id))front.classList.add('revealed');
 if(refractIds.has(item.id)){const lens=document.createElement('div');lens.className='local-refraction';const reflected=img.cloneNode(false);reflected.alt='';reflected.setAttribute('aria-hidden','true');img.addEventListener('load',()=>{if(reflected.src!==img.src)reflected.src=img.src});lens.append(reflected);pw.append(lens)}
 if(holoIds.has(item.id)){const foil=document.createElement('div');foil.className='touch-hologram';foil.setAttribute('aria-hidden','true');pw.append(foil)}
 const stamp=document.createElement('div');stamp.className='optical-stamp';stamp.setAttribute('aria-hidden','true');stamp.style.setProperty('--stamp-image','url('+assetRev('assets/optic-v33-'+[0,1,3,2,5,4,0,3,4,1,4,1,5,3,2,1,2,5][+item.id-1]+'.webp')+')');pw.append(stamp);
 for(const name of ['card-shine','card-spectrum','card-glare','surface-grain','edge-sheen','card-light-detail']){let d=document.createElement('div');d.className=name;front.append(d)}if(kindFor(item.id)==='flip'&&big){const shell=document.createElement('div');shell.className='flip-shell';const back=document.createElement('div');back.className='flip-back';back.setAttribute('aria-hidden','true');const logo=document.createElement('img');logo.src=assetRev('assets/len-brand.webp');logo.alt='LEN';logo.className='flip-brand';const mini=img.cloneNode(false);mini.className='flip-photo-bg';mini.alt='';mini.removeAttribute('srcset');img.addEventListener('load',()=>{mini.src=img.src});const motto=document.createElement('div');motto.className='sentence';motto.textContent='关于美，我想提供一种可能。';motto.style.backgroundImage='url("'+assetRev('assets/len-imprint.png')+'")';back.append(mini,motto);shell.append(front,back);rot.append(shell)}else rot.append(front);el.append(rot);
 let s={el,item,rot,front,big,x:0,y:0,vx:0,vy:0,tx:0,ty:0,e:0,ev:0,te:0,pullX:0,pullY:0,pullVx:0,pullVy:0,pullTx:0,pullTy:0,frame:0,last:0,drag:null,edge:null};states.set(el,s);fit(s);s.surface=null;s.surfaceReady=false;s.photoWrap=pw;s.image=img;if(big)ensureSurface(s);if(front.dataset.mode==='mono')setupMono(s,img);return s}
function ensureSurface(s){if(!s.surfaceReady){s.surfaceReady=true;s.surface=createSurface(s.item.id,s.photoWrap,s.image)}return s.surface}
function setupMono(s,img){let cache=s.front.querySelector('.mono-preview');if(!cache)return;s.mono=cache;function paintBase(){let ratio=s.big?s.item.photoWidth/s.item.photoHeight:coverMap[s.item.id].coverSize[0]/coverMap[s.item.id].coverSize[1],m=900;cache.width=ratio>=1?m:Math.round(m*ratio);cache.height=ratio>=1?Math.round(m/ratio):m;let c=cache.getContext('2d');c.filter='grayscale(1)';c.drawImage(img,0,0,cache.width,cache.height);c.filter='none';s.monoCtx=c;for(let q of paintStrokes.get(s.item.id)||[])eraseMono(s,q);s.front.classList.add('mono-ready')}
 if(img.complete&&img.naturalWidth)paintBase();else img.addEventListener('load',paintBase,{once:true})}
function eraseMono(s,q){if(!s.monoCtx)return;let c=s.monoCtx,w=s.mono.width,h=s.mono.height,x=q.x*w,y=q.y*h,r=q.r*Math.min(w,h);c.save();if(!s.big){let cover=coverMap[s.item.id],src=cover.sourceRect,dst=cover.destRect,ow=cover.sourceSize[0],oh=cover.sourceSize[1],cw=cover.coverSize[0],ch=cover.coverSize[1];x=(dst[0]+(q.x*ow-src[0])*dst[2]/src[2])*w/cw;y=(dst[1]+(q.y*oh-src[1])*dst[3]/src[3])*h/ch;r=q.r*Math.min(ow,oh)*dst[2]/src[2]*w/cw;c.beginPath();c.rect(dst[0]*w/cw,dst[1]*h/ch,dst[2]*w/cw,dst[3]*h/ch);c.clip()}
 c.globalCompositeOperation='destination-out';let g=c.createRadialGradient(x,y,r*.14,x,y,r);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.56,'rgba(0,0,0,0.98)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.restore()}
function paint(s,e){let r=s.front.querySelector('.photo-wrap').getBoundingClientRect(),x=clamp((e.clientX-r.left)/r.width,0,1),y=clamp((e.clientY-r.top)/r.height,0,1);if(e.clientX<r.left-2||e.clientX>r.right+2||e.clientY<r.top-2||e.clientY>r.bottom+2)return;let b=.150,last=s.lastPaint,n=last?Math.max(1,Math.ceil(Math.hypot(x-last.x,y-last.y)/.027)):1,strokes=paintStrokes.get(s.item.id)||[];for(let i=1;i<=n;i++){let q={x:last?last.x+(x-last.x)*i/n:x,y:last?last.y+(y-last.y)*i/n:y,r:b};strokes.push(q);eraseMono(s,q);let old=states.get(slots[+s.item.id-1]);if(old&&old!==s)eraseMono(old,q)}
 paintStrokes.set(s.item.id,strokes);s.lastPaint={x,y};if(!s.paintTone||performance.now()-s.paintTone>350){s.paintTone=performance.now();tone('color',.20)}}
function fit(s,w=s.el.clientWidth,h=s.el.clientHeight){if(w<2||h<2)return;const ratio=s.big?s.item.photoWidth/s.item.photoHeight:.75,fw=Math.min(w,h*ratio),fh=fw/ratio;s.rot.style.width=px(fw);s.rot.style.height=px(fh);s.front.style.width='100%';s.front.style.height='100%'}
const ro=new ResizeObserver(es=>es.forEach(e=>{let s=states.get(e.target);if(s)fit(s)}));
// Only an actual edge grab stretches selected flexible cards, with the opposite edge anchored.
function edgeGrab(rect,x,y){
 if(!rect.width||!rect.height||x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return null;
 const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
 const ex=u<.24?-1:u>.76?1:0,ey=v<.24?-1:v>.76?1:0;
 return ex||ey?{x:ex,y:ey}:null;
}
function edgeDeform(edge,px,py){
 const ex=edge?.x||0,ey=edge?.y||0;
 const ax=clamp(px*ex/24,-1,1),ay=clamp(py*ey/24,-1,1);
 const sx=clamp(1+ax*(ax>=0?.205:.17)-ay*.054,.80,1.25),sy=clamp(1+ay*(ay>=0?.205:.17)-ax*.054,.80,1.25);
 return {sx,sy,skew:(ex*ay-ey*ax)*3.4,ox:ex===1?0:ex===-1?100:50,oy:ey===1?0:ey===-1?100:50,strain:Math.max(Math.abs(ax),Math.abs(ay)),bend:ax-ay};
}
// A continuous local displacement field, anchored at the exact point grabbed.
// Two orthogonal passes allow independent horizontal and vertical tension.
function bendInfluence(u,v,gu,gv){
 const r2=((u-gu)/.34)**2+((v-gv)/.34)**2;
 return Math.exp(-r2*1.35);
}
function bendScale(px,py){return {x:Math.abs(px)<.02?0:-px*2.65,y:Math.abs(py)<.02?0:-py*2.65}}
function prepareBend(s,grab){
 if(!grab||reduced)return;
 const w=s.front.offsetWidth,h=s.front.offsetHeight;if(w<2||h<2)return;
 const c=document.createElement('canvas');c.width=c.height=112;const g=c.getContext('2d'),im=g.createImageData(c.width,c.height);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4,u=-.25+1.5*x/(c.width-1),v=-.25+1.5*y/(c.height-1),z=bendInfluence(u,v,grab.u,grab.v);im.data[i]=Math.round(128+127*z);im.data[i+1]=128;im.data[i+2]=128;im.data[i+3]=255}
 g.putImageData(im,0,0);
 const map=$('#bendMap');map.setAttribute('x',-w*.25);map.setAttribute('y',-h*.25);map.setAttribute('width',w*1.5);map.setAttribute('height',h*1.5);map.setAttribute('href',c.toDataURL('image/png'));
 s.bend=grab;s.front.dataset.bending='false';
}
function clearBend(s){if(!s?.bend)return;s.bend=null;s.front.style.removeProperty('filter');s.front.dataset.bending='false'}
function drawBend(s){
 if(!s.bend||!s.big)return;
 const sc=bendScale(s.pullX,s.pullY),amount=Math.hypot(sc.x,sc.y);
 if(amount<1){s.front.style.removeProperty('filter');s.front.dataset.bending='false';return}
 const dx=$('#bendDx'),dy=$('#bendDy');dx.setAttribute('scale',sc.x.toFixed(2));dy.setAttribute('scale',sc.y.toFixed(2));
 s.front.style.filter='url(#card-bend-field)';s.front.dataset.bending='true';
 s.rot.style.setProperty('--local-strain',clamp(amount/85,0,1).toFixed(3));s.rot.style.setProperty('--local-angle',(Math.atan2(s.pullY,s.pullX)*180/Math.PI).toFixed(2)+'deg')
}
function draw(s){
 const x=clamp(50+s.x*2.75,0,100),y=clamp(50-s.y*3.1,0,100),e=clamp(s.e,0,1),st=s.rot.style,power=clamp(Math.hypot(s.pullX,s.pullY)/(s.big?24:15),0,1);
 st.setProperty('--rotate-x',s.y.toFixed(3));st.setProperty('--rotate-y',s.x.toFixed(3));st.setProperty('--pointer-x',x+'%');st.setProperty('--pointer-y',y+'%');st.setProperty('--edge-angle',(Math.hypot(x-50,y-50)<2?315:Math.atan2(x-50,50-y)*180/Math.PI+360)+'deg');st.setProperty('--background-x',(100-x*.9)+'%');st.setProperty('--background-y',(100-y*.9)+'%');
 st.setProperty('--effect-intensity',e.toFixed(3));st.setProperty('--scale',(1+e*(s.big?.024:.037)).toFixed(3));st.setProperty('--pull-power',power.toFixed(3));st.setProperty('--pull-x',s.pullX.toFixed(2)+'px');st.setProperty('--pull-y',s.pullY.toFixed(2)+'px');
 const d=edgeDeform(s.edge,s.pullX,s.pullY);
 st.setProperty('--edge-sx',d.sx.toFixed(4));st.setProperty('--edge-sy',d.sy.toFixed(4));st.setProperty('--edge-skew',d.skew.toFixed(3)+'deg');st.setProperty('--edge-anchor',d.ox+'% '+d.oy+'%');st.setProperty('--edge-strain',d.strain.toFixed(4));st.setProperty('--elastic-light-angle',(d.bend*25).toFixed(2)+'deg');if(!s.bend)st.setProperty('--local-strain','0');drawBend(s);
 // A real pull on the rigid card plane, not a warp of the photograph. The slight torsion releases with the spring.
 st.transform='translate3d('+s.pullX.toFixed(2)+'px,'+s.pullY.toFixed(2)+'px,0) rotateX('+s.y.toFixed(3)+'deg) rotateY('+s.x.toFixed(3)+'deg) rotateZ('+clamp(s.pullX*.065,-1.5,1.5).toFixed(3)+'deg) scale(var(--scale,1))';
}
function tick(s,t){
 if(!s.el.isConnected||states.get(s.el)!==s){s.frame=0;return}
 let dt=clamp((t-(s.last||t-16))/1000,.001,.04)*.70,n=Math.ceil(dt/.006),h=dt/n;s.last=t;
 for(let i=0;i<n;i++){
  s.vx+=(s.tx-s.x)*178*h-s.vx*18*h;s.vy+=(s.ty-s.y)*178*h-s.vy*18*h;s.ev+=(s.te-s.e)*155*h-s.ev*19*h;
  s.pullVx+=(s.pullTx-s.pullX)*145*h-s.pullVx*18*h;s.pullVy+=(s.pullTy-s.pullY)*145*h-s.pullVy*18*h;
  s.x+=s.vx*h;s.y+=s.vy*h;s.e+=s.ev*h;s.pullX+=s.pullVx*h;s.pullY+=s.pullVy*h
 }
 draw(s);
 if(Math.abs(s.tx-s.x)+Math.abs(s.ty-s.y)+Math.abs(s.vx)+Math.abs(s.vy)+Math.abs(s.te-s.e)+Math.abs(s.ev)+Math.abs(s.pullTx-s.pullX)+Math.abs(s.pullTy-s.pullY)+Math.abs(s.pullVx)+Math.abs(s.pullVy)>.018)s.frame=requestAnimationFrame(t=>tick(s,t));
 else{s.frame=0;s.last=0;s.x=s.tx;s.y=s.ty;s.e=s.te;s.pullX=s.pullTx;s.pullY=s.pullTy;if(!s.drag&&!s.pullTx&&!s.pullTy){s.edge=null;clearBend(s)}draw(s)}
}
function rotate(s,x,y,e,pullX=0,pullY=0){
 if(!s)return;if(e===0){s.rot.style.setProperty('--touch-active','0');s.surface?.release()}const foilGain=holoIds.has(s.item.id)?1.22:1;s.tx=clamp(x*foilGain,-25.4,25.4);s.ty=clamp(y*foilGain,-22.9,22.9);s.te=clamp(e,0,1);const max=s.big?24:15;s.pullTx=clamp(pullX,-max,max);s.pullTy=clamp(pullY,-max,max);
 if(reduced){s.x=s.tx;s.y=s.ty;s.e=s.te;s.pullX=s.pullY=0;draw(s)}else if(!s.frame)s.frame=requestAnimationFrame(t=>tick(s,t))
}
function elastic(v,max){return Math.sign(v)*max*(1-Math.exp(-Math.abs(v)/(max*3.6)))}

// Every one-shot uses the project's cut from Sound. Pointer speed controls two
// parallel takes of the tear. The audio clock closes the gate even if rendering stalls.
const soundNames='drop crinkle rustle squeeze tear peel opening tap turn film color pearl water shimmer pixel beads fan sand bloom wind flutter notch settle glass rim silk tab perforate snap'.split(' ');
const sounds={},buffers={},activeSfx=new Set(),played=new Map(),fallbackPlayers=new Set();
let audioCtx=null,audioOpening=null,openingSource=null,fxBus=null;
const AC=window.AudioContext||window.webkitAudioContext;
if(AC)try{
 audioCtx=new AC();
 fxBus=audioCtx.createGain();fxBus.gain.value=1.03;
 const limiter=audioCtx.createDynamicsCompressor();
 limiter.threshold.value=-6;limiter.knee.value=5;limiter.ratio.value=7;limiter.attack.value=.003;limiter.release.value=.11;
 fxBus.connect(limiter).connect(audioCtx.destination);
 for(const n of soundNames){
  fetch(assetRev('sfx/'+n+'.wav')).then(r=>r.arrayBuffer()).then(v=>audioCtx.decodeAudioData(v))
  .then(b=>{buffers[n]=b;document.body.dataset.soundCount=String(Object.keys(buffers).length)}).catch(()=>{});
 }
}catch{audioCtx=null}
for(const n of soundNames){
 const a=new Audio(assetRev('sfx/'+n+'.wav'));a.preload=audioCtx?'none':'auto';sounds[n]=a;
}
function unlockSound(){
 if(audioCtx&&audioCtx.state!=='running')audioCtx.resume().then(()=>document.body.dataset.sound='ready').catch(()=>{});
 else document.body.dataset.sound='ready';
}
document.addEventListener('pointerdown',unlockSound,{capture:true,passive:true});
document.addEventListener('keydown',unlockSound,{capture:true,passive:true});
const separation={shimmer:720,color:1080,turn:90,tap:70,rustle:180,crinkle:105,beads:128,water:130,pearl:155,sand:1480,glass:168,rim:2300,silk:490,notch:100};
function tone(n,volume=.65,rate=1){
 if(document.hidden||!sounds[n]||volume<=0)return;
 const now=performance.now();if(now-(played.get(n)??-1e5)<(separation[n]||32))return;
 if(!navigator.userActivation?.hasBeenActive&&audioCtx?.state==='suspended'&&!document.body.dataset.sound)return;
 played.set(n,now);
 unlockSound();
 if(audioCtx&&buffers[n]){
  const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();
  src.buffer=buffers[n];src.playbackRate.value=rate;gain.gain.value=volume;
  src.connect(gain).connect(fxBus);src.start();activeSfx.add(src);
  src.onended=()=>{activeSfx.delete(src);gain.disconnect()};
  if(n==='opening')openingSource=src;document.body.dataset.lastSound=n;return;
 }
 const a=sounds[n].cloneNode();a.volume=clamp(volume,0,1);a.playbackRate=rate;
 if(n==='opening')audioOpening=a;fallbackPlayers.add(a);a.onended=()=>fallbackPlayers.delete(a);
 a.play().then(()=>document.body.dataset.lastSound=n).catch(()=>fallbackPlayers.delete(a));
}
// Scrub the foil by distance. Adjacent grains come from adjacent pieces of
// a real take. A second, quicker tear adds the hard edge on fast movements.
// Nothing loops while the finger is stationary.
const ripSound=(()=>{
 const voices=new Set();let prev=0,speed=0,at=0,timer=0,lastGrain=-1,dragged=0,backed=0,grainNo=0;
 function stop(){
  clearTimeout(timer);
  if(audioCtx){
   const t=audioCtx.currentTime;
   for(const q of voices){
    const g=q.bus.gain;
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues(t);
    g.setTargetAtTime(0,t,.006);try{q.src.stop(t+.029)}catch{}
   }
  }
  voices.clear();document.body.dataset.tearing='off'
 }
 function grain(id,position,amount,rate,seconds,when,pan){
  const b=buffers[id];if(!b)return;
  const src=audioCtx.createBufferSource(),bus=audioCtx.createGain(),stereo=audioCtx.createStereoPanner?.();
  const offset=clamp(position,0,1)*Math.max(0,b.duration-seconds*rate-.014);
  src.buffer=b;src.playbackRate.value=rate;
  src.connect(bus);
  if(stereo){stereo.pan.value=pan;bus.connect(stereo).connect(fxBus)}else bus.connect(fxBus);
  const g=bus.gain;
  g.setValueAtTime(0,when);
  g.linearRampToValueAtTime(amount,when+.005);
  g.linearRampToValueAtTime(amount*.91,when+seconds*.31);
  g.linearRampToValueAtTime(0,when+seconds);
  const q={src,bus};voices.add(q);src.onended=()=>{voices.delete(q);bus.disconnect();stereo?.disconnect()};
  src.start(when,offset);src.stop(when+seconds+.003);
 }
 function move(p,time=performance.now()){
  const delta=p-prev;if(Math.abs(delta)<.00045)return;
  const ms=clamp(time-at,5,166);at=time;prev=p;
  speed=clamp(speed*.46+Math.abs(delta)*1000/ms*.54,.04,4);
  const t=audioCtx?.currentTime||0;
  if(delta<0){
   backed+=Math.abs(delta);
   if(backed>.029){backed=0;stop();tone('rustle',.36,1.06)}
   return
  }
  backed=0;dragged+=delta;
  if(dragged<.003||(t-lastGrain<.014&&dragged<.055))return;
  clearTimeout(timer);
  const energy=clamp((speed-.12)/1.8,0,1),pan=(p-.5)*.58;
  if(audioCtx&&buffers.peel&&buffers.tear){
   const distance=dragged;const count=clamp(Math.ceil(distance/.061),1,3);
   const spacing=clamp(t-lastGrain,.016,.068),span=clamp(.050+spacing*1.34,.073,.143);
   for(let j=0;j<count;j++){
    const u=clamp(p-distance*(1-(j+.40)/count),0,1),when=t+j*.011;
    const rate=.786+.258*energy+.047*Math.sin(u*21);
    // At slow speed the textured individual fibres remain apparent. At high
    // speed the more continuous tear sits mostly above the first recording.
    const overlap=clamp(spacing/.030,.60,1.3)/Math.sqrt(count);
    const toothPhase=1-.096*Math.cos(u*2*Math.PI*22);
    grain('tear',.055+.892*u,(.883-.25*energy)*overlap*toothPhase,rate,span,when,pan);
    grain('peel',.064+.86*u,(.255+.575*energy)*overlap,.84+.249*energy,span*.9,when+.002,pan*.77);
    const tooth=Math.floor(u*22);
    if(tooth!==grainNo&&tooth%3===1){
     grain('perforate',.28+((.17+tooth*.211)%1)*.695,.76+.09*energy,.82+u*.19,.084,when,pan);
    }
    if(tooth!==grainNo&&tooth%4===2){
     grain('notch',.085+.021*(tooth%5),.31+.08*energy,.68+.19*u,.074,when+.003,pan*.83);
    }
    grainNo=tooth;
   }
   document.body.dataset.tearAt=p.toFixed(3);document.body.dataset.grains=String((+document.body.dataset.grains||0)+count);
  }else{
   if(time-lastGrain*1000>90)tone('perforate',.48,.9+.25*energy)
  }
  lastGrain=audioCtx?t:time*.001;dragged=0;document.body.dataset.tearing='moving';
  timer=setTimeout(stop,87);
 }
 return {start(){stop();prev=speed=dragged=backed=grainNo=0;at=performance.now();lastGrain=-1;document.body.dataset.grains='0'},move,stop};
})();

function softenForHand(){
 clearTimeout(duckTimer);ducked=true;
 if(musicWanted&&!music.paused)fadeMusic(musicBase*.235,75);
}
function restoreAfterHand(){
 clearTimeout(duckTimer);ducked=false;
 if(musicWanted&&!music.paused)fadeMusic(musicBase,450);
}
function popScore(){
 // Positive offsets follow the arc, landing and five-perforation fold.
 const parts=[['snap',19,.79,1.10],['bloom',41,.87,.91],['wind',98,.47,1.12],['fan',246,.71,.91],
  ['flutter',432,.62,1.11],['turn',1220,.51,.87],['turn',1590,.46,1.04],
  ['film',1740,.40,1.03],['tap',2060,.63,.92],['beads',2180,.48,1.13],['settle',2280,.74,1.07]];
 for(const [id,at,gain,speed] of parts){
  if(reduced&&at>1200)continue;
  if(at===0)tone(id,gain,speed);else popTimers.push(setTimeout(()=>{if(opened)tone(id,gain,speed)},at))
 }
}
function quietEffects(){
 ripSound.stop();played.clear();
 for(const a of fallbackPlayers)a.pause();fallbackPlayers.clear();
 for(const src of activeSfx)try{src.stop()}catch{}
 activeSfx.clear();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)quietEffects()});
document.addEventListener('click',e=>{
 const id=e.target.closest('button')?.id;
 if(['profileClose','profileOpen','profileEgg','close'].includes(id))tone('turn',.24,id==='profileOpen'?.88:1.13);
 if(id==='musicToggle')tone('tap',.26,1.06);
});
function reveal(s,n){if(!s||revealed.has(s.item.id))return false;let mode=s.front.dataset.mode;if(mode!=='pixel')return false;revealed.add(s.item.id);s.front.classList.add('revealed');tone(n||(mode==='pixel'?'pixel':'color'),.68);for(let o of slots){let st=states.get(o);if(st&&st.item.id===s.item.id)st.front.classList.add('revealed')}return true}
function updateOpticPointer(s,e){
 if(!s||!s.front.dataset.optic)return;
 const rect=s.front.querySelector('.photo-wrap').getBoundingClientRect();if(!rect.width||!rect.height)return;
 const u=clamp((e.clientX-rect.left)/rect.width,0,1),v=clamp((e.clientY-rect.top)/rect.height,0,1);
 const st=s.rot.style;st.setProperty('--touch-active','1');st.setProperty('--touch-x',(u*100).toFixed(2)+'%');st.setProperty('--touch-y',(v*100).toFixed(2)+'%');
 st.setProperty('--touch-angle',(112+u*85+v*45).toFixed(2)+'deg');st.setProperty('--stamp-x',((u)*s.photoWrap.clientWidth).toFixed(1)+'px');st.setProperty('--stamp-y',((v)*s.photoWrap.clientHeight).toFixed(1)+'px');
 st.setProperty('--refract-dx',((u-.5)*4.2).toFixed(2)+'px');st.setProperty('--refract-dy',((v-.5)*4.2).toFixed(2)+'px');if(s.big||kindFor(s.item.id)==='sand'&&e.pointerType==='mouse'){const surface=ensureSurface(s);surface?.input(u,v,!!s.press||!!s.drag)}
}
function point(s,e){
 updateOpticPointer(s,e);
 let r=s.el.getBoundingClientRect(),w=s.big?s.rot.offsetWidth:r.width,h=s.big?s.rot.offsetHeight:r.height,x=clamp((e.clientX-(r.left+r.width*.5))*2/Math.max(1,w),-1,1),y=clamp((e.clientY-(r.top+r.height*.5))*2/Math.max(1,h),-1,1);
 rotate(s,x*18.2,-y*15.4,.25+Math.min(1,Math.hypot(x,y)*.8),x*(s.big?5:4),y*(s.big?5:4));
 if(s.front.dataset.mode==='pixel'&&Math.hypot(x,y)>.36)reveal(s,'pixel');
 if(Math.hypot(x,y)>.78&&['glitter','prism','spin'].includes(s.front.dataset.mode)&&(!s.lastShimmer||performance.now()-s.lastShimmer>1250)){s.lastShimmer=performance.now();tone('shimmer',.19)}
}
const lens=$('#photoMagnifier'),lensCanvas=lens.querySelector('canvas'),lensCtx=lensCanvas.getContext('2d');
let activeLens=null,lensFrame=0;
function lensSample(nw,nh,rect,x,y,diameter,zoom){
 const scale=Math.min(rect.width/nw,rect.height/nh),w=nw*scale,h=nh*scale;
 const ox=rect.left+(rect.width-w)/2,oy=rect.top+(rect.height-h)/2;
 const span=Math.min(nw,nh,diameter/(Math.max(.0001,scale)*zoom));
 const px=clamp((x-ox)/scale,0,nw),py=clamp((y-oy)/scale,0,nh);
 return {sx:clamp(px-span/2,0,nw-span),sy:clamp(py-span/2,0,nh-span),sw:span,sh:span};
}
function lensPlacement(x,y,diameter,w,h,touch){
 const r=diameter/2+6,dy=touch?(y-r-22<r?r+24:-r-24):0;
 return {x:clamp(x,r,Math.max(r,w-r)),y:clamp(y+dy,r,Math.max(r,h-r))};
}
function stopMagnifier(){
 if(activeLens){lens.classList.remove('visible');lens.dataset.active='false';activeLens=null}
 if(lensFrame)cancelAnimationFrame(lensFrame);lensFrame=0;
}
function lensTick(t){
 lensFrame=0;const a=activeLens;if(!a||states.get(large)!==a.s||viewer.hidden){stopMagnifier();return}
 const dt=clamp((t-(a.last||t-16))/1000,.001,.04),k=reduced?1:1-Math.exp(-dt*27);a.last=t;
 a.x+=(a.tx-a.x)*k;a.y+=(a.ty-a.y)*k;
 const rect=a.image.getBoundingClientRect(),diameter=a.diameter,point=lensPlacement(a.x,a.y,diameter,innerWidth,innerHeight,a.touch);
 const p=lensSample(a.image.naturalWidth,a.image.naturalHeight,rect,a.x,a.y,diameter,2.65);
 if(p.sw>0&&Number.isFinite(p.sx)){lensCtx.clearRect(0,0,lensCanvas.width,lensCanvas.height);lensCtx.imageSmoothingEnabled=true;lensCtx.imageSmoothingQuality='high';lensCtx.drawImage(a.image,p.sx,p.sy,p.sw,p.sh,0,0,lensCanvas.width,lensCanvas.height)}
 lens.style.setProperty('--lens-x',point.x.toFixed(2)+'px');lens.style.setProperty('--lens-y',point.y.toFixed(2)+'px');
 lens.dataset.sourceX=p.sx.toFixed(2);lens.dataset.sourceY=p.sy.toFixed(2);
 lensFrame=requestAnimationFrame(lensTick)
}
function beginMagnifier(s,p){if(s.press===p)tone('tap',.24,.84);
 if(s.press!==p||states.get(large)!==s||viewer.hidden||s.flipped)return;
 const img=s.front.querySelector('.photo-wrap>img:first-child');if(!img||!img.naturalWidth||!img.naturalHeight)return;
 p.active=true;s.surface?.stop();s.skipClick=true;s.drag=null;s.brush=null;s.lastPaint=null;rotate(s,0,0,0);s.edge=null;clearBend(s);draw(s);
 const diameter=Math.min(innerWidth*.48,innerHeight*.43,p.touch?190:242),scale=Math.min(devicePixelRatio||1,2);
 lensCanvas.width=lensCanvas.height=Math.round(diameter*scale);lens.style.setProperty('--lens-diameter',diameter+'px');lens.dataset.active='true';
 activeLens={s,image:img,x:p.x,y:p.y,tx:p.x,ty:p.y,touch:p.touch,diameter,last:0};
 lensTick(performance.now());lens.classList.add('visible');
}
function cancelPress(s){
 if(!s)return;if(s.press){clearTimeout(s.press.timer);s.press=null}if(activeLens?.s===s)stopMagnifier()
}
function flipCard(s){s.flipped=!s.flipped;const shell=s.rot.querySelector('.flip-shell');shell?.classList.toggle('flipped',s.flipped);s.rot.dataset.flipped=String(s.flipped);s.front.setAttribute('aria-hidden',String(s.flipped));s.rot.querySelector('.flip-back')?.setAttribute('aria-hidden',String(!s.flipped));$('#brushHint').textContent=s.flipped?'左右滑动，翻回正面':'左右滑动，翻个面';tone('turn',.4)}
function beginDetailGesture(s,p,e){
 if(kindFor(s.item.id)==='flip'){s.drag={id:p.id,x:p.x,y:p.y,tx:0,ty:0,flip:true,dx:0,dy:0};s.rot.querySelector('.flip-shell')?.classList.add('dragging');return}
 if(s.front.dataset.mode==='mono'){s.brush={id:p.id};s.lastPaint=null;if(s.frame)cancelAnimationFrame(s.frame);s.frame=0;s.x=s.tx=s.y=s.ty=s.vx=s.vy=0;s.pullX=s.pullY=s.pullTx=s.pullTy=s.pullVx=s.pullVy=0;s.e=s.te=.03;draw(s);paint(s,{clientX:p.x,clientY:p.y});return}
 updateOpticPointer(s,e);s.edge=p.edge;prepareBend(s,p.grab);s.drag={id:p.id,x:p.x,y:p.y,tx:p.tx,ty:p.ty};rotate(s,s.tx,s.ty,.62)
}
function wire(el,big=false){
 ro.observe(el);el.addEventListener('pointermove',e=>{let s=states.get(el);if(!s)return;
  if(big&&s.press&&s.press.id===e.pointerId){const p=s.press;
   if(p.active){if(activeLens){activeLens.tx=e.clientX;activeLens.ty=e.clientY}return}
   if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>8){clearTimeout(p.timer);s.press=null;beginDetailGesture(s,p,e)}else return;
  }
  if(big&&s.brush&&s.brush.id===e.pointerId){paint(s,e);return}
  if(big&&s.drag?.flip&&s.drag.id===e.pointerId){const dx=e.clientX-s.drag.x,dy=e.clientY-s.drag.y;s.drag.dx=dx;s.drag.dy=dy;s.rot.querySelector('.flip-shell')?.style.setProperty('--flip-drag',clamp(dx/Math.max(1,s.rot.offsetWidth)*160,-86,86)+'deg');return}
  if(big&&s.drag&&s.drag.id===e.pointerId){updateOpticPointer(s,e);let dx=e.clientX-s.drag.x,dy=e.clientY-s.drag.y;rotate(s,s.drag.tx+dx*.148,s.drag.ty-dy*.155,.35+Math.min(1,Math.hypot(dx,dy)/85)*.65,elastic(dx,24),elastic(dy,24));if(Math.hypot(dx,dy)>24&&s.front.dataset.mode==='pixel')reveal(s,'pixel');return}
  if(e.pointerType==='mouse'){mouseAt=performance.now();if(!big&&dragging?.id===e.pointerId)return;s.hoverEvent=e;if(!s.hoverFrame)s.hoverFrame=requestAnimationFrame(()=>{s.hoverFrame=0;if(states.get(el)!==s||!s.hoverEvent||s.press||s.drag||s.brush||!big&&dragging)return;const q=s.hoverEvent;s.hoverEvent=null;point(s,q)})}
 });
 el.addEventListener('pointerleave',()=>{let s=states.get(el);if(s){s.hoverEvent=null;if(s.hoverFrame)cancelAnimationFrame(s.hoverFrame);s.hoverFrame=0}if(s&&!s.press&&!s.drag&&!s.brush&&dragging?.card!==s)rotate(s,0,0,0)});
 if(big){
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('pointerdown',e=>{let s=states.get(el);if(!s||s.press||s.drag||s.brush||(e.button!==0&&e.pointerType==='mouse')||e.isPrimary===false)return;
   s.skipClick=false;const r=(s.flipped?s.rot:s.front.querySelector('.photo-wrap')).getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
   const rect=s.front.getBoundingClientRect(),flexible=stretchIds.has(s.item.id);
   const p={id:e.pointerId,x:e.clientX,y:e.clientY,tx:s.tx,ty:s.ty,touch:e.pointerType!=='mouse',edge:flexible?edgeGrab(rect,e.clientX,e.clientY):null,grab:flexible?{u:clamp((e.clientX-rect.left)/rect.width,0,1),v:clamp((e.clientY-rect.top)/rect.height,0,1)}:null,active:false};
   s.press=p;el.setPointerCapture(e.pointerId);updateOpticPointer(s,e);rotate(s,0,0,0);
   if(s.surface?.kind==='chase'&&s.surface.grab((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)){clearTimeout(p.timer);s.press=null;s.drag={id:p.id,x:p.x,y:p.y,tx:s.tx,ty:s.ty};return}
   p.timer=setTimeout(()=>beginMagnifier(s,p),420);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,e=>{let s=states.get(el);if(!s)return;
   if(s.press&&s.press.id!==e.pointerId||s.drag&&s.drag.id!==e.pointerId||s.brush&&s.brush.id!==e.pointerId)return;
   if(s.press&&event==='pointerup'&&!s.press.active){
    if(s.front.dataset.mode==='mono')beginDetailGesture(s,s.press,e);
    else if(s.surface&&['water','scatter','constellation','prismtap'].includes(s.surface.kind)){const r=s.front.querySelector('.photo-wrap').getBoundingClientRect();s.surface.tap((s.press.x-r.left)/r.width,(s.press.y-r.top)/r.height);tone(s.item.id==='03'?'water':s.item.id==='09'?'shimmer':'tap',s.item.id==='03'?.59:.30)}
    else if(kindFor(s.item.id)==='flip')flipCard(s)
   }
   if(s.drag?.flip){const shell=s.rot.querySelector('.flip-shell');shell?.classList.remove('dragging');shell?.style.removeProperty('--flip-drag');if(event==='pointerup'&&flipDecision(s.drag.dx,s.drag.dy,s.rot.offsetWidth))flipCard(s)}
   cancelPress(s);s.drag=null;s.brush=null;s.lastPaint=null;rotate(s,0,0,0);s.surface?.activate()
  })
 }
}
cards.forEach((item,i)=>{let el=document.createElement('button');el.type='button';el.className='slot';el.setAttribute('aria-label',item.title);build(el,item);wire(el);el.addEventListener('click',e=>{if(dragged){e.preventDefault();return}if(innerWidth<701&&i!==focus){go(i);tone("turn",.42);return}let state=states.get(el);if(innerWidth>=701&&reveal(state)){go(i);return}tone('tap',.65);openViewer(i)});track.append(el);slots.push(el)});wire(large,true);
let phase=0,phaseTarget=0,phaseV=0,orbitFrame=0,orbitLast=0,dragging=null,dragged=false,scrollClock=0;

// A continuous 3D drum of prints. Project bent segments of the paper itself;
// use the original live DOM finish when a print comes to rest facing the lens.
const dialView=$('#dialView'),expandHint=$('#expandHint');
let dial=null,hintSeen=false,lastDetent=START_CARD,previewMode='pouch';
function makeDial(view){
 const gl=view.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,depth:true});
 if(!gl)return null;
 const vertex=`
 precision highp float;
 attribute vec2 aUv;
 uniform vec2 uView,uSize;
 uniform float delta,uLayer,camber;
 varying vec2 uv;varying float ang;varying float bow;
 void main(){
  uv=aUv;
  float W=uView.x,H=uView.y,dist=abs(delta),t=min(1.,dist);
  float angle=delta*.869;
  float d=sign(delta);
  float scale=1.-.099*t*t;
  float radius=.365+.154*t;
  float xx=W*(.683*sin(delta*1.032)+.011*delta);
  float zz=-W*(.686*(1.-cos(delta*1.032)));
  float ax=(aUv.x-.5);
  float curve=.001+.839*pow(t,1.68);
  float u=angle+ax*curve;
  float r=uSize.x*scale/curve;
  float posX=xx+r*(sin(u)-sin(angle));
  float posZ=zz+r*(cos(u)-cos(angle));
  float posY=(aUv.y-.5)*uSize.y*scale+6.-t*t*8.;
  // Slight camber along the long edge and a separate 3px light card stock.
  float bendY=1.-4.*(aUv.y-.5)*(aUv.y-.5);
  posX-=t*d*bendY*W*.026;
  posZ+=t*bendY*W*.036;
  posY+=t*t*(ax*d)*W*.041;
  posX-=uLayer*3.*sin(u);posY+=uLayer*2.8;posZ-=uLayer*3.2*cos(u);
  float cam=W*2.07;
  float k=(cam-posZ)/cam;
  gl_Position=vec4(2.*posX/W,-2.*posY/H,-posZ/(W*2.2),k);
  float flatScale=1.-.22*t*t;
  float baseX=xx/(1.+.3314*(1.-cos(delta*1.032)));
  float flatX=baseX+ax*uSize.x*flatScale*cos(delta*.840376);
  float flatY=(aUv.y-.5)*uSize.y*flatScale+6.-t*8.+uLayer*2.9;
  vec2 landing=vec2(2.*flatX/W,-2.*flatY/H);
  gl_Position.xy=mix(landing*k,gl_Position.xy,camber);
  ang=u;bow=bendY;
 }`;
 const fragment=`
 precision highp float;
 varying vec2 uv;
 varying float ang;varying float bow;
 uniform sampler2D image;
 uniform vec2 uSize;
 uniform float delta,uLayer,mono,visibility,camber;
 float rr(vec2 xy,vec2 size,float rad){
  vec2 q=abs(xy)-size+rad;
  return min(max(q.x,q.y),0.)+length(max(q,0.))-rad;
 }
 void main(){
  vec2 p=(uv-.5)*uSize;
  float edge=rr(p,uSize*.5,8.);
  if(edge>.15)discard;
  float inset=mix(3.,3.65,camber);
  vec2 st=clamp((uv*uSize-inset)/(uSize-2.*inset),0.,1.);
  vec3 pic=texture2D(image,st).rgb;
  pic=mix(pic,vec3(dot(pic,vec3(.2126,.7152,.0722))),mono);
  float t=min(1.,abs(delta));
  float beam=exp(-pow(abs(abs(ang)-1.07+.052*bow)/.145,2.));
  float spec=exp(-pow(abs(abs(ang)-.638+.067*bow)/.22,2.));
  pic=pic*(1.-camber*t*(.085+.13*smoothstep(.58,1.22,abs(ang))))+camber*t*(.157*beam+.061*spec);
  vec3 stock=mix(vec3(.996,.988,.953),vec3(.73,.75,.77),.56*abs(sin(ang))+.13*uv.y)+.105*beam;
  stock=mix(vec3(.97,.967,.946),stock,camber);
  vec3 col=mix(pic,stock,smoothstep(-inset-.45,-inset+.41,edge));
  if(uLayer>.01)col=stock*(.89-.1*uLayer);
  gl_FragColor=vec4(col,visibility);
 }`;
 const compile=(src,type)=>{
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader
 };
 const program=gl.createProgram();
 try{
  gl.attachShader(program,compile(vertex,gl.VERTEX_SHADER));gl.attachShader(program,compile(fragment,gl.FRAGMENT_SHADER));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 }catch(e){console.warn('Photo dial',e.message);return null}
 gl.useProgram(program);
 const loc={};for(const k of ['uView','uSize','delta','image','mono','uLayer','visibility','camber'])loc[k]=gl.getUniformLocation(program,k);
 const verts=[],idx=[],nx=48,ny=20;
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  verts.push(x/nx,y/ny);
  if(x* y>0){const a=y*(nx+1)+x;idx.push(a-nx-2,a-1,a,a-nx-2,a,a-nx-1)}
 }
 const vb=gl.createBuffer(),ib=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
 const at=gl.getAttribLocation(program,'aUv');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
 const cache=new Map();
 function useImage(i){
  const id=cards[i].id,img=coverImages.get(id);
  if(!img?.naturalWidth)return false;
  const pix=id==='17'&&!revealed.has(id)&&pixelImages.get(id)?.naturalWidth?pixelImages.get(id):null;
  const needsPaint=modes[i]==='mono'&&(paintStrokes.get(id)?.length??0)>0;
  const stamp=[id,Boolean(pix),needsPaint?paintStrokes.get(id).length:0].join('-');
  let info=cache.get(id);
  if(!info||info.stamp!==stamp){
   const plane=document.createElement('canvas');plane.width=576;plane.height=768;
   const c=plane.getContext('2d');
   c.imageSmoothingEnabled=!pix;c.drawImage(pix||img,0,0,plane.width,plane.height);
   const mask=states.get(slots[i])?.mono;if(needsPaint&&mask?.width)c.drawImage(mask,0,0,plane.width,plane.height);
   const tex=info?.tex||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plane);
   info={tex,stamp};cache.set(id,info);
  }
  gl.bindTexture(gl.TEXTURE_2D,info.tex);
  gl.uniform1f(loc.mono,modes[i]==='mono'&&!needsPaint?1:0);
  return true;
 }
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);
 let lost=false;view.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;view.hidden=true;for(const el of slots)el.classList.remove('carved')});
 function redraw(w,h,size,items,bend=1){
  if(lost)return [];
  const dpr=Math.min(2.35,Math.max(1.48,devicePixelRatio||1)),x=Math.round(w*dpr),y=Math.round(h*dpr);
  if(view.width!==x||view.height!==y){view.width=x;view.height=y;gl.viewport(0,0,x,y)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(loc.uView,w,h);gl.uniform2f(loc.uSize,size,size*4/3);gl.uniform1f(loc.camber,bend);
  gl.activeTexture(gl.TEXTURE0);gl.uniform1i(loc.image,0);
  const drawn=[];
  for(const {i,d,alpha} of items){
   if(!useImage(i))continue;
   gl.uniform1f(loc.delta,d);gl.uniform1f(loc.visibility,alpha);
   for(const z of [1,.5,0]){gl.uniform1f(loc.uLayer,z);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0)}
   drawn.push(i);
  }
  view.dataset.curved=String(drawn.length);
  return drawn;
 }
 view.dataset.triangles=String(idx.length/3);return {redraw,reset(){for(const e of cache.values())gl.deleteTexture(e.tex);cache.clear()}}
}
function showDialHint(){
 expandHint.hidden=hintSeen||innerWidth>=701||!opened||!viewer.hidden||gallery.inert||!profile.hidden;
}
let dialBend=1,bendAt=0,bendFrame=0;
function resetCamber(){
 if(bendFrame)cancelAnimationFrame(bendFrame);
 bendAt=bendFrame=0;dialBend=1
}
function beginCamber(){
 if(reduced||!opened||innerWidth>=701||bendAt||gallery.hidden)return;
 bendAt=performance.now();dialBend=0;
 dialLayout(true);
 const step=t=>{
  bendFrame=0;
  if(!opened||innerWidth>=701||gallery.hidden){resetCamber();return}
  dialBend=S((t-bendAt)/380);
  dialLayout(true);
  if(dialBend<1)bendFrame=requestAnimationFrame(step)
 };
 bendFrame=requestAnimationFrame(step)
}
function dialLayout(mobile){
 const W=innerWidth,H=innerHeight,t=performance.now(),allowed=mobile&&opened&&(bendAt||!gallery.classList.contains('unboxing'))&&!gallery.hidden;
 if(allowed&&!dial)dial=makeDial(dialView);
 const size=Math.min(W*.612,H*.432);
 const items=[];
 if(allowed&&dial){
  for(let i=0;i<slots.length;i++){
   const d=((i-phase+9)%18+18)%18-9,a=Math.abs(d);
   if(a<.047||a>=1.48)continue;
   items.push({i,d,alpha:1-S((a-1.10)/.38)});
  }
 }
 const ids=items.length?dial.redraw(W,H,size,items,dialBend):[];
 for(let i=0;i<slots.length;i++)slots[i].classList.toggle('carved',ids.includes(i));
 dialView.hidden=!ids.length;
 showDialHint();
 const moving=Math.abs(phase-Math.round(phase))>.055;
 expandHint.classList.toggle('shifting',moving);
 if(allowed&&lastDetent!==focus){
  if(dragging?.swipe||dragDots)tone('notch',.42,1.05);
  lastDetent=focus;
 }
 gallery.dataset.focus=cards[focus].id;
}
function aimDial(p){
 if(reduced){ringTarget(p);return}
 phase=phaseTarget=p;phaseV=0;ringLayout();
}
// The curved image is projected behind the DOM card plane. Route taps in its
// exposed portion using the same measured display width as the projection.
let dialTapAt=-2000;
function tapDial(clientX,clientY){
 if(innerWidth>=701||gallery.inert||!viewer.hidden||!profile.hidden)return false;
 const w=Math.min(innerWidth*.612,innerHeight*.432),x=clientX-innerWidth*.5,y=clientY-(innerHeight*.5+6);
 if(Math.abs(x)<=w*.5&&Math.abs(y)<=w*2/3+5){
  tone('tap',.56);openViewer(focus);
 }else if(Math.abs(x)>w*.5&&Math.abs(y)<w*.585){
  ringTarget(Math.round(phaseTarget)+Math.sign(x));tone('turn',.47);
 }else return false;
 dialTapAt=performance.now();return true
}
belt.addEventListener('click',e=>{
 if(!e.detail||innerWidth>=701)return;
 if(dragged||performance.now()-dialTapAt<290||tapDial(e.clientX,e.clientY)){
  e.preventDefault();e.stopImmediatePropagation()
 }
},true);
// A quick tap after swiping the dots can lack a synthetic click on touch screens.
let hintPress=null;
expandHint.style.touchAction='manipulation';
function expandFromHint(){
 if(gallery.inert||expandHint.hidden||!viewer.hidden||!profile.hidden)return;
 tone('tap',.49);openViewer(focus)
}
expandHint.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.pointerType==='mouse')return;
 hintPress={id:e.pointerId,x:e.clientX,y:e.clientY}
});
expandHint.addEventListener('pointercancel',()=>{hintPress=null});
expandHint.addEventListener('pointerup',e=>{
 const p=hintPress;hintPress=null;
 if(!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>11)return;
 expandFromHint()
});
expandHint.addEventListener('touchend',e=>{
 if(!viewer.hidden&&e.cancelable)e.preventDefault()
},{passive:false});
expandHint.addEventListener('click',expandFromHint);
function expandPrint(i){
 hintSeen=true;showDialHint();
 const s=states.get(large);if(!s||reduced)return;
 const a=slots[i].getBoundingClientRect(),b=s.rot.getBoundingClientRect();if(!a.width||!b.width)return;
 const ratio=clamp(a.width/b.width,.43,.93),y=a.y+a.height/2-b.y-b.height/2,x=a.x+a.width/2-b.x-b.width/2;
 const anim=large.animate([{scale:ratio,translate:x+'px '+y+'px',opacity:.67,offset:0,easing:'cubic-bezier(.14,.79,.24,1)'},
 {scale:1.027,translate:'0 -4px',opacity:1,offset:.76,easing:'cubic-bezier(.26,.67,.24,1)'},{scale:1,translate:'0 0',opacity:1}],{duration:516});
 detailMotion.push(anim);
}

function ringLayout(){if(belt.scrollLeft)belt.scrollLeft=0;if(belt.scrollTop)belt.scrollTop=0;let mobile=innerWidth<701,W=innerWidth,H=innerHeight,mid=Math.round(phase),limit=mobile?1:W<1050?1:2;
 for(let i=0;i<18;i++){let d=((i-phase+9)%18+18)%18-9,abs=Math.abs(d),integerDist=Math.abs(((i-mid+9)%18+18)%18-9),v=integerDist<=limit?1:0,edgePhase=clamp((abs-limit)/.5,0,1),visual=mobile?1-S((abs-1.08)/.41):1-edgePhase*edgePhase*(3-2*edgePhase);
 let sc=mobile?1-.22*Math.min(1,abs*abs):Math.max(.40,abs<=1?1-.32*abs:.68-.26*(abs-1)),x=mobile?W*(.683*Math.sin(d*1.032)+.011*d)/(1+.3314*(1-Math.cos(d*1.032))):Math.sign(d)*(abs<=1?abs*.255*W:(.255+Math.min(1,abs-1)*.158)*W),y=mobile?6-Math.min(1,abs)*8:20-Math.min(2,abs)*61;
 let el=slots[i],u=el.style;if(visual<=.0001&&u.visibility==='hidden'&&!gallery.classList.contains('unboxing'))continue;u.setProperty('--ring-x',x+'px');u.setProperty('--ring-y',y+'px');u.setProperty('--ring-scale',sc.toFixed(3));u.setProperty('--ring-yaw',(mobile?-d*48.15:-Math.sign(d)*Math.min(22,abs*12))+'deg');u.setProperty('--ring-depth',String(sc));u.setProperty('--ring-visible',visual.toFixed(4));u.setProperty('--single-opacity','1');u.zIndex=String(Math.round(20+sc*170));u.visibility=visual>0.0001?'visible':'hidden';if(el.tabIndex!==(v?0:-1))el.tabIndex=v?0:-1;const hidden=v?'false':'true';if(el.getAttribute('aria-hidden')!==hidden)el.setAttribute('aria-hidden',hidden);u.pointerEvents=v&&visual>.04?'auto':'none';if(visual<=.0001)states.get(el)?.surface?.stop()}
 const newFocus=((mid%18)+18)%18;focus=newFocus;syncDots();dialLayout(mobile);const hint=$('#galleryTouchHint'),label=cardPrompt(cards[focus]);if(hint.textContent!==label){hint.textContent=label;hint.hidden=!label}if(opened&&!fullPhotos.has(cards[focus].id))queueFull(cards[focus]);}
function ringTick(t){let dt=Math.min(.032,(t-(orbitLast||t-16))/1000),n=Math.ceil(dt/.006),h=dt/n;orbitLast=t;for(let i=0;i<n;i++){phaseV+=(phaseTarget-phase)*105*h-phaseV*15*h;phase+=phaseV*h}ringLayout();if(Math.abs(phaseTarget-phase)+Math.abs(phaseV)>.0015){orbitFrame=requestAnimationFrame(ringTick)}else{orbitFrame=0;orbitLast=0;phase=phaseTarget;ringLayout()}}
function ringTarget(t){phaseTarget=t;if(reduced){phase=t;ringLayout()}else if(!orbitFrame)orbitFrame=requestAnimationFrame(ringTick)}
function go(i){let d=((i-Math.round(phaseTarget)+9)%18+18)%18-9;ringTarget(Math.round(phaseTarget)+d)}
function centerIndex(){ringLayout()}
$('#left').onclick=()=>{ringTarget(Math.round(phaseTarget)-1);tone('turn',.32)};$('#right').onclick=()=>{ringTarget(Math.round(phaseTarget)+1);tone('turn',.32)}
belt.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;const card=states.get(e.target.closest('.slot'));dragging={id:e.pointerId,x:e.clientX,y:e.clientY,start:phaseTarget,lastX:e.clientX,lastT:performance.now(),vel:0,card,swipe:false};dragged=false;if(card&&holoIds.has(card.item.id)){updateOpticPointer(card,e);rotate(card,card.tx,card.ty,.66)}});
belt.addEventListener('pointermove',e=>{if(!dragging||dragging.id!==e.pointerId)return;let dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;if(dragging.card){updateOpticPointer(dragging.card,e);if(Math.hypot(dx,dy)>7)rotate(dragging.card,dx*.095,-dy*.11,.36+Math.min(1,Math.hypot(dx,dy)/70)*.64,elastic(dx,15),elastic(dy,15));}
 if(Math.hypot(dx,dy)>9&&!dragged){dragged=true;belt.setPointerCapture(e.pointerId)}
 if(Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)*.65){dragging.swipe=true;let now=performance.now();dragging.vel=(e.clientX-dragging.lastX)/Math.max(8,now-dragging.lastT);dragging.lastX=e.clientX;dragging.lastT=now;if(innerWidth<701){aimDial(dragging.start-dx/Math.max(115,innerWidth*.49))}else ringTarget(dragging.start-dx/132)}
});
function ringRelease(e){if(!dragging||dragging.id!==e.pointerId)return;let was=dragged,swipe=dragging.swipe,v=dragging.vel,start=Math.round(dragging.start),dx=dragging.lastX-dragging.x;rotate(dragging.card,0,0,0);
 const touchTap=!was&&e.pointerType==='touch'&&Math.hypot(dx,e.clientY-dragging.y)<10;
 dragging=null;
 if(touchTap&&tapDial(e.clientX,e.clientY)){e.preventDefault();return}
 if(was){if(swipe){ringTarget(innerWidth<701?start+(Math.abs(dx)>Math.max(27,innerWidth*.109)||Math.abs(v)>.43?(dx<0?1:-1)*Math.max(1,Math.round(Math.abs(dx)/Math.max(115,innerWidth*.49))):0):Math.round(phaseTarget-clamp(v*1.65,-3,3)));tone('turn',.32)}else ringTarget(start);setTimeout(()=>dragged=false,180)}}
function cancelRing(e){if(!dragging||e?.pointerId!=null&&dragging.id!==e.pointerId)return;rotate(dragging.card,0,0,0);dragging=null;dragged=false;ringTarget(Math.round(phaseTarget))}
window.addEventListener('pointerup',ringRelease);window.addEventListener('pointercancel',cancelRing);belt.addEventListener('lostpointercapture',e=>{if(e.target===belt)cancelRing(e)});window.addEventListener('blur',cancelRing);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelRing()});
belt.addEventListener('wheel',e=>{e.preventDefault();if(performance.now()-scrollClock<170)return;scrollClock=performance.now();let d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;ringTarget(Math.round(phaseTarget)+(d>0?1:-1));tone('turn',.25)},{passive:false});
window.addEventListener('resize',()=>{cancelRing();if(!gallery.classList.contains('unboxing'))ringLayout()});
let detailMotion=[],detailGhost=null,profileMotion=[];
function clearDetailMotion(){for(const a of detailMotion)a.cancel();detailMotion=[];detailGhost?.remove();detailGhost=null}
function showCard(i,animate=true){states.get(large)?.surface?.stop();cancelPress(states.get(large));clearBend(states.get(large));let next=(i+18)%18,dir=i-selected<0?-1:1,move=animate&&!reduced&&next!==selected&&!!large.firstElementChild&&!viewer.hidden;
 clearDetailMotion();
 if(move){const ghost=large.cloneNode(true);ghost.removeAttribute('id');ghost.classList.add('detail-ghost');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
 const src=large.querySelectorAll('canvas'),dst=ghost.querySelectorAll('canvas');src.forEach((c,j)=>dst[j]?.getContext('2d')?.drawImage(c,0,0));viewer.append(ghost);detailGhost=ghost;
 const a=ghost.animate([{translate:'0 0',scale:'1',opacity:1},{translate:(-dir*76)+'px 0',scale:'.94',opacity:0}],{duration:235,easing:'cubic-bezier(.25,.63,.38,1)',fill:'both'});
 detailMotion.push(a);a.onfinish=()=>{ghost.remove();if(detailGhost===ghost)detailGhost=null};
 }
 states.get(large)?.surface?.destroy();selected=next;large.hidden=false;onNewArt();const newState=build(large,cards[selected],true);prepareRitual(newState);if(newState.surface?.kind==='sand')newState.surface.input(.5,.70);newState.surface?.activate();const hint=$('#brushHint');hint.textContent=cardPrompt(cards[selected]);hint.hidden=!hint.textContent;hint.style.animation='none';void hint.offsetWidth;hint.style.animation='';$('#profileEgg').hidden=cards[selected].id!=='18';viewer.classList.toggle('egg-found',cards[selected].id==='18');const entry=$('#doorDetail');if(entry)entry.hidden=cards[selected].id!=='12';$('#viewerIndex').textContent='';fit(states.get(large));requestAnimationFrame(()=>fit(states.get(large)));
 if(move){const a=large.animate([{translate:(dir*92)+'px 0',scale:'.945',opacity:.35,offset:0,easing:'cubic-bezier(.18,.74,.28,1)'},{translate:(-dir*7)+'px 0',scale:'1.018',opacity:1,offset:.69,easing:'cubic-bezier(.22,.68,.32,1)'},{translate:'0 0',scale:'1',opacity:1,offset:1}],{duration:455,fill:'none'});detailMotion.push(a)}
}
function openViewer(i){clearBeat();viewer.hidden=false;gallery.inert=true;gallery.classList.add('detail-open');viewer.classList.add('show');showCard(i,false);expandPrint(i);$('#close').focus({preventScroll:true})}
function closeViewer(){resetArt();states.get(large)?.surface?.stop();cancelPress(states.get(large));clearBend(states.get(large));$('#profileEgg').hidden=true;viewer.classList.remove('egg-found');clearDetailMotion();viewer.classList.remove('show');viewer.hidden=true;gallery.inert=false;gallery.classList.remove('detail-open');go(selected);startBeat()}
$('#close').onclick=closeViewer;$('#prev').onclick=()=>{showCard(selected-1);tone('turn',.32)};$('#next').onclick=()=>{showCard(selected+1);tone('turn',.32)};large.addEventListener('click',()=>{const s=states.get(large);if(s?.skipClick){s.skipClick=false;return}reveal(s)});window.addEventListener('blur',()=>cancelPress(states.get(large)));document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPress(states.get(large))});
document.addEventListener('keydown',e=>{if(document.querySelector('#doorStory[open]'))return;if(!profile.hidden){if(e.key==='Escape')closeProfile();return}if(gallery.classList.contains('unboxing'))return;if(!viewer.hidden){if(e.key==='Escape')closeViewer();if(e.key==='ArrowRight')showCard(selected+1);if(e.key==='ArrowLeft')showCard(selected-1)}else if(!gallery.hidden){if(e.key==='ArrowRight')go(focus+1);if(e.key==='ArrowLeft')go(focus-1)}});
window.addEventListener('deviceorientation',e=>{if(gallery.classList.contains('unboxing'))return;if(!gyroEnabled||e.beta==null||e.gamma==null||performance.now()-mouseAt<700)return;if(!gyroBase)gyroBase={b:e.beta,g:e.gamma};if(!opened&&!packDrag&&!tearState&&!autoActive){if(reduced||!profile.hidden)return;packYawTarget=restYaw+clamp((e.gamma-gyroBase.g)*.48,-8,8);packPitchTarget=clamp((e.beta-gyroBase.b)*.36,-6,6);startTurn();return}let x=clamp((e.gamma-gyroBase.g)*.92,-18.2,18.2),y=clamp((e.beta-gyroBase.b)*-.8,-15.4,15.4);let s=states.get(viewer.hidden?slots[focus]:large);if(s&&!s.press&&!s.drag&&!s.brush){const u=clamp(.5+x/36,0,1),v=clamp(.5-y/32,0,1);s.rot.style.setProperty('--touch-active','1');s.rot.style.setProperty('--touch-x',u*100+'%');s.rot.style.setProperty('--touch-y',v*100+'%');s.rot.style.setProperty('--stamp-x',u*s.photoWrap.clientWidth+'px');s.rot.style.setProperty('--stamp-y',v*s.photoWrap.clientHeight+'px');rotate(s,x,y,.19+Math.min(1,Math.hypot(x,y)/22)*.8);if(kindFor(s.item.id)==='sand')ensureSurface(s)?.input(u,v)}},{passive:true});
function enableGyro(){if(gyroWarned)return;gyroWarned=true;let D=window.DeviceOrientationEvent;if(!D)return;if(typeof D.requestPermission==='function'){D.requestPermission().then(r=>{gyroEnabled=r==='granted';gyroBase=null}).catch(()=>{})}else{gyroEnabled=true;gyroBase=null}}
function resizeCanvas(){let d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}window.addEventListener('resize',resizeCanvas);resizeCanvas();
const palette=['#f879ae','#f6a16d','#fbe07d','#b5df7b','#6ed8c1','#68c7e7','#9da9ee','#d69bdf'];function origin(){let r=pack.getBoundingClientRect();return{x:r.x+r.width*.50,y:r.y+r.height*.08}}
function openingTiming(index,visible,hero,reduced){
 if(reduced)return {delay:0,duration:200};
 return hero?{delay:435,duration:1800}:visible?{delay:480+(index%5)*37,duration:1560}:{delay:350+(index%8)*42,duration:1290};
}
function openingPhase(age){return age<.08?'tension':age<.20?'tear':age<.36?'release':age<1.18?'eject':age<2.30?'settle':'done'}
function openingMeshAge(age){return age<0?age:age<=.35?age:.35+(age-.35)*.40}
function drawOpeningLight(p,age,w,h){
 if(reduced||age<0||age>2.02)return;
 const actualAge=age;age*=.53;
 const span=Math.min(w,h),rise=1-Math.exp(-age*10),fade=Math.min(1,1.3*Math.exp(-age*4.2)),hot=Math.min(1,1.3*Math.exp(-age*7.8));
 ctx.save();
 const haloRadius=span*(.065+.31*rise),halo=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,haloRadius);
 halo.addColorStop(0,'rgba(255,255,246,'+(.29*hot)+')');halo.addColorStop(.22,'rgba(255,222,155,'+(.28*fade)+')');halo.addColorStop(.54,'rgba(217,241,236,'+(.22*fade)+')');halo.addColorStop(1,'rgba(255,235,206,0)');
 ctx.fillStyle=halo;ctx.beginPath();ctx.arc(p.x,p.y,haloRadius,0,Math.PI*2);ctx.fill();
 // A brief expanding optical ring, not a flash over the entire screen.
 if(age<.56){let q=1-Math.exp(-age*9),rr=span*(.045+.39*q),opacity=Math.pow(1-age/.56,2)*.27;ctx.strokeStyle='rgba(249,211,140,'+opacity+')';ctx.lineWidth=2.5+5*(1-q);ctx.beginPath();ctx.arc(p.x,p.y,rr,Math.PI*1.01,Math.PI*1.99);ctx.stroke()}
 ctx.globalCompositeOperation='screen';
 const radius=span*(.043+.235*rise),core=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
 core.addColorStop(0,'rgba(255,255,250,'+Math.min(.97,.69*hot+.17*fade)+')');core.addColorStop(.18,'rgba(255,249,222,'+.74*hot+')');core.addColorStop(.56,'rgba(255,224,184,'+.32*fade+')');core.addColorStop(1,'rgba(255,224,184,0)');
 ctx.fillStyle=core;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill();
 // Tinted diffraction remains visible on the ivory backdrop; the core stays luminous.
 ctx.globalCompositeOperation='source-over';
 const angles=[-2.90,-2.57,-2.27,-1.94,-1.54,-1.24,-.94,-.65,-.32],weights=[.31,.57,.43,.74,1,.56,.78,.48,.40];
 for(let i=0;i<angles.length;i++){
  const a=angles[i]+Math.sin(i*2.9)*.038,u=Math.cos(a),v=Math.sin(a),L=span*(.105+rise*(.32+weights[i]*.24)),width=(2.2+weights[i]*8)*fade,ex=p.x+u*L,ey=p.y+v*L;
  const gradient=ctx.createLinearGradient(p.x,p.y,ex,ey);gradient.addColorStop(0,'rgba(255,255,249,'+.70*fade+')');gradient.addColorStop(.16,'rgba(255,250,229,'+.86*fade+')');gradient.addColorStop(.39,i%2?'rgba(245,205,143,'+.58*fade+')':'rgba(174,224,232,'+.50*fade+')');gradient.addColorStop(.72,i%2?'rgba(246,217,167,'+.26*fade+')':'rgba(196,235,239,'+.23*fade+')');gradient.addColorStop(1,'rgba(233,247,255,0)');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(p.x-v*width,p.y+u*width);ctx.lineTo(ex,ey);ctx.lineTo(p.x+v*width,p.y-u*width);ctx.closePath();ctx.fill();
 }
 // Little diffracted diffraction glimmers fly out with the light and fall away.
 for(let i=0;i<18;i++){const a=-Math.PI+(i/17)*Math.PI*1.15+Math.sin(i*6.7)*.13,speed=span*(.25+.58*((i*137)%29)/29),d=speed*(1-Math.exp(-age*3.8))*.70,px=p.x+Math.cos(a)*d,py=p.y+Math.sin(a)*d+age*age*7,alpha=fade*(.24+.60*Math.pow(Math.sin(i*3.3+age*10),2)),sz=(.5+(i%4)*.45)*(1+rise*.5);
  ctx.globalAlpha=alpha;ctx.fillStyle=i%3===0?'#e1f8ff':i%3===1?'#fff9d5':'#ffffff';ctx.beginPath();ctx.arc(px,py,sz,0,Math.PI*2);ctx.fill();if(i%4===0){ctx.fillRect(px-sz*3,py-.38,sz*6,.76);ctx.fillRect(px-.38,py-sz*2.5,.76,sz*5)}
 }// A second, shorter prismatic shock at peak card lift, tapering into the release.
 const shock=actualAge-.29;if(shock>=0&&shock<.58){const q=1-Math.exp(-shock*7),alpha=.42*Math.pow(1-shock/.58,2);ctx.globalAlpha=alpha;const r=span*(.08+.44*q);ctx.lineWidth=1.7+3.0*(1-q);ctx.strokeStyle='#fbf0ba';ctx.beginPath();ctx.ellipse(p.x,p.y-r*.22,r,r*.57,0,Math.PI*1.02,Math.PI*1.98);ctx.stroke();ctx.globalAlpha=alpha*.7;ctx.strokeStyle='#a7d7df';ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(p.x,p.y-r*.22,r*1.035,r*.59,0,Math.PI*1.03,Math.PI*1.97);ctx.stroke()}
 ctx.restore();canvas.dataset.openingLight='active';
}
// Two persistent continuous strips, anchored to the live tear tip. Sparse pointer
// events change their bend/length, not their topology; only release retires them.
let ribbonLength=0,ribbonWidth=0,ribbonClock=0,ribbonBend=0;

const skyLayer=$('#skyLayer');
let cloudStage=null,hazeAt=0,hazeRoot=0,hazeBody=0,hazeFrame=0,screenKick=null;
// A continuous, three-sided piece of iridescent laminate. Material dimensions
// are in millimetre-like design coordinates. The two returns close on the
// same rolled edge, sharing the exact positions, velocity and anchoring seam.
const foilModel=(()=>{
 function makeSheet(){
 const maxY=501,top=-67,height=568,texWidth=556;
 const sat=x=>Math.min(1,Math.max(0,x));
 const ease=t=>(t=sat(t),t*t*(3-2*t));
 // Piecewise Hermite interpolation with sign-preserving tangents at extrema.
 function spline(keys){
  let slope=[];
  for(let i=1;i<keys.length;i++)slope.push((keys[i][1]-keys[i-1][1])/(keys[i][0]-keys[i-1][0]));
  const tan=keys.map((_,i)=>!i?slope[0]:i===slope.length?slope[i-1]:slope[i]*slope[i-1]<=0?0:2*slope[i]*slope[i-1]/(slope[i]+slope[i-1]));
  return x=>{
   let i=0;
   while(i<keys.length-2&&x>keys[i+1][0])i++;
   const a=keys[i],b=keys[i+1],w=b[0]-a[0],t=sat((x-a[0])/w);
   return a[1]+(b[1]-a[1])*t*t*(3-2*t)+w*t*(1-t)*(tan[i]*(1-t)-tan[i+1]*t)
  };
 }
 // Rim, rose return, diagonal rollover and far edge of the cyan return.
 const rim=spline([[200,35],[215,37],[242,47],[266,52],[313,55],[351,59],[376,68],[396,81],[422,107],[445,130],[465,141],[483,145],[501,146]]);
 const rose=spline([[-67,501],[-65,491],[-52,476],[-23,451],[0,423],[14,399],[28,362],[35,332],[39,293],[42,255],[47,217],[56,187],[69,154],[86,124],[104,102],[127,79],[149,59],[172,43],[189,36],[200,35],[215,39],[230,49],[248,68],[271,93],[290,112],[308,126],[331,138],[357,148],[381,153],[400,155],[424,153],[450,150],[471,149],[501,149]]);
 const spine=spline([[-67,501],[-64,514],[-56,526],[-43,532],[85,533],[100,523],[120,497],[140,469],[160,438],[180,408],[200,378],[220,347],[240,318],[260,292],[280,266],[300,242],[320,221],[340,201],[362,182],[380,169],[400,160],[421,154],[442,151],[466,149],[501,149]]);
 const far=spline([[85,533],[121,532],[143,529],[164,517],[181,500],[201,475],[218,455],[238,435],[258,426],[281,421],[309,419],[334,417],[353,413],[369,406],[385,395],[408,371],[432,346],[451,334],[473,326],[501,322]]);
 // Hand-tuned sparse spectral stops. Each curve defines one optical face.
 // Real-time lighting, the glints and cast shadows are added separately.
 const inks=[
 [[200,'c79a94 c69592 cda4a9 e6bfbb deb3b6 b27670'],
 [252,'d8bcbd d7babb c58d8e cd888b c27a80 a86166'],
 [284,'d5adaf ce9394 bf7d81 b6787a cd817e d98777'],
 [322,'ddb2b9 dca2a7 d58e8f d77d7c de8b74 ec9f73'],
 [359,'dbb2b4 dba9ad e5a1a7 f09da4 e99082 f4a47d'],
 [403,'e2bdc2 eab6b6 de9ea1 ee979c f79f9d ec9b7f'],
 [442,'f4bfbd ebafae e49e9e e99c93 f4a6a1 e69c9a'],
 [501,'ffcfce ebc5c6 dda5a6 f2b6b0 ffbebc e9a396']],
 [[85,'b793cb c7a1d0 ecd9ef e6d6e9 e9dbee d5c6df'],
 [141,'ddbae8 e5cef0 e2caed d8bee0 e4d2ea ebddef'],
 [185,'bbb0ea c6a8df c8b0dc dac6e4 e0d0e4 d7c7e1'],
 [220,'837fc7 9b8fce a087cc b198d5 bca4d1 d2bbdc'],
 [249,'586fa9 667bc1 787cbf 937dc2 ac96ce c6b4df e6d5ee'],
 [280,'4187a5 417bb0 527ebb 6874b7 8986c9 a899d6 c7b8e6 c6acd7'],
 [309,'6aac94 4d9fa6 4598b3 4c8fbb 5684c0 7287c9 8e8cd2 b6b2ef bca5dd c8b4df'],
 [333,'b2c57b 7cc29c 58b3af 50a5a8 509bb1 5898bf 5e8eca 8097d7 b1a8ea d3bbf0 d6bcf2'],
 [362,'c9bc71 b7bc6b 9ec284 71b18c 62afa8 6ebacc 77b5de 819fe0 a29de4 b9a8e8 d9bfe8'],
 [392,'cf9559 d1af5e bdb96d 9cbb7b 79ba92 78c7be 7fcfe0 74aedd 739bd9 a5a6e4 d1b9ea'],
 [416,'d6875b d29a59 d0ae65 c3b467 9bc478 7bc799 77c8bd 78c7dd 7cb5dd 839fde b2a6e5'],
 [451,'d18468 e39c6f f8b576 deb76b c6bd73 abc07a 99c792 8eceb0 76cbc7 7bc6e0 8fabe4'],
 [501,'ce8b82 f1a997 f2c39a e8c07e e3ca81 d8d389 d3e39d b7e6c3 9bd9cd 88c5ce 74aacb 7d9bd6']],
 [[-67,'c8d2da d6d2e4 e2dbe9 e8dbe6 ecd8ec'],
 [20,'cbdadf d1dbe8 d1d4e3 d9d0e4 dbd4e6 ded3e6 dacde1'],
 [41,'c3d7bf bdd7cd bcdddb cadce5 ccd9ee c6ccea d5cbeb d0c1dd d6cddd'],
 [55,'c2b485 cec994 bdd5b1 aed1be b3d3d6 b8d7e5 bbd2eb c1cef0 cec8ef d6c6e2 d6cbe0'],
 [86,'c4aa90 c4b27e d1c587 afd1a0 8ec8b8 89c6d6 98c8e2 aac0ee b4afe4 c5b3df d4c2dd'],
 [108,'cca995 c7ac81 d4c383 c9d596 8bc39f 79bfbf 83bcdc 92b5e9 a6a8e4 bfa6d9 d3badc'],
 [133,'cbada3 cba990 dfb685 dcd387 9ac78f 78bda8 78bad1 87b6db 96a8de ae98d9 caa8d9'],
 [157,'ccafad cba092 dca784 eac578 bccc8f 84c392 73c1b7 7dbedb 87b4e4 999edc b2a0e2'],
 [182,'c9aaab d09d98 e39f80 ebbe80 dad28c a5cc8e 87cba9 76c7cf 82c9eb 8cb7eb 989adc'],
 [206,'cda9aa d89da1 dc9789 f0ae7c e8cf81 d0d284 87c195 70bba5 67bacc 7ebef0 98bbf4'],
 [229,'deb7bc db9ea1 e9968e f6ad75 f0cb79 dfda87 a4c87e 6eb798 62b7b1 86c9e6 93d6fa'],
 [255,'db9699 ec958c fdb48e f9bb7b eacd7d d4c979 b4ca80 86c18f 6db898 7dc3ca 99daf0'],
 [278,'e99989 f89d83 ffaa76 fdbb70 efcd77 d4c16a c8c882 b6c885 91bd8b 7abea0 89c7c1'],
 [301,'f6aa8c f7a470 fca76a f5bd71 efc169 d8b85d d8c275 d4cd87 cdd68e afc58a 9dc598'],
 [323,'f6a780 f3a269 f1ae69 f6bd6c f0bf61 e1bc5b e1c36e e7cd7f ecdc83 ded990 d9d18f'],
 [354,'eb9d68 ed9f65 f5b064 f7bf65 f4b259 e7ac5e e4b35a f3ce77 f6d87c'],
 [383,'eaa66f d89052 e29452 eaa264 e7a060 ecb077 f4b885 f3bd93 f8c187'],
 [424,'e0896b efb28b f0aa80 e59374 d18f76'],[501,'eca697 f6c2ab f9b89c ec9980']]];
 const palette=inks.map(K=>K.map(([at,hex])=>[at,hex.split(' ').map(c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)))]));
 function stops(fi,u,y){
  const P=palette[fi];let j=0;while(j<P.length-2&&y>P[j+1][0])j++;
  const pct=sat((y-P[j][0])/(P[j+1][0]-P[j][0]));
  function at(k){
   const row=P[k][1],s=sat(u)*(row.length-1),n=Math.min(row.length-2,s|0),f=s-n;
   return row[n].map((a,d)=>a+(row[n+1][d]-a)*f)
  }
  const lo=at(j),hi=at(j+1);
  return lo.map((c,d)=>c+(hi[d]-c)*pct)
 }
 const panels=[
  {left:rim,right:rose,first:200,last:501,width:36,n:121},
  {left:spine,right:far,first:85,last:501,width:68,n:167},
  {left:rose,right:spine,first:top,last:422,width:82,n:196}];

 function build(){
  const data=[],indices=[],coarse=[];
  panels.forEach(({first,last,width:n,n:m,left,right},fi)=>{
   const head=data.length/13;
   const point=(u,y)=>{
    // When unfolding, the front and back pass each other at grazing angles.
    const l=left(y),r=right(y),w=Math.max(.016,r-l),x=l+w*u;
    const arch=Math.sin(Math.PI*u),f=ease((501-y)/145);
    let z=31*Math.sin(x*.014+y*.008)*f;
    const crest=Math.exp(-Math.pow((x-spine(y))/14,2))*ease((501-y)/88);
    const hem=Math.exp(-Math.pow((x-rose(y))/10,2))*ease((501-y)/90);
    if(fi===2)z+=w*(.162*arch+.041*Math.sin(u*6.28)*arch+.022*Math.sin(u*15.1-y*.007)*arch);
    if(fi===1)z+=w*(-.18+.087*Math.sin(u*9.1+y*.016)+.062*Math.sin(5.44*u))*arch*f;
    if(fi===0)z-=w*(.24+.065*Math.sin(u*8.5))*arch;
    return [x,y,z+crest*11+hem*3]
   };
   const smooth=x=>.5-.5*Math.cos(Math.PI*x);
   for(let j=0;j<=m;j++){
    // Both returns use the exact same row heights as the rolling edge.
    const y=!j?first:j===m?last:fi===2?-65+(j-1)*2.5:first+j*2.5;
    for(let i=0;i<=n;i++){
     const u=.68*i/n+.32*smooth(i/n),xyz=point(u,y),[x,,z]=xyz;
     const s=point(u+.002,y),a=point(u-.002,y),b=point(u,y-.4),c=point(u,y+.4);
     const dzx=(s[2]-a[2])/Math.max(.0001,s[0]-a[0]),dzy=(c[2]-b[2]-(c[0]-b[0])*dzx)/.8;
     const lSlope=(left(y+.6)-left(y-.6))/1.2;
     const rSlope=(right(y+.6)-right(y-.6))/1.2;
     const wall=Math.min((fi===0||fi===2&&y<=200)?(x-left(y))/Math.hypot(1,lSlope):88,
       (fi===1||fi===2&&y<=85)?(right(y)-x)/Math.hypot(1,rSlope):88);
     const d=x-spine(y),e=x-rose(y);
     const ink=stops(fi,u,y);
     data.push(x,y,z, -dzx,dzy,1, ...ink.map(v=>v/255),d,e,wall,u);
     if(i<n&&j<m){
      const index=head+j*(n+1)+i;
      indices.push(index,index+1,index+n+1,index+n+1,index+1,index+n+2);
      if(!(i%2))coarse.push(index,index+2,index+n+1,index+n+1,index+2,index+n+3);
     }
    }
   }
  });
  return {points:new Float32Array(data),triangles:new Uint16Array(indices),sparse:new Uint16Array(coarse)}
 }
 // Model soft light boxes and very narrow strip lights over the three faces.
 // A neutral reflector brightens the surface while a flag blocks incident light.
 function lights(c,live){
  const clr=(dark)=>live?(dark?'#36213f':'#fffffe'):(dark?'#0000ff':'#ff0000');
  c.save();c.lineJoin=c.lineCap='round';c.globalCompositeOperation=live?'source-over':'lighter';
  const trace=(path,w,v,shadow=false)=>{
   c.lineWidth=w;c.strokeStyle=clr(shadow);c.globalAlpha=Math.min(1,v);c.stroke(new Path2D(path))
  };
  function blaze(coords,w,p=1,shade=false){
   const [x0,y0,x1,y1,x2,y2]=coords,P=(t,a,b,d)=>(1-t)*(1-t)*a+2*t*(1-t)*b+t*t*d;
   const len=Math.hypot(x2-x0,y2-y0),nx=(y2-y0)/len,ny=(x0-x2)/len;
   const shape=W=>{
    c.beginPath();
    for(const dir of [1,-1])for(let i=0;i<=29;i++){
     const t=dir>0?i/29:1-i/29,r=dir*Math.pow(Math.sin(t*Math.PI),1.38)*W;
     c.lineTo(P(t,x0,x1,x2)+nx*r,P(t,y0,y1,y2)+ny*r)
    }
    c.closePath();c.fill()
   };
   c.fillStyle=clr(shade);
   for(const [k,o] of [[6.5,.021],[5.2,.025],[4,.039],[3,.054],[2.5,.065],[2,.075],[1.5,.084],[1.22,.112],[1,.17],[.83,.24],[.6,.21],[.34,.074]]){
    c.globalAlpha=Math.min(.99,p*o);shape(w*k*.5)
   }
  }

  // Edge ribbons in the returns meet the main silver spine at the ankle.
  const ridge='M149 504 C149 428 153 390 208 332 C272 264 361 213 427 170 Q503 122 533 96';
  const side='M149 485 C159 411 166 352 112 290 C78 251 41 237 35 200';
  const left='M146 501 C139 428 71 422 59 351 C50 301 63 281 37 214 Q23 174 103 103 C239 -11 318 96 433 -9';
  const right='M321 505 Q333 443 378 400 C439 350 405 333 426 258 C438 213 482 206 519 159 Q536 136 533 80 L532 -40';
  trace(ridge,16,.115,true);trace(ridge,6,.214,true);trace(ridge,1.8,.56,true);
  trace(side,8,.14,true);trace(side,2,.41,true);
  // Tight silver rims and traces of internal reflection.
  for(const [x,y,z,w,v] of [
   ['M151 503 Q152 429 165 399 Q185 346 256 293 Q379 205 532 110',2.3,.48,5,.1],
   ['M148 503 Q147 429 159 394 Q186 341 219 313 Q322 219 422 178 T534 94',2,.88,6,.09],
   ['M148 459 C158 374 140 311 83 264 C53 239 41 224 35 201',1.7,.98,7,.12],
   ['M151 458 C161 360 140 316 97 275 Q37 229 35 206',1,.83,4,.08],
   ['M149 481 Q157 345 184 223',1.25,.48,4,.15],
   ['M171 431 Q206 329 365 220 T532 125',1.35,.47,4,.07],
   ['M388 256 Q458 198 525 146',1.55,.57,5,.12],
   ['M45 228 C68 283 34 355 109 416 Q143 446 145 491',1.7,.78,6,.07]
  ]){trace(x,w,v);trace(x,y,z)}
  if(live)for(const curve of [left,right]){
   trace(curve,5,.26,true);trace(curve,2.8,.77);trace(curve,.95,.33,true)
  }
  // Large strips bend across the centre and split into secondary highlights.
  blaze([167,401,227,294,363,207],8.1,.68);
  blaze([180,372,264,258,412,178],7.7,.97);
  blaze([257,289,397,176,542,88],14,1.015);
  blaze([287,259,420,171,538,83],4.4,.63);
  blaze([156,403,180,343,227,297],9.7,.93);
  blaze([150,378,164,301,168,220],2.6,.625);
  blaze([189,248,202,207,255,185],8.4,1.06);
  blaze([242,216,264,189,326,175],4.65,.98);
  blaze([255,203,310,179,387,149],2.35,.84);
  blaze([301,197,454,134,531,40],1.7,.85);
  blaze([181,159,215,115,271,78],4.4,1.05);
  blaze([139,203,163,137,216,65],2,.58);
  blaze([353,111,420,75,498,2],6.95,1.12);
  blaze([121,196,114,277,141,333],8.7,1.12);
  blaze([90,314,119,367,147,441],3.3,.85);
  blaze([166,514,174,449,237,395],5.85,.99);
  blaze([221,523,240,466,270,444],5,.735);
  blaze([228,376,246,322,280,292],3.4,.395);
  blaze([288,395,319,357,362,341],6.42,1.09);
  blaze([362,330,380,326,379,344],7.55,.796);
  blaze([362,318,374,305,383,300],6.5,.58);
  blaze([345,403,381,391,403,359],5.75,.94);
  blaze([385,356,411,343,417,308],3,.67);
  blaze([390,286,415,268,424,257],4,.284);
  blaze([216,168,262,110,334,48],17,.145,true);
  blaze([145,180,184,91,230,48],11,.118,true);
  blaze([314,358,334,275,401,221],18,.14,true);
  blaze([254,339,297,258,391,220],5,.26,true);
  c.restore();
 }

 function station(q){
  const full=Math.min(innerWidth*.8/498,Math.max(q.y/462,q.w*.83/352),q.w*1.038/352);
  return [q.w*q.p/176,full,q.y/487,q.lift*q.y*1.36]
 }

 function paint(){
  const mask=document.createElement('canvas');mask.width=texWidth*2;mask.height=height*2;
  const c=mask.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,mask.width,mask.height);c.scale(2,2);c.translate(0,-top);
  lights(c,false);return mask
 }
 function backing(){
  const can=document.createElement('canvas');can.width=texWidth*2;can.height=height*2;
  const c=can.getContext('2d');c.scale(2,2);c.translate(0,-top);
  panels.forEach(({first,last,left,right},fi)=>{
   for(let y=first;y<last;y+=.5){
    const a=left(y),b=right(y);
    if(b<=a)continue;
    const g=c.createLinearGradient(a,0,b,0);
    for(let j=0;j<=18;j++){
     const rgb=stops(fi,j/18,y);g.addColorStop(j/18,'rgb('+rgb.map(x=>Math.round(x)).join(',')+')')
    }
    c.fillStyle=g;c.fillRect(a-.71,y,b-a+1.43,.71);
   }
  });
  c.beginPath();for(let i=501;i>=-67;i-=1)c.lineTo(i>=200?rim(i):rose(i),i);
  for(let i=-67;i<=501;i++)c.lineTo(i<85?spine(i):far(i),i);
  c.closePath();c.clip();lights(c,true);return can
 }
 return {build,station,paint,backing}
 }
 // Geometry is pure maths. Transfer only the mesh buffers, with a synchronous
 // path for browsers that disallow local blob workers or for an immediate pull.
 const sheet=makeSheet();
 let worker=null,cache=null,source='';
 function closeWorker(){
  worker?.terminate();worker=null;
  if(source)URL.revokeObjectURL(source);
  source=''
 }
 if(!reduced&&typeof Worker==='function'){
  try{
   const js='const sheet=('+makeSheet.toString()+')();const m=sheet.build();postMessage(m,[m.points.buffer,m.triangles.buffer,m.sparse.buffer]);';
   source=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
   worker=new Worker(source);
   worker.onerror=e=>{e.preventDefault();closeWorker()};
   worker.onmessage=e=>{cache=e.data;closeWorker()}
  }catch{closeWorker()}
 }
 const compute=sheet.build;
 sheet.pending=()=>!!worker;
 sheet.build=()=>{
  closeWorker();
  const model=cache||compute();cache=null;
  return model
 };
 sheet.release=()=>{closeWorker();cache=null};
 return sheet
})();
let softBacking=null;
function fallbackAurora(q){
 skyLayer.hidden=true;
 if(!softBacking)softBacking=foilModel.backing();
 const [root,fan,rise,lift]=foilModel.station(q),T=q.clock,steps=Math.max(156,Math.ceil(568*rise*1.5));
 const widths=[q.p,...q.head,...q.tail],top=q.y-lift;
 ctx.save();
 ctx.globalAlpha=.984*q.fade*S(Math.max(q.p,...widths)/.023);
 ctx.beginPath();ctx.rect(0,0,innerWidth,q.y+q.w*.01);ctx.clip();
 const sine=Math.sin,squash=v=>Math.exp(-v*v);
 function sample(j){
  const y=j*568/steps,r=y/501,f=S(r/.21),g=S(r/.41);
  const paid=Math.min(7.999,6.576*r),i=Math.floor(paid);
  const h=mix(mix(widths[i],widths[i+1],paid-i),q.p,.178+.194*(1.-S((q.front-.64)/.64))+.44*(1.-f));
  const b=((r-.766*T+.091+.512+12*1.024)%1.024-.512)/(.108+.017*sine(3.35*T-4.81*r));
  const arc=squash(b),bow=f*(90*arc-23*squash((b-1.18)*1.27));
  const A=6.54*r-T*4.63+.28*sine(2.37*T-4.01*r),B=r*4.82-2.79*T-.87;
  const turn=f*(.615*sine(A+.18)+.274*sine(B)+.168*q.tension+.217*q.kick+.14*q.heave);
  const scale=mix(root,fan*Math.pow(2*Math.max(.001,h),.79)*(1+.093*S((h-.5)/.5)),S(r/.348));
  const slip=-92*b*arc*f;
  const stretch=scale*(Math.cos(turn)+.00068*bow);
  const x=q.x+scale*(90+g*(48*sine(A+.72)+25*sine(B-1.03)+11*sine(12.15*r-6.51*T)+22*q.heave)+.217*bow-.348*slip)-236*stretch;
  const Y=top-rise*(y+slip+g*(13*sine(A-1.2)+6*sine(12.15*r-6.51*T))+bow*.00068*y)+.123*r*lift;
  return [x,Y,stretch]
 }
 let prev=sample(0);
 for(let j=1;j<=steps;j++){
  if(j*568/steps>501*q.front)break;
  const a=sample(j),lo=Math.min(a[1],prev[1]),height=Math.abs(a[1]-prev[1]);
  if(a[2]>.001&&lo>-10)ctx.drawImage(softBacking,0,1136-j*1136/steps,1112,1136/steps,a[0],lo,556*a[2],height+.65);
  prev=a
 }
 ctx.restore()
}

function makeAurora(layer){
 const gl=layer.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
 if(!gl){foilModel.release();return null}
 const parallel=gl.getExtension('KHR_parallel_shader_compile');
 const program=gl.createProgram();
 let lost=false;
 function shader(type,src){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 shader(gl.VERTEX_SHADER,"precision highp float;\nattribute vec3 position,normal,tint;\nattribute vec4 edge;\nuniform vec2 view,force;\nuniform vec4 seam,motion,scales,historyA,historyB,advance;\nvarying vec3 P,N,ink;\nvarying vec4 edges,track,moving;\nvarying vec2 rest;\nfloat satu(float a){return clamp(a,0.,1.);}\nfloat sq(float a){return a*a;}\nfloat bell(float a){return exp(-a*a);}\nfloat trail(float f){\n float v=clamp(8.*f,0.,8.);\n if(v<1.)return mix(motion.x,historyA.x,v);\n if(v<2.)return mix(historyA.x,historyA.y,v-1.);\n if(v<3.)return mix(historyA.y,historyA.z,v-2.);\n if(v<4.)return mix(historyA.z,historyA.w,v-3.);\n if(v<5.)return mix(historyA.w,historyB.x,v-4.);\n if(v<6.)return mix(historyB.x,historyB.y,v-5.);\n if(v<7.)return mix(historyB.y,historyB.z,v-6.);\n return mix(historyB.z,historyB.w,v-7.);\n}\nvoid main(){\n float time=advance.x,open=motion.x,lift=motion.z,push=advance.z;\n float x=position.x-146.,y=501.-position.y,z=position.z;\n float t=y/501.,u=(x-79.)/497.;\n float tack=smoothstep(0.,.21,t),free=smoothstep(.0,.41,t);\n float emitted=trail(t*.822);\n float start=1.-smoothstep(.64,1.28,advance.y);\n float paid=mix(emitted,open,.178+.194*start+.44*(1.-tack));\n float width=pow(max(.001,2.*paid),.79)*(1.+.093*smoothstep(.5,1.,paid));\n float sx=mix(scales.x,scales.y*width,smoothstep(0.,.348,t));\n float sy=scales.z;\n // The visible front travels on the sheet. New material comes through the\n // seam, leaving the already exposed part at full height.\n float head=advance.y-t+tack*(.086*sin(3.49*u+.47+2.9*time)+.195*u-.52*sq(u-.075));\n float flip=(1.-smoothstep(-.035,.17,head))*tack;\n float k=6.2831853;\n float radius=.117+.013*sin(3.35*time-4.81*t);\n float phase=t-.766*time+.091-.386*u+.187*u*u+.038*sin(3.85*u-2.06*time+3.01*t);\n float wave=(fract(phase/1.024+.5)-.5)*1.024;\n float b=wave/radius;\n float curl=bell(b),under=bell((b-1.18)*1.27);\n float turnDegrees=.97+.18*push+.147*sin(2.13*time+2.77*t);\n float shoulder=tack*turnDegrees*(.52+.48*smoothstep(.01,.29,head));\n float slip=-82.*shoulder*b*curl;\n float bow=shoulder*(86.*curl-21.*under);\n // The surface rotates around an axis that changes along its length.\n // Neighboring rows turn in succession and briefly occlude the return.\n float A=t*6.54-time*4.63+.28*sin(2.37*time-4.01*t);\n float B=4.82*t-2.79*time-.87;\n float axis=90.+25.*smoothstep(.25,1.,t);\n float roll=tack*(.524*sin(A+.18)+.257*sin(B)+.147*force.x+.212*force.y+.14*advance.w);\n float bend=sin(A+.72),swing=sin(B-1.03);\n float wobble=sin(t*12.15-6.51*time+u*.93);\n float cs=cos(roll),sn=sin(roll);\n float X=axis+(x-axis)*cs+z*sn;\n float Z=z*cs-(x-axis)*sn;\n X+=free*(40.*bend+22.*swing+7.*wobble+22.*advance.w);\n X+=tack*(8.*force.x+15.*force.y)+.154*bow-.308*slip;\n Z+=bow+free*(22.*swing+14.*wobble);\n float Y=y+slip+free*(13.*sin(A-1.2)+6.*wobble+u*(23.*swing+38.*bend)+.14*z*swing);\n Y-=flip*(14.+12.*cos(3.13*u-time*1.7));\n Z+=flip*(55.+26.*sin(6.*u+time));\n X+=flip*(14.*sin(time*5.1+3.*u)+16.);\n // The last edge follows the sheet, tilts and peels out of the mouth.\n float trailL=sin(3.14159*lift)*(1.-smoothstep(0.,.51,t));\n X+=lift*(49.*sin(A+.32)+24.*t)+trailL*(21.-55.*u);\n Y+=trailL*(92.*u+50.*sin(8.*u+1.91));\n Z+=trailL*96.*cos(u*7.23+.41);\n float gain=1./(1.-Z*tack*.00068);\n float px=seam.x+sx*(axis+(X-axis)*gain);\n float py=Y*gain*sy+scales.w*(1.-.123*t)-seam.w*open*(x/176.)*(1.-tack);\n P=vec3(px,py,Z);rest=position.xy;\n vec3 n=normalize(normal);\n n=vec3(n.x*cs+n.z*sn,n.y+.085*tack*cos(A),n.z*cs-n.x*sn);\n float dy=1.-82.*shoulder*(1.-2.*b*b)*curl/(501.*radius);\n float dz=shoulder*(-172.*b*curl+68.*(b-1.18)*under)/(501.*radius);\n N=normalize(vec3(n.x+.265*dz,n.y-dz,n.z*dy+.04));\n edges=edge;ink=tint;\n track=vec4(head,roll,paid,shoulder);\n moving=vec4(curl,under,b*curl,wobble);\n gl_Position=vec4(2.*px/view.x-1.,1.-2.*(seam.y-py)/view.y,-Z*.00205,1.);\n}\n");shader(gl.FRAGMENT_SHADER,"precision highp float;\nuniform vec2 view,force;\nuniform vec4 seam,motion,scales,advance;\nuniform sampler2D lamp;\nvarying vec3 P,N,ink;\nvarying vec4 edges,track,moving;\nvarying vec2 rest;\nfloat sq(float x){return x*x;}\nfloat g(float x,float w){return exp(-sq(x/w));}\nfloat rand2(vec2 p){vec3 q=fract(p.xyx*vec3(.113,.1217,.1051));q+=dot(q,q.yzx+29.1);return fract((q.x+q.y)*q.z);}\nvoid main(){\n float head=track.x,spin=track.y,drive=track.w;\n if(head<0.||track.z<.0002)discard;\n vec3 n=normalize(N);\n float C=moving.x,H=moving.y,D=moving.z,wobble=moving.w;\n float clock=advance.x;\n float liftBand=501.-rest.y;\n float reach=smoothstep(0.,67.,liftBand);\n float rollFace=(1.-smoothstep(-.86,.03,n.z));\n if(n.z<0.)n=-n;\n float t=advance.x,f=force.x,h=force.y,d=edges.x,r=edges.y;\n float y=rest.y,x=rest.x;\n if(P.y < -max(1.,seam.w*motion.x+1.))discard;\n float free=smoothstep(.0,.18,(501.-y)/501.);\n float fold=exp(-abs(d)*.048)+exp(-abs(r)*.069);\n float shift=sin(y*.014+t*2.13);\n vec2 offset=free*(1.-min(1.,fold))*vec2(4.2*shift+2.5*f+4.2*h+1.28*n.x,3.7*sin(y*.018+t*2.36)-f*1.7);\n vec2 size=vec2(556.,568.);\n vec2 uv=(rest+vec2(0.,67.))/size;\n float rollWobble=sin(t*1.44+y*.041+x*.017);\n float fine=sin(y*.093+x*.063+t*1.21)+.34*sin(x*.109-y*.054+t*1.1);\n offset+=vec2(1.51*rollWobble+.73*fine,.98*fine+.86*rollWobble)*(1.-min(1.,fold))*(.5+g(y-333.,78.)*g(x-375.,57.)*2.9);\n float opt=smoothstep(.0,1.,1.-min(1.,fold));\n // Reflection at the two interfaces has different travel and parallax.\n offset+=opt*vec2(15.*spin-23.*D+7.6*wobble,18.*D+9.3*spin-4.*wobble)*free;\n vec2 s=uv+offset/size;\n vec2 px=vec2(1.35,0.)/size,py=vec2(0.,1.35)/size;\n vec3 lamp0=texture2D(lamp,s).rgb;\n vec3 small=(texture2D(lamp,s+px).rgb+texture2D(lamp,s-px).rgb+texture2D(lamp,s+py).rgb+texture2D(lamp,s-py).rgb)*.25;\n vec2 dx=(px+py)*2.1,dy=(px-py)*2.1;\n vec3 wide=(texture2D(lamp,s+dx).rgb+texture2D(lamp,s-dx).rgb+texture2D(lamp,s+dy).rgb+texture2D(lamp,s-dy).rgb)*.25;\n vec3 mirror=mix(mix(lamp0,small,.56),wide,.206+.23*g(x-369.,41.)*g(y-320.,60.));\n vec3 base=ink;\n base+=free*vec3(.046*sin(spin*2.4+1.5*D),.027*spin,.037*wobble);\n vec3 cool=base.bgr*vec3(.89,.96,1.);\n base=mix(base,cool,.09*H*reach);\n vec3 eye=normalize(vec3((view.x*.52-P.x)/view.x,-.115*P.y/view.y,1.97));\n vec3 R=reflect(-eye,n);\n float fres=pow(1.-max(.0,dot(n,eye)),3.);\n float u=edges.w;\n float gloss=.56+.44*sin(t*1.3+.005*y);\n float angle=R.x-.22*R.y+.131*shift+.06*f;\n float strip=g(angle-.382,.049)*g(R.y+.175,.6);\n float sweep=g(angle+.42,.25)*g(R.y-.32,.75);\n float flag=g(angle-.86,.25)*g(R.y-.04,.79);\n float roll=clamp(.17+.73*C+.15*wobble,0.,1.);\n float hot=g(d+5.,5.6)*(1.-smoothstep(368.,427.,y));\n float pearly=g(angle+.494,.025)*g(R.y+.2,.72);\n vec3 transmission=vec3(.036*cos(u*6.16+.34*shift),.022*sin(u*5.7+1.2),.032*cos(u*6.47+2.5-.3*shift));\n vec3 col=base+transmission*free;\n col*=.956+.052*n.z-.055*flag+.015*gloss;\n col+=vec3(.035,.031,.023)*sweep;\n col+=.035*max(.0,n.y)+.107*fres+.055*strip+.069*pearly;\n float a=sin(x*.042+y*.019+.52*shift)+.56*sin(x*.083+y*.038-.37*shift)+.34*sin(x*.163+y*.067);\n col+=(a*.0155+fine*.005)*free;\n col*=1.-.48*mirror.b;\n float intensity=clamp((.56+.18*roll+.089*gloss+.065*f+.101*rollWobble+.092*sin(.036*x-.036*y-t*1.88))*mirror.r+.047*lamp0.r+.043*wide.r,0.,1.);\n col=mix(col,vec3(1.,.999,.986),intensity);\n col+=vec3(.145,.154,.156)*mirror.r+.105*hot*(.21+roll);\n // New highlights are driven by the turning underside of the fold.\n float rippleLight=pow(max(.0,dot(n,normalize(vec3(-.23,.64,.79)))),19.);\n float lineSpec=g(R.y-.32*R.x-.57,.096);\n float grazing=g(n.z,.27)*C;\n float shadow=reach*clamp(.228*H+.158*C+.14*rollFace+.28*abs(min(0.,D)),0.,.54);\n col*=vec3(1.)-shadow*vec3(.986,.81,.68);\n col+=reach*(vec3(.135,.129,.119)*C+vec3(.167,.178,.195)*rippleLight);\n col+=reach*vec3(.15,.145,.151)*lineSpec*(.24+.84*C);\n float sharp=C*(1.-smoothstep(.102,.32,abs(D-.23)));\n col=mix(col,vec3(1.,.995,.979),min(.97,(.31*sharp+.64*grazing)*reach));\n float flight=fract(clock*.786+.063);\n float comet=g(liftBand/501.-flight*1.48+.18,.124);\n col+=vec3(.64,.67,.73)*g(d+6.,10.)*comet*free;\n col+=vec3(.16,.19,.22)*g(d+16.,34.)*comet*free;\n float seam1=1.-smoothstep(.32,1.46,abs(d-2.1));\n float seam2=1.-smoothstep(.33,1.42,abs(d+.87));\n if(y>88.){col*=1.-.29*seam1;col=mix(col,vec3(1.),seam2*.63);}\n float rim=1.-smoothstep(.11,1.18,abs(r));\n col=mix(col,vec3(.998,.99,.967),rim*.62);\n float border=max(edges.z,0.);\n col*=1.-.218*g(border-2.88,1.44);\n col+=g(border-5.5,1.16)*vec3(.088,.096,.099);\n col=mix(col,vec3(.999,.995,.973),(1.-smoothstep(.32,1.86,border))*(.89+.11*sin(.062*y+t*2.13)));\n col*=1.-.174*g(border,.41);\n col+=(rand2(floor(rest*1.91))-.5)*.012;\n float thin=1.-smoothstep(.001,.008,head);\n float rimLast=(1.-smoothstep(0.,.095,wobble*2.+liftBand*.022))*sin(3.14159*motion.z)*(1.-smoothstep(0.,17.,liftBand));\n col+=.43*rimLast*vec3(.91,.994,1.);\n col*=1.-.28*g(head-.013,.007);\n col+=g(head-.024,.006)*vec3(.15,.147,.144);\n col=mix(col,vec3(1.,.994,.965),.86*thin);\n float al=(.979-.121*(1.-smoothstep(12.,274.,y))+.056*mirror.r+.043*rim)*motion.w*smoothstep(.001,.024,max(motion.x,track.z))*smoothstep(.0,.002,head);\n gl_FragColor=vec4(clamp(col,0.,1.),clamp(al,0.,1.));\n}\n");
 gl.linkProgram(program);
 let paint=null,waitStart=performance.now();
 const submit=q=>{
  if(lost||gl.isContextLost())return false;
  if(!paint){
   try{paint=assemble()}catch(error){
    console.warn('Foil surface',error.message);foilModel.release();paint=()=>false
   }
  }
  return paint(q)
 };
 function warm(){
  if(paint||lost||gl.isContextLost()||opened||tearState)return;
  if(performance.now()-waitStart<1200&&(foilModel.pending()||
    parallel&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR))){
   requestAnimationFrame(warm);return
  }
  const r=pack.getBoundingClientRect(),half=new Float32Array(4).fill(.5);
  submit({warm:true,x:r.left,y:r.top+r.height*.07+r.width*.016,w:r.width*.982,
   tilt:0,p:.5,age:1,fade:0,lift:0,tension:0,kick:0,head:half,tail:half,
   clock:.25,front:1.76,swipe:0,heave:0})
 }
 requestAnimationFrame(warm);
 return submit;
 function assemble(){
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const {points,triangles,sparse}=foilModel.build(),buf=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
 for(const [key,size,offset] of [['position',3,0],['normal',3,3],['tint',3,6],['edge',4,9]]){
  const a=gl.getAttribLocation(program,key);if(a<0)continue;
  gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,52,offset*4);
 }
 const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
 const loc={};for(const name of ['lamp','view','seam','motion','scales','force','historyA','historyB','advance'])loc[name]=gl.getUniformLocation(program,name);
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,foilModel.paint());gl.uniform1i(loc.lamp,0);
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);
 layer.dataset.triangles=String(triangles.length/3);
 layer.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;layer.hidden=true
 },{once:true});
 layer.addEventListener('webglcontextrestored',()=>{
  cloudStage=makeAurora(layer)||(()=>false)
 },{once:true});
 // Keep the vertical samples shared by both returns. A lower tier only
 // skips interior columns, so the folded edges remain watertight.
 const coarse=gl.createBuffer();
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,coarse);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,sparse,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
 let tier=0,pressure=0,healthy=0,cooldown=0;
 let viewWidth=0,viewHeight=0,bufferHeight=0;
 function adapt(q){
  const ms=q.frameMs;
  if(!q.active||!Number.isFinite(ms)||ms<=0||document.hidden)return;
  if(ms>780){pressure=healthy=0;return}
  if(cooldown>0){cooldown-=ms;return}
  // Use elapsed time, not the number of frames. Several long stalls
  // interleaved with short high-refresh runs still need a lighter tier.
  pressure=ms>24?pressure+Math.min(92,ms):Math.max(0,pressure-ms*.29);
  healthy=ms<19.5?healthy+ms:ms>35?0:Math.max(0,healthy-3*ms);
  const next=pressure>193?Math.min(2,tier+1):healthy>1780?Math.max(0,tier-1):tier;
  if(tier!==next){tier=next;pressure=healthy=0;cooldown=620}
  pressure=Math.min(pressure,210);healthy=Math.min(healthy,1800)
 }
 return function(q){
  if(lost||gl.isContextLost())return false;
  adapt(q);
  const X=innerWidth,maxH=innerHeight;
  if(viewWidth!==X||viewHeight!==maxH||q.y+Math.abs(q.tilt)+4>bufferHeight){
   viewWidth=X;viewHeight=maxH;
   bufferHeight=Math.min(maxH,Math.ceil((q.y+q.w*.075+12)/32)*32)
  }
  const Y=bufferHeight;
  const base=Math.min(2.5,Math.max(1.68,devicePixelRatio||1),Math.sqrt(1325000/Math.max(X*Y,1)));
  const ratio=base*(tier===0?1:tier===1?.84:.665);
  const w=Math.max(1,Math.round(X*ratio)),h=Math.max(1,Math.round(Y*ratio));
  if(layer.width!==w||layer.height!==h){
   if(layer.width!==w)layer.width=w;
   if(layer.height!==h)layer.height=h;
   gl.viewport(0,0,w,h)
  }
  if(layer.style.height!==Y+'px')layer.style.height=Y+'px';
  const name=tier===0?'full':tier===1?'balanced':'light';
  if(layer.dataset.quality!==name||q.warm){
   layer.dataset.quality=name;
   layer.dataset.activeTriangles=String((tier?sparse:triangles).length/3);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,tier?coarse:index)
  }
  gl.uniform2f(loc.view,X,Y);gl.uniform4f(loc.seam,q.x,q.y,q.w,q.tilt);
  gl.uniform4f(loc.motion,q.p,q.age,q.lift,q.fade);gl.uniform4fv(loc.scales,foilModel.station(q));
  gl.uniform2f(loc.force,q.tension,q.kick);
  gl.uniform4fv(loc.historyA,q.head);gl.uniform4fv(loc.historyB,q.tail);gl.uniform4f(loc.advance,q.clock,q.front,q.swipe,q.heave);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,tier?sparse.length:triangles.length,gl.UNSIGNED_SHORT,0);
  if(!q.warm&&layer.hidden)layer.hidden=false;
  return true
 }
}
}

function clearRibbon(){
 if(!glint.hidden)glint.hidden=true;
 hazeAt=hazeRoot=hazeBody=hazeFrame=0;
 skyLayer.hidden=true;canvas.dataset.rainbowArms='0';canvas.dataset.mist='idle';canvas.dataset.coverage='0';
}
let lastPeel=0,peelSpeed=0,foilVelocity=0,foilBounce=0;
let endSocket=null;
let foilClock=0,foilPush=0,foilEnergy=0,foilSwirl=0,foilRelease=0;
const pastWidth=[],distA=new Float32Array(4),distB=new Float32Array(4);
function rememberTear(t,p){
 const last=pastWidth.at(-1);
 if(!last||last[1]!==p||t-last[0]>31)pastWidth.push([t,p]);
 while(pastWidth.length>2&&pastWidth[1][0]<t-920)pastWidth.shift()
}
function areaAt(t){
 let i=pastWidth.length-1;
 while(i>=0&&pastWidth[i][0]>t)i--;
 if(i<0)return 0;
 const a=pastWidth[i],b=pastWidth[i+1];
 return !b?a[1]:mix(a[1],b[1],clamp((t-a[0])/Math.max(1,b[0]-a[0]),0,1))
}
function newTear(now,p){
 hazeAt=now;hazeBody=p;lastPeel=now;peelSpeed=foilBounce=foilVelocity=0;
 foilClock=foilPush=foilEnergy=foilSwirl=foilRelease=0;
 pastWidth.length=0;rememberTear(now-42,0);rememberTear(now,p)
}
function sprout(x,y,p,now,d){
 if(reduced)return;
 if(!hazeAt&&p>.001)newTear(now-19,p*.44);
 const delta=p-hazeRoot;
 const speed=clamp(delta*1000/Math.max(8,now-lastPeel),-3.3,3.3);
 foilVelocity+=clamp((speed-peelSpeed)*1.14,-3.,3.);
 foilPush=clamp(foilPush+Math.max(0,delta)*.395,0,.78);
 foilEnergy=clamp(foilEnergy+Math.abs(delta)*1.77,0,1);
 const vert=clamp((d.y-y)/Math.max(1,d.width*.26),-.9,1);
 foilSwirl=mix(foilSwirl,vert,.47);
 lastPeel=now;peelSpeed=.38*peelSpeed+.62*speed;hazeRoot=p;rememberTear(now,p)
}
function drawTearRibbons(now,w,h){
 if(reduced||(!hazeAt&&!burstAt))return;
 if(!hazeAt){newTear(now-250,.3);hazeRoot=1;foilClock=.41;foilPush=.31;foilEnergy=1}
 const active=Boolean(tearState&&!opened),age=Math.max(0,(now-hazeAt)*.001);
 const elapsed=Math.max(0,(now-(hazeFrame||now-16.67))*.001),dt=clamp(elapsed,0,.160);hazeFrame=now;
 const wall=active?0:Math.max(0,(now-(burstAt||traceEnd||now))*.001);
 // A cold GPU can miss the middle of the release. Ease back into the
 // existing timeline instead of cutting from a half-lifted edge to empty.
 const free=foilRelease=active?0:Math.min(wall,foilRelease+Math.min(.067,elapsed*1.38));
 const takeoff=opened?.134:.028,fade=1-S((free-takeoff)/(opened?.694:.569));
 if(fade<.002||wall>(opened?2.23:1.53)){
  skyLayer.hidden=true;canvas.dataset.mist='clear';return
 }
 if(!cloudStage)cloudStage=makeAurora(skyLayer)||(()=>false);
 const r=(opened&&endSocket)||pack.getBoundingClientRect(),width=r.width*.982;
 // Follow the last few millimetres on release, including a partial tear
 // that springs back. Let the part already airborne run out independently.
 const openMix=opened?S(free/.104):0;
 const p=opened?mix(hazeRoot,1,openMix):active?hazeRoot:clamp(tearT,0,hazeRoot);
 rememberTear(now,p);
 const follow=1-Math.exp(-dt*10.1);
 hazeBody=mix(hazeBody,p,follow);
 const ticks=Math.max(1,Math.ceil(dt/.009));
 for(let j=0;j<ticks;j++){
  const d=dt/ticks;
  foilVelocity+=(-foilBounce*289-foilVelocity*13)*d;
  foilBounce+=foilVelocity*d;
 }
 if(now-lastPeel>45){peelSpeed*=Math.exp(-dt*14);foilSwirl*=Math.exp(-dt*3)}
 const drive=foilPush*(1-Math.exp(-dt*8.45));foilPush-=drive;
 // Feed direction is always upward. The hand supplies impulses but never
 // scrubs or pauses material already travelling above the opening.
 foilClock+=Math.min(active?.115:.067,elapsed)*(1+.086*Math.sin(age*1.74)+(opened?.34:0))+drive;
 foilEnergy*=Math.exp(-dt*3.73);
 for(let j=0;j<8;j++){
  const delay=(j+1)*76;
  const prev=(areaAt(now-delay-27)+areaAt(now-delay)*2+areaAt(now-delay+27))*.25;
  if(j<4)distA[j]=prev;else distB[j-4]=prev;
 }
 const rootX=r.left+width*mix(.033-.047*p,.012,openMix),rootY=r.top+r.height*.070+width*mix(.011+.009*p,.014,openMix);
 const options={
  x:rootX,y:rootY,w:width,tilt:width*(.028-p*.047),p,body:hazeBody,
  age,growth:age,lift:S((free-takeoff)/(opened?.568:.47)),fade,
  tension:clamp(peelSpeed,-1.32,1.32),kick:clamp(foilBounce*3.45,-1,1),
  clock:foilClock,front:Math.min(1.76,.019+foilClock*(.69+.61*Math.min(1,foilClock))),swipe:foilEnergy,heave:foilSwirl,
  head:distA,tail:distB,frameMs:elapsed*1000,active
 };
 if(!cloudStage(options))fallbackAurora(options);
 canvas.dataset.mist=active?'film':'release';canvas.dataset.coverage=p.toFixed(3);
 canvas.dataset.mistWidth=(width*p).toFixed(1);canvas.dataset.mistTop=rootY.toFixed(1);
}

// The pressure builds throughout the pull. One strong recoil, followed by
// two short changes of direction. The scale covers the frame while it moves.
function impactCut(){
 if(reduced)return;
 screenKick?.cancel();
 const screen=$('#experience'),k=clamp(Math.min(innerWidth,innerHeight)/515,.77,1.20);
 screen.style.transformOrigin='50% 42%';
 const step=(offset,scale,x,y,tilt)=>({offset,transform:'translate3d('+(x*k)+'px,'+(y*k)+'px,0) rotate('+tilt+'deg) scale('+scale+')',easing:'cubic-bezier(.22,.72,.3,1)'});
 screenKick=screen.animate([
  step(0,1,0,0,0),step(.075,1.017,-1.5,3,.1),step(.145,1.066,4,-10,-.36),
  step(.222,1.037,-5,6,.23),step(.302,1.045,3,-3.6,-.14),
  step(.395,1.022,-1.6,2.1,.091),step(.53,1.012,.65,-1.3,-.045),
  step(.69,1.006,-.3,.67,.023),step(1,1,0,0,0)
 ],{duration:623,fill:'none'});
 screen.dataset.shock='active';screenKick.onfinish=()=>{screen.dataset.shock='rest'};
}
const glint=document.createElement('i');
glint.setAttribute('aria-hidden','true');glint.hidden=true;
glint.style.cssText='position:absolute;left:0;top:0;width:84px;height:84px;z-index:4;pointer-events:none;background:radial-gradient(circle closest-side,rgba(227,255,245,.48) 2%,rgba(185,245,214,.15) 36%,rgba(185,245,214,0));will-change:transform';
canvas.after(glint);
let lastGleam=null,gleamBox='';
function drawEffects(now){effectsFrame=0;const w=innerWidth,h=innerHeight;
 const tip=tearTrace.at(-1),age=burstAt?(now-burstAt)/1000:0;
 // Cache the glint only. The 3D surface always advances on the animation clock.
 const key=[w,h,canvas.width,canvas.height,tearT].join('/');
 const same=tearState&&!burstAt&&tip&&tip===lastGleam&&key===gleamBox&&!skyLayer.hidden;
 lastGleam=tip;gleamBox=key;
 if(burstAt||skyLayer.hidden)ctx.clearRect(0,0,w,h);
 const mouth=burstAt||!tip?origin():tip;
 const blend=burstAt?ease(age/.24):0,p=tip?{x:tip.x+(mouth.x-tip.x)*blend,y:tip.y+(mouth.y-tip.y)*blend}:mouth;
 const phase=burstAt?openingPhase(age):tearT>.02?'pulling':'idle';
 if(canvas.dataset.openingPhase!==phase)canvas.dataset.openingPhase=phase;
 if(!same){
  const show=!burstAt&&tip&&tearT>.02;
  if(show){
   glint.style.transform='translate3d('+(tip.x-42)+'px,'+(tip.y-42)+'px,0) scale('+((18+tearT*24)/42)+')';
   if(glint.hidden)glint.hidden=false
  }else if(!glint.hidden)glint.hidden=true
 }
 drawTearRibbons(now,w,h);
 if(!opened){if(tearT>.005)drawHandSeal(pullTip);else clearReel()}
 if(burstAt&&age>=.28&&age<2.30)drawOpeningLight(p,age-.28,w,h);else canvas.dataset.openingLight='off';
 if(burstAt&&age<3){ctx.save();for(let s of particles){const t=age-s.delay;if(t<0||t>s.life)continue;let f=1-Math.exp(-t*2.9),x=s.x+s.vx*f/2.9,y=s.y+s.vy*f/2.9+92*t*t;ctx.globalAlpha=Math.min(1,Math.min(1,(s.life-t)/.35)*1.17);ctx.translate(x,y);ctx.rotate(s.rot+t*s.spin);ctx.scale(.45+Math.abs(Math.cos(t*5+s.rot))*.55,1);ctx.fillStyle=s.color;if(s.star){ctx.beginPath();ctx.arc(0,0,s.size*.4,0,Math.PI*2);ctx.fill()}else ctx.fillRect(-s.size/2,-s.size/3,s.size,s.size*.66);ctx.setTransform(Math.min(devicePixelRatio||1,2),0,0,Math.min(devicePixelRatio||1,2),0,0)}ctx.restore()}
 if(running||(!opened&&tearT>.006)||(burstAt&&age<3)||(traceEnd&&now-traceEnd<1650))effectsFrame=requestAnimationFrame(drawEffects);else ctx.clearRect(0,0,w,h)}
function applyRip(){let p=pack.style,force=Math.pow(tearT,1.72);p.setProperty('--rip',tearT.toFixed(4));p.setProperty('--pull',tearT.toFixed(4));p.setProperty('--tilt',(-force*6+Math.sin(tearT*14)*1.25).toFixed(3));p.setProperty('--stretch',force.toFixed(4));p.setProperty('--seam',tearT.toFixed(4));p.setProperty('--peel-x',px(tearT*36));p.setProperty('--peel-y',px(-tearT*17));}
function animateRip(){let target=targetT;tearV+=(target-tearT)*.24;tearV*=.66;tearT=clamp(tearT+tearV,0,1);applyRip();if(Math.abs(target-tearT)+Math.abs(tearV)>.001)ripFrame=requestAnimationFrame(animateRip);else ripFrame=0}
function setRip(t,direct=false){targetT=clamp(t,0,1);if(direct){if(ripFrame)cancelAnimationFrame(ripFrame);ripFrame=0;tearV=0;tearT=targetT;applyRip();return}if(!ripFrame)ripFrame=requestAnimationFrame(animateRip)}
function addTrace(x,y,now=performance.now()){
 const last=tearTrace.at(-1);if(!last){tearTrace=[{x,y,t:now,d:0,v:0}];return}
 const distance=Math.hypot(x-last.x,y-last.y);if(distance<1.4)return;
 const dt=clamp(now-last.t,7,180),v=Math.min(2.4,distance/dt),n=Math.min(24,Math.max(1,Math.ceil(distance/8)));
 // Interpolate sparse/coalesced events to preserve a solid ribbon even during fast input.
 for(let i=1;i<=n;i++){const f=i/n;tearTrace.push({x:last.x+(x-last.x)*f,y:last.y+(y-last.y)*f,t:now-dt*(1-f),d:traceDistance+distance*f,v})}
 traceDistance+=distance;while(tearTrace.length>240||tearTrace.length>2&&now-tearTrace[0].t>1320)tearTrace.shift();
}


// From the top seal to the five fingertip-sized film perforations.
const filmCanvas=$('#filmMotion'),reel=filmCanvas.getContext('2d'),beads=$('#beads'),marks=[...beads.querySelectorAll('i')];
const S=v=>{v=clamp(v,0,1);return v*v*(3-2*v)},mix=(a,b,t)=>a+(b-a)*t;
let reelFrame=0,pullTip=null,startStrip=null,filmClock=0,dragDots=null,rewind=0,rewindFrame=0;
function setFilmSize(){
 const scale=Math.min(2,window.devicePixelRatio||1);
 filmCanvas.width=Math.round(innerWidth*scale);filmCanvas.height=Math.round(innerHeight*scale);reel.setTransform(scale,0,0,scale,0,0);
 const w=clamp(innerWidth*.765,205,346);
 beads.style.setProperty('--long',w+'px');beads.style.setProperty('--fifth',(w*.2)+'px');
}
setFilmSize();window.addEventListener('resize',setFilmSize);
function filmTexture(dark){
 const c=document.createElement('canvas');c.width=1200;c.height=148;const x=c.getContext('2d');
 const tint=(a,b,c)=>{const g=x.createLinearGradient(0,0,0,148);g.addColorStop(0,a);g.addColorStop(.39,b);g.addColorStop(1,c);return g};
 x.fillStyle=dark?tint('#656981','#333441','#1d202b'):tint('#f1f2fc','#b9caed','#95aed7');
 x.fillRect(132,0,1068,148);
 if(dark){
  for(let i=0;i<5;i++){
   x.fillStyle=tint('#8d9bb6','#566683','#424d65');
   x.fillRect(142+i*211,25,202,98);
  }
  for(let i=0;i<31;i++)for(const y of [5,129]){
    x.beginPath();x.roundRect(143+i*34,y,18,14,3);x.fillStyle='#f7f4ec';x.fill()
  }
 }else{
  for(let i=0;i<52;i++){
   const u=132+i*20.6;
   x.fillStyle='#516caf3b';x.fillRect(u+5,0,5,148);
   x.fillStyle='#ffffff69';x.fillRect(u+1,0,3,148);
  }
 }
 x.fillStyle=tint('#ffc5af','#fe9d8b','#dd7668');x.beginPath();x.roundRect(0,3,146,142,[21,3,3,21]);x.fill();
 x.strokeStyle='#fff8ea';x.lineWidth=7;x.lineCap='round';
 x.beginPath();x.moveTo(30,74);x.lineTo(109,74);x.moveTo(88,51);x.lineTo(111,74);x.lineTo(88,97);x.stroke();
 x.fillStyle='#fffcef99';x.fillRect(18,6,1182,3);x.fillStyle='#2a30583b';x.fillRect(13,143,1187,3);
 return c;
}
const paleSeal=filmTexture(false),filmStock=filmTexture(true);
function pulled(s,p,tip,box){
 const w=box.width,h=box.height,top=box.top+.039*h+box.width*.024*(p-.5);
 const x1=box.left+w*(.002+.998*p)+w*.014*p,y1=top-h*.028*p;
 const x0=tip.x,y0=Math.min(tip.y-w*.017,top-w*(.032+.11*S(p*3.9)));
 const tongue=.121;
 if(s<tongue){
  const v=s/tongue-.5;
  return {x:x0+w*.217*v,y:y0+w*.046*v,tilt:.015,wide:w*.084}
 }
 const u=(s-tongue)/(1-tongue),a=1-u,k=3*a*a*u,l=3*a*u*u;
 const startX=x0+.108*w,startY=y0+.023*w;
 const cx=startX+w*(.059+.085*p),cy=startY+w*.115;
 const dx=x1-w*(.217+.271*p),dy=y1+w*.014;
 const x=a*a*a*startX+k*cx+l*dx+u*u*u*x1;
 const y=a*a*a*startY+k*cy+l*dy+u*u*u*y1;
 return {x,y,tilt:3.15*Math.sin(Math.PI*u),wide:Math.max(10,w*(.056+.029*p))};
}
function reelGeometry(t,anchor){
 const w=innerWidth,h=innerHeight,box=anchor.box,tip=anchor.tip,landing=beads.getBoundingClientRect();
 const span=clamp(innerWidth*.765,205,346),goal=landing.y+landing.height/2,middle=w*.5;
 const fly=S(t/.49),fall=S((t-.23)/1.34),fold=S((t-1.60)/.52),morph=S((t-1.78)/.38);
 const curve=Math.sin(Math.PI*fall),x0=mix(box.right-w*.18,middle,fall)+Math.sin(fall*Math.PI*2.25)*Math.min(w*.255,245)*curve;
 const baseY=mix(Math.max(61,box.top-.14*h),goal,fall);
 const bounce=t<1.49?0:Math.sin(Math.min(Math.PI*2.5,(t-1.49)*16))*Math.exp(-Math.max(0,t-1.49)*8)*16;
 const roll=(1-fall)*-.40+Math.sin(3.42*Math.PI*fall)*.89*curve;
 const length=span*(1-.8*fold+.056*Math.sin(Math.PI*fold));
 function at(s){
  const p=pulled(s,1,tip,box);
  const q=s-.5,u=q*length;
  const f=Math.sin(q*5.73-t*7.1),g=Math.sin(s*7.1+t*6.3);
  const z=1+.27*(1-fall)*f;
  const bend=length*(.17*f+.038*g)*(1-fall);
  const X=x0+u*Math.cos(roll)*z-bend*Math.sin(roll);
  const Y=baseY+u*Math.sin(roll)*z+bend*Math.cos(roll)-bounce;
  return {x:mix(p.x,X,fly),y:mix(p.y,Y,fly),tilt:mix(p.tilt,(1-fall)*(t*8.8+q*4.25)+.065,fly),
    wide:mix(p.wide,span*(.126+.047*curve)*z*(1-.93*fold),fly)};
 }
 return {at,progress:S((t-.14)/.46),opacity:1-morph,morph};
}
function cloth(at,progress,alpha){
 if(alpha<=.005)return;
 const n=86,samples=Array.from({length:n+1},(_,i)=>at(i/n));
 const angles=samples.map((q,i)=>{
  const a=samples[Math.max(0,i-1)],b=samples[Math.min(n,i+1)];
  return Math.atan2(b.y-a.y,b.x-a.x)
 });
 reel.save();
 // A soft cast beneath each fold. Trace a single patch to avoid per-slice shadow seams.
 const outline=(q,i,dir)=>{
  const width=(.072+.928*Math.abs(Math.cos(q.tilt)))*q.wide*.49*dir;
  reel.lineTo(q.x-Math.sin(angles[i])*width,q.y+Math.cos(angles[i])*width)
 };
 reel.beginPath();samples.forEach((q,i)=>outline(q,i,1));
 for(let i=n;i>=0;i--)outline(samples[i],i,-1);
 reel.closePath();reel.shadowOffsetY=7;reel.shadowBlur=13;reel.shadowColor='#3430477d';reel.fillStyle='#56627f5a';reel.globalAlpha=alpha;reel.fill();reel.restore();
 for(let i=0;i<n;i++){
  const a=samples[i],b=samples[i+1],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy);
  if(l<.006)continue;
  const f=Math.cos(a.tilt),h=(.032+.968*Math.abs(f))*a.wide;
  const width=l+Math.min(1.09,.42+Math.abs(angles[i+1]-angles[i])*h*.56);
  const sx=i/n*1200;
  reel.save();reel.translate(a.x,a.y);reel.rotate(Math.atan2(dy,dx));reel.globalAlpha=alpha;
  if(progress<1||f<0)reel.drawImage(paleSeal,sx,0,1200/n,148,-.16,-h*.5,width,h);
  if(progress>0&&f>=0){reel.globalAlpha=alpha*progress;reel.drawImage(filmStock,sx,0,1200/n,148,-.16,-h*.5,width,h)}
  const shine=.22*Math.cos(a.tilt*2.8+.66+angles[i]*1.4)+.042;
  reel.globalAlpha=alpha*Math.abs(shine);reel.fillStyle=shine>0?'#fffefb':'#23283f';reel.fillRect(-.08,-h*.5,l+.12,h);
  reel.restore();
 }
}
let sealTip=null,sealBox='';
function clearReel(){sealTip=null;reel.clearRect(0,0,innerWidth,innerHeight)}
function drawHandSeal(tip){
 if(!tip||tearT<.005||opened)return;
 pullTip=tip;const r=pack.getBoundingClientRect();
 const key=[tearT,r.left,r.top,r.width,r.height,filmCanvas.width,filmCanvas.height].join('/');
 if(sealTip===tip&&key===sealBox)return;
 clearReel();sealTip=tip;sealBox=key;
 cloth(s=>pulled(s,tearT,tip,r),0,1);
}
function flyFilm(t){
 reelFrame=0;clearReel();if(!opened||!startStrip)return;
 const u=(t-filmClock)*.001;
 if(u>=2.24||reduced){
  startStrip=null;beads.classList.add('landed');filmCanvas.dataset.stage='dots';return;
 }
 const g=reelGeometry(u,startStrip);
 filmCanvas.dataset.stage=u<.47?'unfurl':u<1.56?'drift':'fold';
 cloth(g.at,g.progress,g.opacity);
 if(g.morph>0)for(let i=0;i<5;i++){
  const s=i/4,p=g.at(s);reel.fillStyle='rgba(30,31,36,'+g.morph+')';
  reel.beginPath();reel.arc(p.x,p.y,[1.55,2.15,3.1,2.15,1.55][i]*g.morph,0,Math.PI*2);reel.fill();
 }
 reelFrame=requestAnimationFrame(flyFilm);
}
function launchFilm(){
 const r=pack.getBoundingClientRect();
 startStrip={box:r,tip:pullTip||{x:r.right,y:r.top+10}};filmClock=performance.now();
 if(reelFrame)cancelAnimationFrame(reelFrame);
 reelFrame=requestAnimationFrame(flyFilm);
 popScore();
}
function resetFilm(){
 cancelAnimationFrame(reelFrame);cancelAnimationFrame(rewindFrame);reelFrame=rewindFrame=0;
 clearReel();dragDots=pullTip=startStrip=null;beads.classList.remove('landed','moving');
 filmCanvas.dataset.stage='sealed';beads.style.removeProperty('translate');
}
function syncDots(){
 const progress=phase-Math.round(phase);
 for(let j=0;j<5;j++){
  const q=j-2-progress,mag=Math.max(.38,1-.251*Math.abs(q));
  marks[j].style.transform='translateX('+(-progress*8).toFixed(1)+'px) scale('+mag.toFixed(3)+')';
 }
 const v=1+((Math.round(phase)%18+18)%18);
 if(beads.getAttribute('aria-valuenow')!==String(v)){
  beads.setAttribute('aria-valuenow',String(v));beads.setAttribute('aria-valuetext',cards[v-1].title);
 }
}
beads.addEventListener('pointerdown',e=>{
 if(dragDots||e.button!==0)return;
 e.preventDefault();beads.setPointerCapture(e.pointerId);beads.classList.add('moving');tone('beads',.24,1.14);
 dragDots={id:e.pointerId,x:e.clientX,start:Math.round(phaseTarget),last:e.clientX,stepped:0};
});
beads.addEventListener('pointermove',e=>{
 const d=dragDots;if(!d||d.id!==e.pointerId)return;
 const n=(d.x-e.clientX)/39;d.last=e.clientX;
 if(Math.round(n)!==d.stepped){d.stepped=Math.round(n);tone('turn',.30,1.17)}
 ringTarget(d.start+n);
});
function finishDots(e){
 const d=dragDots;if(!d||d.id!==e.pointerId)return;
 const dx=d.x-d.last;
 if(Math.abs(dx)<6&&e.type==='pointerup'){
  const q=clamp(Math.round((d.x-innerWidth*.5)/(marks[4].offsetLeft-marks[3].offsetLeft||15)),-2,2);
  if(q){ringTarget(d.start+q);tone('turn',.32)}
  else {ringTarget(d.start);if(!reduced)beads.animate([{scale:'1'},{scale:'1.31',offset:.39},{scale:'1'}],{duration:340})}
 }else{
  ringTarget(d.start+(Math.abs(dx)>11&&Math.abs(dx)<39?Math.sign(dx):Math.round(dx/39)));
 }
 beads.classList.remove('moving');dragDots=null;
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])beads.addEventListener(ev,finishDots);
beads.addEventListener('wheel',e=>{
 e.preventDefault();if(performance.now()-scrollClock<135)return;scrollClock=performance.now();
 const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;ringTarget(Math.round(phaseTarget)+Math.sign(delta));tone('turn',.24)
},{passive:false});
beads.addEventListener('keydown',e=>{
 if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?0:cards.length-1)}
});

function catchSeal(e){
 if(opened||packDrag||tearState||e.isPrimary===false||e.button!==0)return;
 e.preventDefault();e.stopPropagation();cancelAuto();enableGyro();tryMusic();tone('tab',.88,.94);
 grip.setPointerCapture(e.pointerId);
 restYaw=packYawTarget=Math.round(packYaw/360)*360;packPitchTarget=0;dentGoal=flexGoal=0;startTurn();
 const r=pack.getBoundingClientRect();tearState={id:e.pointerId,x:e.clientX,y:e.clientY,width:r.width,span:Math.max(.81*r.width,r.right-e.clientX-3),max:0};
 pullTip={x:e.clientX,y:e.clientY};tearTrace=[{...pullTip,t:performance.now(),d:0,v:0}];traceDistance=0;traceEnd=0;clearRibbon();
 softenForHand();ripSound.start();pack.classList.add('pulling');unbox.classList.add('pulling');running=true;
 if(!effectsFrame)effectsFrame=requestAnimationFrame(drawEffects);
}
function pullSeal(e){
 const d=tearState;if(!d||e.pointerId!==d.id||opened)return;
 const dx=e.clientX-d.x,dy=e.clientY-d.y,p=clamp(dx/d.span,0,1);
 if(Math.abs(dy)>Math.max(38,dx*1.03)&&p<.24)return;
 const stamp=performance.now();addTrace(e.clientX,e.clientY,stamp);
 setRip(p,true);ripSound.move(p,stamp);sprout(e.clientX,e.clientY,p,stamp,d);d.max=Math.max(d.max,p);
 pullTip={x:e.clientX,y:clamp(e.clientY,d.y-d.width*.47,d.y+d.width*.38)};
 if(p>=.966)letGo(true);
}
function letGo(success){
 const d=tearState;if(!d||opened)return;
 traceEnd=performance.now();tearState=null;ripSound.stop();
 unbox.classList.remove('pulling');pack.classList.remove('pulling');
 if(success){burstOpen();return}
 restoreAfterHand();setRip(0);running=false;followUntil=performance.now()+310;
 if(d.max>.08){tone('rustle',.42,1.13);packPitchV=52;startTurn()}
 else if(!reduced){
  packYawV=-73;packPitchV=-42;dentGoal=0;startTurn();
 }
}
grip.addEventListener('pointerdown',catchSeal);grip.addEventListener('pointermove',pullSeal);
for(const v of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(v,e=>{
 if(v==='pointerup'&&tearState?.id===e.pointerId)pullSeal(e);
 if(tearState?.id===e.pointerId)letGo(v==='pointerup'&&tearT>.81);
});
grip.addEventListener('click',e=>{if(e.detail===0&&!opened&&!tearState){
 enableGyro();pullTip=null;burstOpen()
}});
window.addEventListener('blur',()=>{
 if(tearState)letGo(false);
 if(packDrag)packRelease({pointerId:packDrag.id});
});
function finish(){beginCamber();for(let s of slots)s.classList.add('ready');unbox.classList.add('fading');gallery.classList.remove('unboxing');gallery.classList.add('active');gallery.hidden=false;gallery.inert=false;$('#replay').hidden=false;showDialHint();popTimers.push(setTimeout(()=>{if(opened)unbox.hidden=true},650));running=false;centerIndex();for(const el of slots)el.style.opacity='';for(const a of openingAnimations)a.cancel();openingAnimations=[];startBeat()}
function burstOpen(){if(opened)return;endSocket=pack.getBoundingClientRect();queueFull(cards[START_CARD]);if(traceDistance<1.5){const o=origin(),t=performance.now();tearTrace=[];addTrace(o.x-9,o.y,t-22);addTrace(o.x,o.y,t)}cancelAuto();pack.classList.remove('grip-ready');$('#tearHint').classList.remove('shown');packYawTarget=Math.round(packYawTarget/360)*360;packPitchTarget=0;startTurn();opened=true;tearState=null;setRip(1,true);burstAt=performance.now();ripSound.stop();tone('opening',.98);impactCut();launchFilm();if(typeof music!=='undefined'&&musicURL){duckMusic()}$('#experience').classList.add('impact');setTimeout(()=>$('#experience').classList.remove('impact'),715);unbox.classList.add('opening');if(!reduced&&navigator.vibrate)try{navigator.vibrate([17,33,8])}catch{};running=true;let p=origin();particles=Array.from({length:70},(_,i)=>({x:p.x,y:p.y,vx:(Math.random()-.5)*1100,vy:-210-Math.random()*680,delay:.35+Math.random()*.38,life:1.15+Math.random()*1.1,size:2+Math.random()*4.5,rot:Math.random()*6,spin:(Math.random()-.5)*12,color:["#d2dcf4","#ffe6aa","#fffdfa","#a2bddf","#c6c0e7","#f0b497"][i%6],star:i%5===0}));if(!effectsFrame)effectsFrame=requestAnimationFrame(drawEffects);
 gallery.hidden=false;gallery.inert=true;gallery.classList.add('active','unboxing');phase=phaseTarget=START_CARD;phaseV=0;ringLayout();
 // Real gallery cards take the entire flight. The final transform is the exact
 // ring transform, so there is no duplicate card or jump cut when landing.
 slots.forEach(el=>el.classList.add('ready'));
 const sizes=slots.map(el=>[states.get(el),el.clientWidth,el.clientHeight]);
 for(const [st,w,h] of sizes)fit(st,w,h);
 const stage=track.getBoundingClientRect(),centerX=stage.left+stage.width*.5,centerY=stage.top+stage.height*(innerWidth<701?.50:.52);
 const originX=p.x-centerX,originY=p.y-centerY,mobile=innerWidth<701;
 const visible=slots.filter(el=>el.getAttribute('aria-hidden')==='false');
 const fly=slots.filter(el=>!visible.includes(el)).concat(visible.filter(el=>el!==slots[START_CARD]),slots[START_CARD]);
 const trans=(x,y,rotation,scale,yaw=0)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${rotation}deg) rotateY(${yaw}deg) scale(${scale})`;
 const resting=new Map(visible.map(el=>[el,getComputedStyle(el).transform]));
 let latest=0,landedSides=0;
 fly.forEach((el,j)=>{let keep=visible.includes(el),t=resting.get(el),finalOpacity=clamp(Number(el.style.getPropertyValue('--ring-visible'))||0,0,1),id=slots.indexOf(el),d=(j%7-3),sign=j%2?1:-1,spread=Math.min(innerWidth*.4,470),arcX=originX+(keep?d*.10:d*.31)*spread,arcY=originY-Math.min(innerHeight*(keep?.095:.17),keep?98:165)+Math.abs(d)*17,timing=openingTiming(j,keep,el===slots[START_CARD],reduced),{delay,duration}=timing;
  latest=Math.max(latest,delay+duration);el.style.visibility='visible';el.style.pointerEvents='none';el.style.opacity='0';
  let keyframes=[{transform:trans(originX,originY,sign*12,.10),opacity:0,offset:0,easing:'cubic-bezier(.15,.72,.24,1)'},{transform:trans(originX,originY-48,sign*19,.36),opacity:1,offset:.11,easing:'cubic-bezier(.12,.76,.26,1)'},{transform:trans(arcX,arcY,sign*(keep?17:(38+Math.abs(d)*12)),keep?.69:(mobile?.53:.70),keep?sign*26:sign*55),opacity:1,offset:.39,easing:'cubic-bezier(.24,.8,.34,1)'},
   {transform:keep?t:trans(0,24,sign*5,.15),opacity:keep?finalOpacity:0,offset:1}];
  if(keep&&!reduced){const rx=parseFloat(el.style.getPropertyValue('--ring-x'))||0,ry=parseFloat(el.style.getPropertyValue('--ring-y'))||0,rs=parseFloat(el.style.getPropertyValue('--ring-scale'))||1,yaw=parseFloat(el.style.getPropertyValue('--ring-yaw'))||0;
    keyframes.splice(3,0,{transform:trans(rx,ry-16*rs,sign*3.5,rs*1.069,yaw),opacity:finalOpacity,offset:.85,easing:'cubic-bezier(.22,.71,.35,1)'})}
  const anim=el.animate(keyframes,{duration,delay,fill:'both'});openingAnimations.push(anim);
  anim.onfinish=()=>{
   if(!opened||!mobile||!keep||el===slots[START_CARD]||!openingAnimations.includes(anim))return;
   if(++landedSides===2)beginCamber()
  };
 });
 popTimers.push(setTimeout(finish,Math.max(latest+40,reduced?240:2300)))}

function reset(){resetCamber();dial?.reset();previousArt='';printHistory.length=0;resetFilm();dialView.hidden=true;expandHint.hidden=true;if(ducked)restoreAfterHand();quietEffects();resetArt();states.get(large)?.surface?.stop();for(const el of slots)states.get(el)?.surface?.destroy();cancelPress(states.get(large));clearBend(states.get(large));$('#profileEgg').hidden=true;viewer.classList.remove('egg-found');viewer.inert=false;$('#experience').classList.remove('impact');if(orbitFrame)cancelAnimationFrame(orbitFrame);orbitFrame=0;orbitLast=0;dragging=null;dragged=false;clearBeat();clearDetailMotion();clearProfileMotion();for(const a of openingAnimations)a.cancel();openingAnimations=[];for(const el of slots)el.style.opacity='';gallery.classList.remove('unboxing');viewer.hidden=true;viewer.classList.remove('show');gallery.classList.remove('detail-open');$('#brushHint').hidden=true;popTimers.forEach(clearTimeout);popTimers=[];for(const f of unbox.querySelectorAll('.popcard'))f.remove();opened=false;burstAt=0;running=false;particles=[];tearState=null;tearTrace=[];traceDistance=0;traceEnd=0;clearRibbon();pack.classList.remove('pulling');tearT=targetT=tearV=0;setRip(0);ctx.clearRect(0,0,innerWidth,innerHeight);unbox.hidden=false;unbox.inert=false;unbox.className='unbox';gallery.hidden=true;gallery.inert=true;gallery.classList.remove('active');slots.forEach(s=>s.classList.remove('ready'));$('#replay').hidden=true;gyroBase=null;phase=phaseTarget=START_CARD;phaseV=0;ringLayout();packYaw=packYawTarget=packPitch=packPitchTarget=0;drawTurn();revealed.clear();paintStrokes.clear();slots.forEach((el,i)=>build(el,cards[i]));if(audioOpening){audioOpening.pause();audioOpening.currentTime=0}for(let src of activeSfx)try{src.stop()}catch{}activeSfx.clear();openingSource=null;if(mesh)mesh.start();if(!document.documentElement.hasAttribute('data-site-boot'))startAuto()}

const packTurn=$('#packTurn'),shadow=pack.querySelector('.pack-shadow');
let autoFrame=0,autoActive=false,autoStart=0,autoShake=0,autoCue=0,hintTimer=0,bounceAnimations=[];
let packYaw=0,packYawTarget=0,packPitch=0,packPitchTarget=0,packYawV=0,packPitchV=0,packFrame=0,packLast=0,packDrag=null,restYaw=0;
let dent=0,dentGoal=0,dentSpeed=0,flex=0,flexGoal=0,touchU=.5,touchV=.5,followUntil=0;
const settleFace=deg=>Math.round(deg/180)*180;
function drawTurn(){
 const theta=packYaw*Math.PI/180,side=Math.sin(theta),cos=Math.cos(theta);
 packTurn.style.setProperty('--pack-yaw',packYaw+'deg');packTurn.style.setProperty('--pack-pitch',packPitch+'deg');
 packTurn.style.setProperty('--pack-glint',(50+side*45)+'%');
 const ready=cos>.71&&!opened&&!packDrag;
 grip.style.pointerEvents=ready||tearState?'auto':'none';
 pack.dataset.face=cos>.48?'front':cos<-.48?'back':'edge';
 pack.dataset.yaw=packYaw.toFixed(1);
 const width=.47+.53*Math.abs(cos),fall=clamp(packPitch/42,-.8,.8);
 shadow.style.setProperty('--cast-x',(side*6+fall*2.6)+'%');
 shadow.style.setProperty('--cast-scale',width.toFixed(3));
 shadow.style.setProperty('--cast-y',(16+fall*10)+'px');
}
function turnTick(t){
 packFrame=0;
 if(autoActive)return;
 let dt=clamp((t-(packLast||t-16))/1000,.001,.036),n=Math.ceil(dt/.006),h=dt/n;packLast=t;
 for(let i=0;i<n;i++){
  const k=packDrag?510:145,b=packDrag?34:17;
  packYawV+=((packYawTarget-packYaw)*k-packYawV*b)*h;
  packPitchV+=((packPitchTarget-packPitch)*194-packPitchV*19)*h;
  packYaw+=packYawV*h;packPitch+=packPitchV*h;
  dentSpeed+=((dentGoal-dent)*307-dentSpeed*21)*h;dent+=dentSpeed*h;
  flex+=(flexGoal-flex)*(1-Math.exp(-18*h));
 }
 drawTurn();
 if(Math.abs(packYawTarget-packYaw)+Math.abs(packPitchTarget-packPitch)+Math.abs(dentGoal-dent)+Math.abs(flexGoal-flex)+Math.abs(packYawV)*.04+Math.abs(packPitchV)*.04+Math.abs(dentSpeed)*.05>.003){
  packFrame=requestAnimationFrame(turnTick);
 }else{packLast=0;packYaw=packYawTarget;packPitch=packPitchTarget;packYawV=packPitchV=0;drawTurn()}
}
function startTurn(){if(!autoActive&&!packFrame)packFrame=requestAnimationFrame(turnTick)}
function localDent(e){
 const r=pack.getBoundingClientRect(),rel=(e.clientX-r.left)/r.width;
 touchU=clamp(Math.cos(packYaw*Math.PI/180)<0?1-rel:rel,.085,.915);
 touchV=clamp(1-(e.clientY-r.top)/r.height,.09,.90);
}
pack.addEventListener('pointerdown',e=>{
 if(opened||e.target.closest('#grip')||tearState||packDrag||e.isPrimary===false||e.button!==0)return;
 e.preventDefault();cancelAuto();enableGyro();localDent(e);
 packYawV=packPitchV=0;dentGoal=.93;flexGoal=0;startTurn();tone('squeeze',.68);
 packDrag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:packYaw,pitch:packPitch,lastX:e.clientX,lastT:performance.now(),v:0,moved:0,flank:Math.floor((packYaw+90)/180)};
 pack.setPointerCapture(e.pointerId);pack.classList.add('turning');
});
pack.addEventListener('pointermove',e=>{
 if(!packDrag||packDrag.id!==e.pointerId)return;
 const d=packDrag,dx=e.clientX-d.x,dy=e.clientY-d.y,now=performance.now();
 const old=d.v,v=(e.clientX-d.lastX)/Math.max(8,now-d.lastT);
 d.v=old*.40+v*.60;d.lastT=now;d.lastX=e.clientX;d.moved=Math.max(d.moved,Math.hypot(dx,dy));
 const yaw=d.yaw+dx*.88;
 packPitchTarget=clamp(d.pitch-dy*.46,-59,59);packYawTarget=yaw;
 const side=Math.floor((yaw+90)/180);
 if((Math.abs(old)>.14&&Math.abs(v)>.15&&old*v<0)||side!==d.flank)tone('rustle',.44,clamp(.82+Math.abs(v)*.13,.84,1.28));
 d.flank=side;
 if(d.moved>5){packYaw+=.56*(yaw-packYaw);packYawV*=.5;dentGoal=.29;flexGoal=clamp(v,-1,1);localDent(e)}
 startTurn();
});
function packRelease(e){
 if(!packDrag||packDrag.id!==e.pointerId)return;
 const d=packDrag;packDrag=null;pack.classList.remove('turning');
 let velocity=performance.now()-d.lastT>85?0:d.v;
 if(d.moved<7){
  packPitchV=-115;packYawV=touchU>.5?80:-80;dentSpeed=-2.4;
  restYaw=settleFace(d.yaw);tone('crinkle',.29,1.08);
 }else{
  restYaw=settleFace(packYawTarget+clamp(velocity*52,-91,91));
  packYawV=clamp(velocity*370,-620,620);
  tone('rustle',.24,1.16);
 }
 dentGoal=flexGoal=0;followUntil=performance.now()+540;
 packYawTarget=restYaw;packPitchTarget=0;startTurn();
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])pack.addEventListener(ev,packRelease);
pack.addEventListener('dblclick',e=>{
 if(opened||e.target.closest('#grip'))return;
 cancelAuto();restYaw=settleFace(packYaw)+180;packYawTarget=restYaw;packPitchTarget=0;startTurn();tone('rustle',.58)
});
window.addEventListener('pointermove',e=>{
 if(opened||autoActive||tearState||packDrag||!profile.hidden||e.pointerType!=='mouse'||reduced||performance.now()<followUntil)return;
 mouseAt=performance.now();
 packYawTarget=restYaw+clamp((e.clientX/innerWidth-.5)*15,-7.5,7.5);
 packPitchTarget=clamp((.5-e.clientY/innerHeight)*11,-5.5,5.5);startTurn()
},{passive:true});
document.documentElement.addEventListener('pointerleave',()=>{
 if(tearState||packDrag||autoActive||opened)return;
 packYawTarget=restYaw;packPitchTarget=0;startTurn()
});
document.addEventListener('keydown',e=>{
 if(opened||!profile.hidden||tearState||packDrag)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Escape'){
  e.preventDefault();cancelAuto();restYaw=e.key==='Escape'?Math.round(packYaw/360)*360:settleFace(packYaw)+(e.key==='ArrowLeft'?-180:180);
  packYawTarget=restYaw;packPitchTarget=0;startTurn();tone('rustle',.47)
 }
});
grip.addEventListener('focus',()=>{
 if(opened||packDrag||tearState||!grip.matches(':focus-visible'))return;
 cancelAuto();restYaw=packYawTarget=Math.round(packYaw/360)*360;packPitchTarget=0;startTurn();
});
const mesh=makePackMesh($('#packMesh'),()=>{
 const now=performance.now();
 const tension=tearT**1.35*(opened?Math.max(0,1-(now-burstAt)/235):1);
 return {yaw:packYaw,pitch:packPitch,rip:tearT,age:opened&&burstAt?openingMeshAge((now-burstAt)/1000):-1,
 paused:!profile.hidden,still:!autoActive&&!packFrame&&!packDrag&&!tearState&&!opened&&tearT<=.001,
 visible:!unbox.hidden,quiet:reduced||Boolean(tearState),shake:autoShake+flex*3.1+tension*(3.2+Math.sin(tearT*34)*1.4),
 depth:dent,u:touchU,v:touchV,flex:flex+tension*1.4};
});
function showHint(){if(!opened)pack.classList.add('grip-ready')}
function cancelAuto(){
 bounceAnimations.forEach(a=>a.cancel());bounceAnimations=[];
 if(autoActive){autoActive=false;cancelAnimationFrame(autoFrame);autoFrame=0;packYawTarget=packYaw;packPitchTarget=packPitch;autoShake=0}
 clearTimeout(hintTimer);hintTimer=setTimeout(showHint,800);
}
function introSpin(t){
 if(!autoActive||opened)return;
 const ms=t-autoStart,p=clamp(ms/2670,0,1);
 const H=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const lift=H((ms-460)/1510),end=Math.max(0,ms-1970)*.001;
 packYaw=packYawTarget=-16*(1-H(ms/560))+360*lift+14*Math.sin(end*12.9)*Math.exp(-end*5.8);
 packPitch=packPitchTarget=19*(1-H(ms/620))-15.5*Math.sin(lift*Math.PI*1.67)*Math.sin(lift*Math.PI)-9*Math.sin(end*16)*Math.exp(-end*5.5);
 autoShake=-11*(1-H(ms/430))+6*Math.sin(lift*Math.PI*2.0)*Math.sin(lift*Math.PI)+8.2*Math.sin(end*26)*Math.exp(-end*5.0);
 if(ms>=428&&autoCue===0){autoCue++;tone('drop',.66)}
 if(ms>=966&&autoCue===1){autoCue++;tone('turn',.44,.91)}
 if(ms>=1908&&autoCue===2){autoCue++;tone('rustle',.53)}
 drawTurn();
 if(p>=1){packYaw=packYawTarget=restYaw=360;packPitch=packPitchTarget=autoShake=0;autoActive=false;autoFrame=0;drawTurn();showHint();return}
 autoFrame=requestAnimationFrame(introSpin);
}
function startAuto(){
 clearTimeout(hintTimer);pack.classList.remove('grip-ready','turning');$('#tearHint').classList.remove('shown');
 bounceAnimations.forEach(a=>a.cancel());bounceAnimations=[];
 restYaw=packYaw=packYawTarget=packPitch=packPitchTarget=packYawV=packPitchV=autoShake=dent=dentGoal=dentSpeed=flex=flexGoal=0;
 packDrag=null;autoCue=0;drawTurn();
 if(reduced){showHint();return}
 const timing={duration:2670,fill:'none'};
 for(const el of [$('#packMesh'),packTurn])bounceAnimations.push(el.animate([
  {translate:'0 -88vh',scale:'.78',offset:0,easing:'cubic-bezier(.42,.01,.79,.55)'},
  {translate:'0 18px',scale:'1.054 .919',offset:.167,easing:'cubic-bezier(.19,.72,.34,1)'},
  {translate:'0 -47px',scale:'.965 1.043',offset:.294,easing:'ease-in-out'},
  {translate:'0 -19px',scale:'1.04',offset:.49,easing:'ease-in-out'},
  {translate:'0 11px',scale:'1.018 .978',offset:.741,easing:'ease-out'},
  {translate:'0 -7px',scale:'1',offset:.86,easing:'ease-in-out'},
  {translate:'0 0',scale:'1',offset:1}
 ],timing));
 bounceAnimations.push(shadow.animate([{scale:'.32',opacity:0},{scale:'1.15',opacity:1,offset:.167},{scale:'.72',opacity:.43,offset:.294},{scale:'1.04',opacity:.92,offset:.741},{scale:'1',opacity:.86}],timing));
 autoStart=performance.now();autoActive=true;autoFrame=requestAnimationFrame(introSpin);
}
const music=$('#music'),musicToggle=$('#musicToggle');let musicURL=assetRev('assets/len-bgm.m4a'),musicWanted=true,musicBase=.57,duckTimer=0,musicFade=0,musicPlaying=null,musicLevel=0,musicGain=null,ducked=false;
musicToggle.setAttribute('aria-pressed','false');
music.addEventListener('playing',()=>musicToggle.setAttribute('aria-pressed','true'));
music.addEventListener('pause',()=>musicToggle.setAttribute('aria-pressed','false'));
music.src=musicURL;music.preload='auto';music.volume=0;music.dataset.level='0.000';
const beatCanvas=document.createElement('canvas');beatCanvas.id='music-particles';beatCanvas.setAttribute('aria-hidden','true');Object.assign(beatCanvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'4'});$('#experience').append(beatCanvas);const bc=beatCanvas.getContext('2d');
let analyser=null,bgmNode=null,bins=null,beatRAF=0,lastFrame=0,lastSample=0,lastPulse=0,avg=.08,prev=.08,lastLow=.08,beatDust=[],pulseCount=0,beatAnchor=null,heartAt=0,heartSize=0,heartMotion=0,heartAnimations=[],beatRect=null,beatRectKey="",beatRectTime=0,glintAtlas=null,atlasKey="";
let paletteCurrent=null,beatDirty=null;
let glintPaletteKey='',glintColors=[];
function currentGlints(){const card=cards[focus],raw=photoPalettes[card.id],mono=modes[focus]==='mono'&&!(paintStrokes.get(card.id)||[]).length,key=card.id+':'+mono;
 if(key!==glintPaletteKey){glintPaletteKey=key;const colors=raw.map(c=>mono?Array(3).fill(Math.round(.2126*c[0]+.7152*c[1]+.0722*c[2])):c);glintColors=colors.map(c=>'rgb('+c.join(',')+')');beatCanvas.dataset.paletteId=card.id;beatCanvas.dataset.palette=colors.map(c=>c.join(',')).join(';')}return glintColors
}
function resizeBeat(){const d=Math.min(devicePixelRatio||1,1.5);beatCanvas.width=Math.round(innerWidth*d);beatCanvas.height=Math.round(innerHeight*d);bc.setTransform(d,0,0,d,0,0)}resizeBeat();window.addEventListener('resize',resizeBeat);
function beatAllowed(){return !reduced&&!document.hidden&&profile.hidden&&opened&&!gallery.hidden&&!gallery.classList.contains('unboxing')&&viewer.hidden&&musicWanted&&musicLevel>.02&&!music.paused&&!music.ended}
function ensureBeat(){if(analyser)return true;if(!audioCtx||audioCtx.state!=='running')return false;try{analyser=audioCtx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.12;bgmNode=audioCtx.createMediaElementSource(music);musicGain=audioCtx.createGain();musicGain.gain.value=musicLevel;bgmNode.connect(analyser);analyser.connect(musicGain);musicGain.connect(audioCtx.destination);music.volume=1;bins=new Uint8Array(analyser.frequencyBinCount);return true}catch(e){analyser=null;return false}}
// C1 smooth lobes: zero velocity at start/end, low secondary beat, no impulsive jumps.
function heartEnvelope(t){const lobe=(v,d)=>v<=0||v>=d?0:Math.pow(Math.sin(Math.PI*v/d),2);return .92*lobe(t*.8,.42)+.28*lobe(t*.8-.34,.30)}
// Transform-only compositor animation: no ancestor style mutations each frame.
function setHeartMotion(v){beatCanvas.dataset.heartMotion=v.toFixed(3);beatCanvas.dataset.heartRise=(-v*(innerWidth<701?4.8:7.2)).toFixed(3)}
function clearHeartAnimations(){for(const a of heartAnimations)a.cancel();heartAnimations=[]}
function pulseCards(strength){
 heartAnimations=heartAnimations.filter(a=>a.playState==='running'||a.playState==='pending');
 if(heartAnimations.length)return;
 const mobile=innerWidth<701,amplitude=mobile?4.8:7.2;
 for(const slot of slots){if(slot.getAttribute('aria-hidden')!=='false')continue;const target=slot.querySelector('.card-front'),depth=Number(slot.style.getPropertyValue('--ring-depth'))||1,weight=depth*depth;
  const f=(offset,v,easing='cubic-bezier(.32,.02,.68,.98)')=>({offset,translate:'0 '+(-amplitude*strength*weight*v).toFixed(3)+'px',scale:(1+.0128*strength*weight*v).toFixed(5),easing});
  heartAnimations.push(target.animate([f(0,0),f(.32,.92),f(.60,.04),f(.77,.27),f(1,0)],{duration:800,fill:'none'}));
 }
}
const glintCache=new Map();
function makeGlintSprite(color,star){const c=document.createElement('canvas');c.width=c.height=64;const d=c.getContext('2d');d.translate(32,32);
 const g=d.createRadialGradient(0,0,0,0,0,24);g.addColorStop(0,'#fffff6');g.addColorStop(.13,'#fffdf5');g.addColorStop(.23,color);g.addColorStop(.53,color.replace('rgb(','rgba(').replace(')',',.28)'));g.addColorStop(1,'#ffffff00');d.fillStyle=g;d.beginPath();d.arc(0,0,24,0,Math.PI*2);d.fill();if(star){d.globalAlpha=.75;d.strokeStyle=color;d.lineWidth=1.1;d.beginPath();d.moveTo(-23,0);d.lineTo(23,0);d.moveTo(0,-20);d.lineTo(0,20);d.stroke();d.globalAlpha=.95;d.strokeStyle='#fffdf4';d.lineWidth=.75;d.beginPath();d.moveTo(-9,0);d.lineTo(9,0);d.moveTo(0,-8);d.lineTo(0,8);d.stroke()}return c
}
function getGlintAtlas(glints){const key=glintPaletteKey;if(!glintCache.has(key))glintCache.set(key,glints.map(c=>[makeGlintSprite(c,false),makeGlintSprite(c,true)]));return glintCache.get(key)}
function clearBeat(){heartAt=0;heartSize=heartMotion=0;clearHeartAnimations();setHeartMotion(0);beatRect=null;beatRectKey="";beatRectTime=0;glintAtlas=null;atlasKey="";if(beatRAF)cancelAnimationFrame(beatRAF);beatRAF=0;beatDust=[];beatDirty=null;lastFrame=0;beatAnchor=null;paletteCurrent=null;lastLow=.08;prev=avg=.08;bc.clearRect(0,0,innerWidth,innerHeight);beatCanvas.dataset.activeParticles='0'}
function startBeat(){if(!beatRAF&&beatAllowed()&&ensureBeat())beatRAF=requestAnimationFrame(beatTick)}
function beatTick(t){
 beatRAF=0;if(!profile.hidden||!viewer.hidden||!opened||gallery.hidden||document.hidden){clearBeat();return}
 const dt=Math.min(.04,(t-(lastFrame||t-16))/1000);lastFrame=t;const active=beatAllowed();
 const glints=currentGlints(),rectKey=focus+':'+innerWidth+':'+innerHeight;if(rectKey!==beatRectKey||!beatRect||t-beatRectTime>500){const slot=slots[focus];beatRect={width:slot.offsetWidth,height:slot.offsetHeight};beatRectKey=rectKey;beatRectTime=t}const slot=slots[focus],d=parseFloat(slot.style.getPropertyValue('--ring-scale'))||1,xx=parseFloat(slot.style.getPropertyValue('--ring-x'))||0,yy=parseFloat(slot.style.getPropertyValue('--ring-y'))||0,w=beatRect.width*d,h=beatRect.height*d,centerY=innerHeight*(innerWidth<701?.50:.52)+yy;const r={width:w,height:h,left:innerWidth*.5+xx-w*.5,top:centerY-h*.5};
 if(r){const cx=r.left+r.width*.5,cy=r.top+r.height*.5;
  if(!beatAnchor)beatAnchor={x:cx,y:cy};const ox=beatAnchor.x,oy=beatAnchor.y,follow=1-Math.exp(-dt*62);
  beatAnchor.x+=(cx-beatAnchor.x)*follow;beatAnchor.y+=(cy-beatAnchor.y)*follow;
  const moveX=beatAnchor.x-ox,moveY=beatAnchor.y-oy;for(const q of beatDust){q.x+=moveX;q.y+=moveY}
  beatCanvas.dataset.anchor=Math.round(beatAnchor.x)+','+Math.round(beatAnchor.y)
 }
 if(active&&analyser){
  lastSample=t;analyser.getByteFrequencyData(bins);let low=0,mid=0;
  for(let i=1;i<=9;i++)low+=bins[i]/(9*255);for(let i=10;i<=47;i++)mid+=bins[i]/(38*255);
  const energy=low*.70+mid*.30;const onset=energy-prev,bassOnset=low-lastLow;prev=energy;lastLow=low;const lag=energy>avg?.13:.035;avg+=(energy-avg)*lag;
  if(energy>.075&&t-lastPulse>118&&((onset>.006&&energy>avg*1.025)||(bassOnset>.020&&low>.15))){
   lastPulse=t;
   if(!heartAt||t-heartAt>=850){heartAt=t;heartSize=clamp(.42+energy*.58,.48,.92);pulseCards(heartSize);beatCanvas.dataset.heartPulse=String((Number(beatCanvas.dataset.heartPulse)||0)+1)}
   if(r&&beatAnchor){beatCanvas.dataset.pulseCount=String(++pulseCount);const mobile=innerWidth<701,count=Math.round(Math.min(mobile?12:22,Math.round(7+energy*21))*1.69),cap=mobile?122:237;
    for(let i=0;i<count&&beatDust.length<cap;i++){
     const edge=Math.floor(Math.random()*4),u=Math.random(),nx=edge===0?-1:edge===1?1:0,ny=edge===2?-1:edge===3?1:0,x=beatAnchor.x+(edge===0?-r.width*.5-2:edge===1?r.width*.5+2:(u-.5)*r.width),y=beatAnchor.y+(edge===2?-r.height*.5-2:edge===3?r.height*.5+2:(u-.5)*r.height),v=(50+energy*120+Math.random()*55)*1.30;
     beatDust.push({x,y,vx:nx*v+(ny?(u-.5)*67.6:0),vy:ny*v+(nx?(u-.5)*67.6:0),age:0,life:.72+Math.random()*.62,size:.90+Math.random()*2.35,tint:Math.floor(Math.random()*glints.length)})
    }
   }
  }
 }
 const desired=active&&heartAt?heartEnvelope((t-heartAt)/1000)*heartSize:0;heartMotion+=(desired-heartMotion)*(1-Math.exp(-dt*13));if(t-lastSample<25&&Math.round(t/100)!==Math.round((t-dt*1000)/100))setHeartMotion(heartMotion);
 if(beatDirty)bc.clearRect(beatDirty.x,beatDirty.y,beatDirty.w,beatDirty.h);let dl=innerWidth,dtp=innerHeight,dr=0,db=0;const atlas=getGlintAtlas(glints);
 for(let i=beatDust.length-1;i>=0;i--){const q=beatDust[i];q.age+=dt;if(q.age>=q.life){beatDust.splice(i,1);continue}
  q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=Math.pow(.988,dt*60);q.vy*=Math.pow(.988,dt*60);const alpha=Math.min(1,q.age/.075)*(1-q.age/q.life),size=q.size*(q.size>1.78?4.8:5.4);
  bc.globalAlpha=Math.min(1,alpha*1.196);const sprite=atlas[q.tint][q.size>1.78?1:0];bc.drawImage(sprite,q.x-size/2,q.y-size/2,size,size);dl=Math.min(dl,q.x-size/2-2);dtp=Math.min(dtp,q.y-size/2-2);dr=Math.max(dr,q.x+size/2+2);db=Math.max(db,q.y+size/2+2);
 }
 beatDirty=dr>dl&&db>dtp?{x:dl,y:dtp,w:dr-dl,h:db-dtp}:null;bc.globalAlpha=1;beatCanvas.dataset.activeParticles=String(beatDust.length);
 if(active||beatDust.length||heartMotion>.003)beatRAF=requestAnimationFrame(beatTick);else{lastFrame=0;setHeartMotion(0);bc.clearRect(0,0,innerWidth,innerHeight)}
}
music.addEventListener('playing',()=>{startBeat();if(audioCtx?.state==='suspended')audioCtx.resume().then(startBeat).catch(()=>{})});music.addEventListener('pause',()=>{if((beatDust.length||heartMotion>.003)&&!beatRAF)beatRAF=requestAnimationFrame(beatTick)});music.addEventListener('seeking',()=>{avg=.08;prev=.08;lastLow=.08});document.addEventListener('visibilitychange',()=>document.hidden?clearBeat():startBeat());document.addEventListener('pointerup',()=>{if(audioCtx?.state==='suspended')audioCtx.resume().then(startBeat).catch(()=>{});else startBeat()},{passive:true});

function setMusicLevel(value){musicLevel=clamp(value,0,1);music.dataset.level=musicLevel.toFixed(3);if(musicGain){musicGain.gain.value=musicLevel}else{music.volume=musicLevel}if(musicWanted&&musicLevel>.02&&!music.paused)startBeat()}
function targetMusicLevel(){return musicBase*(ducked?(opened?.105:.235):1)}
function fadeMusic(to,ms=240,complete=null){if(musicFade)cancelAnimationFrame(musicFade);const from=musicLevel,t0=performance.now();function step(t){const q=clamp((t-t0)/ms,0,1);setMusicLevel(from+(to-from)*(q*q*(3-2*q)));if(q<1)musicFade=requestAnimationFrame(step);else{musicFade=0;complete?.()}}musicFade=requestAnimationFrame(step)}
function tryMusic(){
 if(!musicWanted||musicPlaying)return;
 if(audioCtx?.state==='suspended')audioCtx.resume().then(()=>{ensureBeat();startBeat()}).catch(()=>{});else ensureBeat();
 if(!music.paused){fadeMusic(targetMusicLevel(),520);return}
 setMusicLevel(0);musicPlaying=music.play().then(()=>{if(musicWanted){musicToggle.textContent='Ⅱ';fadeMusic(targetMusicLevel(),650)}else{music.pause()}}).catch(()=>{musicToggle.textContent='▷'}).finally(()=>{musicPlaying=null})
}
function duckMusic(){clearTimeout(duckTimer);ducked=true;if(musicWanted&&!music.paused)fadeMusic(targetMusicLevel(),75);duckTimer=setTimeout(()=>{ducked=false;if(musicWanted&&!music.paused)fadeMusic(targetMusicLevel(),980)},3350)}
musicToggle.onclick=()=>{
 if(!musicWanted||(music.paused&&!musicPlaying)){musicWanted=true;musicToggle.textContent='Ⅱ';tryMusic()}
 else{musicWanted=false;musicToggle.textContent='▷';fadeMusic(0,470,()=>{if(!musicWanted){music.pause();setMusicLevel(0)}})}
};
const resumeOnGesture=e=>{if(e.target?.closest?.('.music-controls')||!music.paused)return;tryMusic()};
document.addEventListener('pointerdown',resumeOnGesture,{passive:true});document.addEventListener('pointerup',resumeOnGesture,{passive:true});document.addEventListener('touchend',resumeOnGesture,{passive:true});document.addEventListener('keydown',resumeOnGesture);
music.addEventListener('play',()=>{musicToggle.textContent=musicWanted?'Ⅱ':'▷'});music.addEventListener('pause',()=>musicToggle.textContent='▷');
function clearProfileMotion(){for(const a of profileMotion)a.cancel();profileMotion=[]}
function openProfile(){resetArt();states.get(large)?.surface?.stop();cancelPress(states.get(large));viewer.inert=true;clearBeat();clearProfileMotion();profile.hidden=false;profile.scrollTop=0;unbox.inert=true;gallery.inert=true;$('#profileClose').focus({preventScroll:true});
 if(!reduced){const content=profile.querySelector('.profile-content');profileMotion.push(profile.animate([{opacity:.82},{opacity:1}],{duration:260,easing:'ease-out'}));
 profileMotion.push(content.animate([{translate:'0 35px',scale:'.965',opacity:.65,offset:0,easing:'cubic-bezier(.18,.78,.32,1)'},{translate:'0 -4px',scale:'1.012',opacity:1,offset:.72,easing:'cubic-bezier(.2,.72,.3,1)'},{translate:'0 0',scale:'1',opacity:1,offset:1}],{duration:550}));
 }}
function closeProfile(){clearProfileMotion();if(!viewer.hidden)prepareRitual(states.get(large));profile.hidden=true;viewer.inert=false;unbox.inert=opened;gallery.inert=!opened||gallery.classList.contains('unboxing')||!viewer.hidden;(!viewer.hidden?($('#profileEgg').hidden?$('#close'):$('#profileEgg')):$('#profileOpen')).focus({preventScroll:true});showDialHint();startBeat()}
$('#profileOpen').onclick=openProfile;$('#profileEgg').onclick=openProfile;$('#profileClose').onclick=closeProfile;

// The seven physical effects extend the photographs just beyond their edges.
// Their traces last only as long as this visit to a print.
const art=$('#artGlass'),gx=art.getContext('2d'),printHistory=[];
let artLoop=0,artLast=0,actors=[],gesture=null,artSeed=311,previousArt='',nextEaster=0,lastFlurry=0,moonSent=false;
const dice=()=>{artSeed=(Math.imul(1664525,artSeed)+1013904223)>>>0;return artSeed/4294967296};
function sizeArt(){
 const k=Math.min(devicePixelRatio||1,2);
 art.width=Math.round(innerWidth*k);art.height=Math.round(innerHeight*k);gx.setTransform(k,0,0,k,0,0);
}
sizeArt();addEventListener('resize',sizeArt);
function resetArt(){
 stopRitual();
 cancelAnimationFrame(artLoop);artLoop=artLast=0;actors=[];gesture=null;
 art.dataset.scene='';gx.clearRect(0,0,innerWidth,innerHeight);
 clearTimeout(nextEaster);nextEaster=0;moonSent=false;
 large.querySelectorAll('.memories').forEach(n=>n.remove());
 viewer.classList.remove('moon-up');
}
function onNewArt(){
 resetArt();const id=cards[selected].id;
 if(previousArt&&previousArt!==id){const i=printHistory.indexOf(previousArt);if(i>=0)printHistory.splice(i,1);printHistory.unshift(previousArt);if(printHistory.length>6)printHistory.length=6}
 previousArt=id;artSeed=74239+Number(id)*937;
 if(id==='18'&&!reduced){
  viewer.classList.add('moon-up');
  nextEaster=setTimeout(()=>{if(!viewer.hidden&&profile.hidden&&cards[selected].id==='18')sendMoon()},720);
 }
}
function emit(scene,p){
 if(reduced||viewer.hidden||!profile.hidden)return;
 art.dataset.scene=scene;actors.push(p);
 if(actors.length>145)actors.shift();
 if(!artLoop){artLast=performance.now();artLoop=requestAnimationFrame(drawArt)}
}
function circle(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(.001,r),0,Math.PI*2)}
function flash(c,x,y,r,angle,energy){
 c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=clamp(energy,0,1);
 c.fillStyle='#fffef1';c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(.05*r,0,.79*r,0);c.quadraticCurveTo(.05*r,0,0,r);
 c.quadraticCurveTo(-.05*r,0,-.79*r,0);c.quadraticCurveTo(-.05*r,0,0,-r);c.fill();
 c.restore()
}
function shadowOval(c,x,y,rx,ry,alpha){
 c.save();c.translate(x,y);c.scale(rx,ry);
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(34,35,49,'+alpha+')');g.addColorStop(.62,'rgba(50,39,49,'+alpha*.35+')');g.addColorStop(1,'rgba(59,52,40,0)');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function pearl(c,p,alpha){
 const {x,y,r,t}=p;
 const dist=Math.max(0,p.floor-y-r);
 c.save();c.globalAlpha=alpha;
 if(dist<r*16)shadowOval(c,x+r*.31,p.floor+r*.06,r*(1.58+dist*.054),r*(.35+dist*.015),.47*(1-dist/(r*16)));
 c.translate(x,y);c.rotate(Math.sin(t*3+p.twist)*.14);
 const white=c.createRadialGradient(-r*.30,-r*.44,0,r*.065,-r*.11,r*1.17);
 for(const [at,color] of [[0,'#ffffff'],[.19,'#fffdf5'],[.35,'#f3e5d1'],[.53,'#d7c8bc'],[.69,'#b09b91'],[.83,'#9e9093'],[.94,'#e2d7c6'],[1,'#918487']])white.addColorStop(at,color);
 circle(c,0,0,r);c.fillStyle=white;c.fill();
 c.beginPath();c.arc(0,0,.77*r,.73,2.24);c.lineWidth=Math.max(.7,r*.135);c.strokeStyle='#fff4dcb0';c.stroke();
 c.fillStyle='#fff';circle(c,-.31*r,-.38*r,.17*r);c.fill();circle(c,-.08*r,-.54*r,.07*r);c.fill();
 if(t<.9)flash(c,-r*.32,-r*.45,1.78*r,p.twist*.14,Math.max(0,Math.sin(10*t+p.twist))**7);
 c.restore()
}
function beadsFall(rect){
 const scale=clamp(rect.width/344,.66,1.55),floor=rect.bottom+Math.min((innerHeight-rect.bottom)*.44,68*scale);
 for(let i=0;i<10;i++){
  const r=(4.52+dice()*3.1)*scale;
  emit('pearl',{kind:'pearl',t:-i*.049,life:2.90+dice()*.76,r,floor:floor+(dice()-.4)*14*scale,
   x:rect.x+rect.width*(.377+dice()*.025),y:rect.y+rect.height*(.630+dice()*.052),twist:dice()*6,
   vx:(i%2?1:-1)*(33+dice()*112)*scale,vy:-(42+108*dice())*scale,g:1030*scale,spin:(dice()-.5)*5,bounce:0});
 }
}
function flurry(r,power=1){
 if(performance.now()-lastFlurry<550)return;lastFlurry=performance.now();
 tone('sand',.36,1.1);
 const l=clamp(r.width/338,.72,1.7);
 for(let i=0;i<42;i++){
  const depth=dice()**1.55,f=dice();
  emit('snow',{kind:'snow',t:-dice()*.41,life:1.75+1.68*dice(),r:l*(1.23+depth*3.82),
   x:r.x+r.width*(.186+dice()*.63),y:r.y+r.height*(.193+f*.55),
   vx:(dice()-.48)*312*l*power,vy:(.55+depth)*54*l,g:36*l,phase:dice()*5,drift:(dice()-.48)*25,
   floor:Math.min(innerHeight-40,r.bottom+(8+dice()*38)*l),blur:depth>.84,contrast:.59+dice()*.39});
 }
}
function crystal(c,p,alpha){
 c.save();c.globalAlpha=alpha*p.contrast;c.translate(p.x,p.y);c.rotate(p.phase+p.t*(p.r*.47));
 const a=p.blur?1.38:1;
 const g=c.createRadialGradient(0,0,.05,0,0,p.r*a);g.addColorStop(0,'#fff');g.addColorStop(.49,'#fdfefe');g.addColorStop(.85,'#d9e3f2bf');g.addColorStop(1,'#97a1c900');
 c.fillStyle=g;circle(c,0,0,p.r*a);c.fill();
 if(p.r>2.4&&!p.blur){
  c.strokeStyle='#fcffffde';c.lineWidth=.82;
  for(let j=0;j<3;j++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(-p.r*1.57,0);c.lineTo(p.r*1.57,0);c.stroke()}
 }
 c.restore()
}
function splash(r,x,y,rain=false){
 const l=clamp(r.width/382,.68,1.63),k=rain?3:8;
 for(let j=0;j<k;j++){
  const spread=(dice()-.5)*24*l;
  emit(rain?'rain':'lake',{kind:rain?'rain':'lake',x:x+spread,y:y+(dice()-.48)*20,
   u:clamp((x+spread-r.left)/r.width,.06,.94),v:clamp((y-r.top)/r.height,.06,.94),
   vx:(dice()-.5)*l*(rain?27:283),vy:rain?4+dice()*29:-(117+dice()*163)*l,
   g:rain?107+80*dice():737*l,t:-(rain?dice()*.18:j*.019),r:(2.31+dice()*(rain?2.69:4.9))*l,
   life:rain?2.35:2.05,floor:Math.min(innerHeight-35,r.bottom+l*(16+19*dice())),land:-1,trail:[],phase:6.2*dice()});
 }
}
function glassDrop(c,p,s,alpha){
 const {x,y,r}=p;
 if(p.land>=0){
  const f=(p.t-p.land)/.62;
  for(let i=0;i<2;i++){
   const t=f-.20*i;if(t<0||t>1)continue;
   c.save();c.globalAlpha=alpha*(1-t)*.69;c.strokeStyle=i?'#748da4':'#8cb1cf';c.lineWidth=1.48-t;
   c.beginPath();c.ellipse(x,p.floor,(1-(1-t)**2)*r*6.9,.32+t*r*1.24,0,0,Math.PI*2);c.stroke();c.restore();
  }
  return;
 }
 c.save();c.globalAlpha=alpha;
 if(p.trail.length>1){
  c.beginPath();for(const v of p.trail)c.lineTo(v.x,v.y);c.lineWidth=r*.83;c.strokeStyle='#c3def932';c.lineCap='round';c.stroke();
 }
 c.translate(x,y);c.scale(1,1+clamp(p.vy*.00082,0,.38));circle(c,0,0,r);
 c.shadowColor='#26344c61';c.shadowOffsetY=r*.24;c.shadowBlur=1.43;c.fillStyle='#b1c7e396';c.fill();c.shadowBlur=c.shadowOffsetY=0;
 if(s.image.naturalWidth){
  c.save();c.clip();c.rotate(Math.PI);c.globalAlpha*=.73;
  const im=s.image,side=im.naturalWidth*.078;
  c.drawImage(im,p.u*im.naturalWidth-side*.5,p.v*im.naturalHeight-side*.5,side,side,-r,-r,2*r,2*r);c.restore()
 }
 const liquid=c.createRadialGradient(-.1*r,.3*r,0,0,0,r);
 liquid.addColorStop(0,'#c4ddf27e');liquid.addColorStop(.60,'#7e9eb249');liquid.addColorStop(.81,'#29497280');liquid.addColorStop(1,'#ffffffca');
 c.fillStyle=liquid;c.fill();c.fillStyle='white';circle(c,-.39*r,-.40*r,.21*r);c.fill();
 c.beginPath();c.arc(0,0,.71*r,.42,1.61);c.lineWidth=Math.max(.65,r*.2);c.strokeStyle='#eaf7ffea';c.stroke();c.restore();
}
function sendMoon(){
 if(moonSent||reduced)return;moonSent=true;
 const r=states.get(large)?.photoWrap?.getBoundingClientRect(),btn=$('#profileEgg');
 if(!r||btn.hidden)return;
 const dst=btn.getBoundingClientRect();
 emit('moon',{kind:'moon',t:0,life:1.54,x:r.x+r.width*.628,y:r.y+r.height*.343,x1:dst.x+dst.width*.5,y1:dst.y+dst.height*.5,r:r.width*.046});
 tone('shimmer',.32,.89)
}
function drawMoon(c,p){
 const f=S(p.t/1.38),y=mix(p.y,p.y1,f),orbit=Math.sin(Math.PI*f),x=mix(p.x,p.x1,f)+orbit*Math.min(innerWidth*.34,202);
 if(f>.89)viewer.classList.remove('moon-up');
 const r=mix(p.r,8,f)+orbit*9;
 c.save();c.globalAlpha=S(p.t/.14)*(1-S((p.t-1.19)/.33));
 c.translate(x,y);c.rotate(.6+f*5.85);c.shadowColor='#52768661';c.shadowBlur=9;c.shadowOffsetY=4;
 const g=c.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#e1f1e4');g.addColorStop(.31,'#95b8ad');g.addColorStop(.64,'#315348');g.addColorStop(.9,'#203f3d');g.addColorStop(1,'#c6c9ac');
 circle(c,0,0,r);c.fillStyle=g;c.fill();c.shadowBlur=0;
 const light=S(f);c.beginPath();c.ellipse(-r*.37,0,.61*r*(1-light),.90*r,0,0,2*Math.PI);
 c.fillStyle='#f9f9ebbb';c.fill();flash(c,-.72*r,-.56*r,r*.80,.3,1);c.restore()
}

function drawArt(now){
 artLoop=0;gx.clearRect(0,0,innerWidth,innerHeight);
 const s=states.get(large);
 if(!s||!profile.hidden||viewer.hidden){resetArt();return}
 const dt=clamp((now-artLast)/1000,.001,.074);artLast=now;
 for(const p of actors){
  p.t+=dt;if(p.t<0||p.t>p.life)continue;
  const alpha=S(p.t/.075)*S((p.life-p.t)/.56);
  if(p.kind==='pearl'){
   p.vy+=p.g*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;
   if(p.x<p.r||p.x>innerWidth-p.r){p.x=clamp(p.x,p.r,innerWidth-p.r);p.vx*=-.66}
   if(p.y+p.r>=p.floor){
    p.y=p.floor-p.r;
    if(p.vy>124&&p.bounce<3){tone('pearl',.46/(1+p.bounce),clamp(1.23-p.r*.033,.79,1.18));p.bounce++}
    p.vy=p.vy>36?-p.vy*.49:0;
    p.vx*=Math.exp(-dt*4.1);
   }
   pearl(gx,p,alpha)
  }else if(p.kind==='snow'){
   p.vy+=p.g*dt;p.vx*=Math.exp(-2.2*dt);
   if(p.y<p.floor){
    p.x+=dt*(p.vx+p.drift+p.r*7.1*Math.sin(p.phase+p.t*5.3));
    p.y=Math.min(p.floor,p.y+dt*(p.vy+Math.sin(p.phase+p.t*4.1)*14));
   }
   crystal(gx,p,alpha)
  }else if(p.kind==='moon')drawMoon(gx,p);
  else{
   if(p.land<0){
    if(p.kind==='rain'){
     p.trail.push({x:p.x,y:p.y});if(p.trail.length>12)p.trail.shift();
     p.vx+=dt*19*Math.sin(p.t*14.19+p.phase);
     p.vy+=dt*p.g*(1+.95*Math.sin(p.t*10+p.phase));
    }else p.vy+=dt*p.g;
    p.x+=dt*p.vx;p.y+=dt*p.vy;
    if(p.y>p.floor){p.land=p.t;p.y=p.floor;p.life=p.t+.78;if(p.r>4.7)tone('water',.24,clamp(1.36-p.r*.05,.92,1.3))}
   }
   glassDrop(gx,p,s,alpha);
  }
 }
 actors=actors.filter(p=>p.t<p.life);
 if(actors.length)artLoop=requestAnimationFrame(drawArt);
 else {gx.clearRect(0,0,innerWidth,innerHeight);art.dataset.scene=''}
}
// A few screens in the electronics photograph briefly replay the visitor's last prints.
function playMonitors(s,index=0){
 if(reduced||!s||s.item.id!=='17'||!revealed.has('17'))return;
 const wrap=s.photoWrap;if(wrap.querySelector('.memories'))return;
 const stock=[...new Set([...printHistory,'06','08','16','01'])].filter(id=>id!=='17').slice(0,3);
 const c=document.createElement('canvas');c.width=1440;c.height=960;c.className='memories';c.setAttribute('aria-hidden','true');
 const x=c.getContext('2d');
 const bounds=[[.135,.315,.110,.127,.02],[.528,.395,.167,.192,.008],[.851,.397,.112,.181,.022]];
 bounds.forEach(([u,v,w,h,a],i)=>{
  const id=stock[(i+index)%3],img=fullPhotos.get(id)||coverImages.get(id);if(!img?.naturalWidth)return;
  const W=w*c.width,H=h*c.height,k=Math.max(W/img.naturalWidth,H/img.naturalHeight);
  x.save();x.translate(u*c.width,v*c.height);x.rotate(a);
  x.beginPath();x.roundRect(0,0,W,H,[14,15,11,10]);x.clip();
  x.drawImage(img,(W-img.naturalWidth*k)*.5,(H-img.naturalHeight*k)*.5,img.naturalWidth*k,img.naturalHeight*k);
  x.fillStyle='#7db99c3e';x.fillRect(0,0,W,H);x.fillStyle='#142f2775';for(let l=0;l<H;l+=4)x.fillRect(0,l,W,1.85);
  const g=x.createRadialGradient(.52*W,.47*H,0,.5*W,.5*H,.61*W);g.addColorStop(0,'#fefff311');g.addColorStop(.62,'#b6f6e228');g.addColorStop(1,'#05291ae8');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.restore();
 });
 wrap.append(c);c.dataset.recent=stock.join(',');
 c.animate([{opacity:0},{opacity:.97,offset:.051},{opacity:.22,offset:.067},{opacity:.89,offset:.083},{opacity:.76,offset:.86},{opacity:0}],{duration:3880,easing:'linear'}).onfinish=()=>c.remove();
 tone('pixel',.44,.90)
}
function artTouch(ev){
 const s=states.get(large);if(!s||viewer.hidden||!profile.hidden||ev.isPrimary===false)return;
 const id=s.item.id,r=s.photoWrap.getBoundingClientRect(),x=ev.clientX,y=ev.clientY,u=(x-r.x)/r.width,v=(y-r.y)/r.height;
 const inside=u>=0&&u<=1&&v>=0&&v<=1;
 if(ev.type==='pointerdown'&&inside){
  gesture={id:ev.pointerId,x,y,u,v,ts:performance.now(),d:0,passed:0,water:0,snow:0};
  return;
 }
 if(!gesture||gesture.id!==ev.pointerId||activeLens){if(ev.type==='pointerup')gesture=null;return}
 const d=gesture,step=Math.hypot(d.x-x,d.y-y);d.d+=step;d.x=x;d.y=y;
 const moving=ev.type==='pointermove',tap=ev.type==='pointerup'&&d.d<12&&performance.now()-d.ts<440;
 const start=moving&&d.d>=11&&!d.passed;
 if(start)d.passed=1;
 if((tap||start)&&id==='06'&&!actors.some(o=>o.kind==='pearl'&&o.t<.76)){beadsFall(r);tone('shimmer',.29,1.04)}
 if((tap||start)&&id==='03'&&!reduced)splash(r,x,y);
 if((tap||start)&&id==='08')flurry(r,1.12);
 if((tap||start)&&id==='11')tone('sand',.55,.98);
 if((tap||start)&&id==='07')tone('squeeze',.35,.96);
 if((tap||start)&&id==='05')tone('shimmer',.32,.89);
 if((tap||start)&&id==='17')playMonitors(s);
 if((tap||start)&&id==='18')sendMoon();
 if(id==='14'&&inside&&(tap||start||moving&&d.d-d.water>42)){
  d.water=d.d;splash(r,x,y,true);tone('water',.31,1.17)
 }
 if(id==='08'&&moving&&d.d-d.snow>128){d.snow=d.d;flurry(r,1.26)}
 if(ev.type==='pointerup'||ev.type==='pointercancel')gesture=null;
}
for(const evt of ['pointerdown','pointermove','pointerup','pointercancel'])large.addEventListener(evt,artTouch,{passive:true});
let oldG=null,oldB=null;
window.addEventListener('deviceorientation',ev=>{
 if(reduced||!gyroEnabled||viewer.hidden||!profile.hidden||ev.gamma==null||ev.beta==null)return;
 const n=cards[selected].id;if(n!=='08'&&n!=='11')return;
 if(oldG!==null&&Math.abs(ev.gamma-oldG)+Math.abs(ev.beta-oldB)>4.3){
  if(n==='08')flurry(states.get(large).photoWrap.getBoundingClientRect());else tone('sand',.41,.98)
 }
 oldG=ev.gamma;oldB=ev.beta;
},{passive:true});

// Tailored to prints 12 and 13. The red thread is pinned to the two hands,
// and the refraction is masked to the silhouette of the photographed tumbler.
let ritual=null,ritualLoop=0;
function stopRitual(){
 cancelAnimationFrame(ritualLoop);ritualLoop=0;
 if(ritual){ritual.overlay?.remove();ritual.pin?.remove();ritual=null}
}
function prepareRitual(s){
 stopRitual();if(!s||!['12','13'].includes(s.item.id))return;
 const r=ritual={s,id:s.item.id,down:null,start:performance.now(),stamp:performance.now(),last:0,tx:0,ty:0,level:0,px:0,py:0,
  vx:0,vy:0,release:-15000,stroke:0,energy:0,spin:0,waves:[],played:false};
 if(r.id==='12'){
  const pin=document.createElement('i');pin.className='handPin';pin.setAttribute('aria-hidden','true');s.photoWrap.append(pin);r.pin=pin;
 }else{
  const overlay=document.createElement('canvas');overlay.className='glass-optic';overlay.setAttribute('aria-hidden','true');
  overlay.width=810;overlay.height=1215;s.photoWrap.append(overlay);r.overlay=overlay;r.c=overlay.getContext('2d');
 }
 if(!reduced)ritualLoop=requestAnimationFrame(moveRitual);
}
const ell=(c,x,y,rx,ry,a=0,b=Math.PI*2)=>{c.beginPath();c.ellipse(x,y,Math.abs(rx),Math.abs(ry),0,a,b)};
function ribbonLine(c,path,weight,fade,light=false){
 c.save();c.globalAlpha*=fade;c.lineCap='round';c.lineJoin='round';
 c.shadowOffsetX=.4;c.shadowOffsetY=2.5;c.shadowBlur=2.25;c.shadowColor='#601a225e';
 c.lineWidth=weight*1.8;c.strokeStyle=light?'#ab57409a':'#7d2a28b5';c.stroke(path);
 c.shadowColor='transparent';c.lineWidth=weight*1.11;c.strokeStyle=light?'#fc9471':'#cb5048';c.stroke(path);
 c.translate(0,-.38);c.lineWidth=weight*.34;c.strokeStyle='#ffcc9a';c.stroke(path);c.restore();
}
function threadAt(r,now,dt){
 gx.clearRect(0,0,innerWidth,innerHeight);
 const loc=r.pin.getBoundingClientRect(),x=loc.left+.5*loc.width,y=loc.top+.5*loc.height;
 const scale=clamp(r.s.photoWrap.clientWidth/340,.65,1.7);
 const intro=S((now-r.start)/440);
 const age=(now-r.release)*.001;
 const held=r.down!==null;
 const tx=held?r.tx-x:0,ty=held?r.ty-y:0;
 const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;
 for(let j=0;j<n;j++){
  const k=held?1140:151,friction=held?53:10.1;
  r.vx+=((tx-r.px)*k-friction*r.vx)*h;r.px+=r.vx*h;
  r.vy+=((ty-r.py)*k-friction*r.vy)*h;r.py+=r.vy*h;
 }
 let X=r.px,Y=r.py;
 const dist=Math.hypot(X,Y),long=clamp(dist/(scale*125),0,1),wide=clamp(dist/(scale*54),0,1);
 const strength=held?1:1-S((age-.10)/1.5);
 const pulse=1+(!reduced?Math.sin(now*.004)*.060:0);
 const spread=(held?0:S((age-.13)/.52))*(1-S((age-2.8)/1.2));
 gx.save();gx.globalAlpha=intro;gx.translate(x,y);
 const shadowWave=2.1*Math.sin(now*.006);
 if(dist>1){
  // Tangent and normal of the thread define the sag and the orientation of its brass tip.
  const a=Math.atan2(Y,X),sag=Math.min(63*scale,dist*.52)*(1-.64*long);
  const bow=clamp((-r.vx*.027+r.vy*.018),-28,28);
  const str=new Path2D();str.moveTo(0,0);
  str.bezierCurveTo(X*.12+bow,Y*.32+sag,X*.76-bow*.34,Y*.65+sag+shadowWave,X,Y);
  ribbonLine(gx,str,1.68*scale,strength);
  for(let i=0;i<3;i++){
   const f=(now*.00074+i*.33)%1,q=1-f,dx=3*q*q*f*(X*.12+bow)+3*q*f*f*(X*.76-bow*.34)+f*f*f*X,
    dy=3*q*q*f*(Y*.32+sag)+3*q*f*f*(Y*.65+sag+shadowWave)+f*f*f*Y;
   flash(gx,dx,dy,scale*(4+i*2),.27,wide*strength*Math.sin(f*3.14))
  }
  gx.save();gx.translate(X,Y);gx.rotate(a);gx.globalAlpha*=wide;
  const metal=gx.createLinearGradient(0,-2*scale,0,2*scale);metal.addColorStop(0,'#aa7645');metal.addColorStop(.46,'#fff6c7');metal.addColorStop(1,'#91643d');
  gx.fillStyle=metal;gx.beginPath();gx.roundRect(-scale*10,-2.03*scale,scale*11,4.06*scale,1.13*scale);gx.fill();gx.restore();
 }
 const loop=.40+.86*spread-.21*wide;
 gx.scale(scale*pulse,scale*pulse);gx.rotate(-.21+.024*shadowWave);
 for(const side of [1,-1]){
  const bow=new Path2D();bow.moveTo(0,0);
  bow.bezierCurveTo(side*7*loop,-18*loop,side*29*loop,-17*loop,side*21*loop,-6*loop);
  bow.bezierCurveTo(side*17*loop,.4,side*4*loop,2.2,0,0);
  ribbonLine(gx,bow,1.04+.45*spread,.98,side<0);
  const tail=new Path2D();tail.moveTo(0,0);
  const drop=scale*(9+31*spread);
  tail.bezierCurveTo(side*1.7,drop*.32,side*15*loop,drop*.60,side*(11*loop+shadowWave),drop);
  ribbonLine(gx,tail,1.19,(1-.91*wide),side>0)
 }
 gx.fillStyle='#ffd4a2';circle(gx,0,0,1.7);gx.fill();flash(gx,-1,-1,6+7*spread,.14,.52+.25*Math.cos(now*.008));gx.restore();
 if(!held&&age<.2&&Math.abs(r.vx)+Math.abs(r.vy)>90)r.snap=true;
 if(!held&&r.snap&&age>.23&&!r.played){r.played=true;tone('shimmer',.27,1.09)}
}
function glassAt(r,now,dt){
 const im=r.s.image,c=r.c,W=810,H=1215;
 c.clearRect(0,0,W,H);
 const age=(now-r.start)/1000,held=r.down!==null;
 const drift=Math.sin(age*2.35)*.42,alive=r.energy;
 const cue=.54*S((age-.4)/.68)*(1-S((age-3.6)/.9));
 r.spin+=(r.tx-r.spin)*(1-Math.exp(-dt*13));r.energy*=Math.exp(-dt*(held?.65:1.94));
 const u=r.spin;
 const cx=W*.604,cy=H*.493,rx=W*.252,ry=H*.0355;
 const angle=held?u:Math.PI*1.34+drift+Math.sin(age*.92)*.73;
 r.waves=r.waves.filter(p=>now-p.born<1290);
 // Re-sample actual photograph inside a curved mask. The rim stays rigid.
 if(alive>.01&&im.naturalWidth&&im.complete&&!reduced){
  c.save();c.beginPath();c.moveTo(.354*W,.491*H);
  c.bezierCurveTo(.307*W,.618*H,.322*W,.788*H,.428*W,.806*H);
  c.quadraticCurveTo(.635*W,.84*H,.832*W,.778*H);
  c.bezierCurveTo(.906*W,.73*H,.908*W,.532*H,.85*W,.488*H);c.closePath();c.clip();
  c.globalAlpha=.73*clamp(alive*2.8,0,1);const iw=im.naturalWidth,ih=im.naturalHeight;
  for(let k=0;k<96;k++){
   const v=k/96,sy=.491+v*.351,stretch=Math.sin(v*Math.PI);
   const wave=Math.sin(v*11.8-age*11.6+u)*.7+.39*Math.sin(v*19.73-age*7.5);
   const off=wave*stretch*alive*23;
   c.drawImage(im,.29*iw,sy*ih+.61*off,.665*iw,ih*.351/96+1,.29*W+off,sy*H,.665*W,H*.351/96+1);
  }
  c.restore()
 }
 c.save();c.globalCompositeOperation='screen';
 // Window light focuses through the tumbler onto the table.
 const sx=cx+Math.cos(angle)*157,sy=cy+Math.sin(angle)*ry;
 if(alive>.014){
  c.save();c.translate(cx,H*.818);c.rotate(.12+Math.sin(u)*.31);
  c.scale(1,.48);
  const g=c.createRadialGradient(0,0,0,0,0,305);g.addColorStop(0,'#fff9dc21');g.addColorStop(.51,'#ffb75c38');g.addColorStop(.72,'#ffba624d');g.addColorStop(.88,'#ffc86b11');g.addColorStop(1,'#fff1ce00');
  c.globalAlpha=alive*.7;c.fillStyle=g;c.fillRect(-305,-305,610,610);c.restore();
  for(let j=0;j<9;j++){
   const d=(j-4)/5,target=cx+Math.cos(u+age*2.3+j*.29)*259;
   const line=c.createLinearGradient(sx,sy,target,H*.86);
   line.addColorStop(0,'#fbead200');line.addColorStop(.42,'#ffebbbe6');line.addColorStop(.85,'#ffe09077');line.addColorStop(1,'#f9c78400');
   c.globalAlpha=.096*alive;c.beginPath();c.moveTo(sx+d*28,sy+4);c.quadraticCurveTo(cx+d*60,cy+128,target+d*112,H*.91);
   c.lineWidth=12+j;c.strokeStyle=line;c.stroke()
  }
 }
 for(const p of r.waves){
  const t=clamp((now-p.born)/1270,0,1);
  for(let i=0;i<3;i++){
   const f=t*1.38-.10*i;if(f<0||f>=1)continue;
   c.globalAlpha=(1-f)*.94;c.strokeStyle=i===1?'#b7eeff':'#ffe1af';c.lineWidth=2.9-1.5*f;
   const scale=.59+.46*f+.015*Math.sin(f*9);
   ell(c,cx,cy+H*.269*f,rx*scale,ry*(.5+f));c.stroke()
  }
 }
 const power=clamp(cue+alive*(.75+.15*Math.cos(age*16)),0,1);
 const glow=c.createRadialGradient(sx,sy,0,sx,sy,148);glow.addColorStop(0,'#fff8e5');glow.addColorStop(.16,'#ffdd8dc9');glow.addColorStop(.67,'#ffb2532d');glow.addColorStop(1,'#ffa04500');
 c.globalAlpha=power;c.fillStyle=glow;c.fillRect(sx-155,sy-155,310,310);
 ell(c,cx,cy,rx,ry,angle-.93,angle+.91);c.lineCap='round';c.lineWidth=3.5;c.strokeStyle='#fff4d2';c.stroke();
 flash(c,sx,sy,21+31*power,.16+u*.21,power);
 flash(c,cx-Math.cos(angle)*rx*.75,H*.779,36,.8,power*.59);
 c.restore();
}
function moveRitual(now){
 ritualLoop=0;const r=ritual;if(!r||viewer.hidden||!profile.hidden)return;
 const dt=clamp((now-r.stamp)*.001,.001,.055);r.stamp=now;
 if(r.id==='12')threadAt(r,now,dt);else glassAt(r,now,dt);
 if(r.id==='12'||r.down!==null||r.waves.length||r.energy>.008||now-r.start<4700)ritualLoop=requestAnimationFrame(moveRitual);
 else if(r.c)r.c.clearRect(0,0,810,1215);
}
function guideRitual(e){
 const r=ritual;if(!r||e.isPrimary===false)return;
 const rect=r.s.photoWrap.getBoundingClientRect(),u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
 const now=performance.now(),down=e.type==='pointerdown',move=e.type==='pointermove';
 if(down){
  if(u<0||u>1||v<0||v>1)return;
  r.down=e.pointerId;r.stroke=0;r.x=e.clientX;r.y=e.clientY;r.snap=r.played=false;
  if(r.id==='12'){
   tone('silk',.38,1.28);art.dataset.scene='thread';r.release=-10000;
  }else{
   tone('glass',.65,clamp(.876+u*.26,.90,1.08));art.dataset.scene='crystal';r.energy=1;
   r.waves.push({born:now});
  }
 }
 if(r.down!==e.pointerId)return;
 if(down||move){
  if(r.id==='12'){r.tx=e.clientX;r.ty=e.clientY}
  else{
   const dx=e.clientX-r.x,dy=e.clientY-r.y;
   r.stroke+=Math.hypot(dx,dy);
   if(r.stroke>21&&!r.played){r.played=true;tone('rim',.42,.97)}
   r.energy=clamp(r.energy+Math.hypot(dx,dy)/76,.49,1.3);
   r.tx=Math.atan2((v-.495)*3.7,u-.604);r.x=e.clientX;r.y=e.clientY;
   if(r.stroke>70&&now-r.last>230){r.waves.push({born:now});r.last=now;r.stroke=0}
  }
 }else{
  r.down=null;r.release=now;
  if(r.id==='12'){r.snap=true;tone('silk',.28,.98)}else if(r.played)tone('water',.27,1.17)
 }
 if(!ritualLoop&&!reduced)ritualLoop=requestAnimationFrame(moveRitual);
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])large.addEventListener(type,guideRitual,{passive:true});

$('#replay').onclick=reset;reset();
if(!reduced&&!cloudStage)cloudStage=makeAurora(skyLayer)||(()=>false);
function prepareLanding(){
 if(innerWidth>=701||opened||tearState||dial)return;
 dial=makeDial(dialView);if(!dial)return;
 const width=innerWidth,height=innerHeight;
 const items=[-1,1].map(d=>({i:(START_CARD+d+cards.length)%cards.length,d,alpha:1}));
 dial.redraw(width,height,Math.min(width*.612,height*.432),items,0);
 dialView.hidden=true
}
prepareLanding();
queueFull(cards[START_CARD]);
// Keep the legacy DOM fallback completely concealed until the WebGL mesh has
// had time to submit its first textured frame; on unsupported WebGL, the
// fallback is shown once and remains stable. No loading UI is needed.
requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
 document.documentElement.removeAttribute('data-site-boot');startAuto();tryMusic();
})));
