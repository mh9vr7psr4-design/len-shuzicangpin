// A closed, subdivided foil pouch, rendered from actual front/back/edge geometry.
// No screenshot planes: normals follow the pillow displacement and crimp coordinates.
export function makePackMesh(canvas, state) {
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,depth:true});if(!gl)return null;
 const vs=`
 attribute vec3 aPos;attribute vec3 aNormal;attribute vec2 aUv;attribute float aSurface;
 uniform float uYaw,uPitch,uRoll,uRip,uAge,uStrip,uAspect,uTime;uniform vec4 uTouch;
 varying vec3 vPos,vNormal;varying vec2 vUv;varying float vSurface,vAlpha;
 vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
 vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
 vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
 void main(){
  vec3 p=aPos,n=aNormal;float front=sign(p.z);
  float tearU=aSurface>4.5?0.:aUv.x;
  float tear=smoothstep(tearU-.012,tearU+.012,uRip)*smoothstep(0.,.035,uRip);
  float age=max(0.,uAge),opened=smoothstep(.08,.20,age),rollOpen=smoothstep(.20,.35,age);
  float alpha=1.;
  if(uStrip<.5){
    // Unweld the top, keep side corners pinned, and roll opposite free lips outward.
    float lip=smoothstep(.79,.94,aUv.y),across=pow(max(0.,sin(aUv.x*3.14159)),.52);
    float stress=tear*uRip*(1.-opened)*lip;
    vec2 offset=(aUv-uTouch.xy)*vec2(1.,1.51);
    float dist=length(offset),area=exp(-dot(offset,offset)*42.);
    float room=min(1.,sin(aUv.x*3.14159)*3.)*min(1.,max(0.,.9425-aUv.y)*14.)*smoothstep(.05,.19,aUv.y);
    float depth=room*uTouch.z*area;
    p.z-=front*.112*depth;
    n.xy-=offset*depth*6.4;
    float wave=sin(dist*44.-uTime*11.)*exp(-5.1*dist)*room*uTouch.z;
    p.z+=front*wave*.015;
    n.xy+=offset*wave*.49;
    float fold=exp(-abs(uRip-aUv.x)*12.)*smoothstep(.01,.08,uRip)*(1.-opened);
    p.y+=fold*lip*.066;p.x+=fold*lip*.036;p.z+=front*fold*lip*.076;
    n.x+=fold*lip*.29;
    p.z+=front*stress*.026*sin(aUv.x*46.+uRip*8.);
    p.x+=uTouch.w*.031*(aUv.y-.5);
    p.x*=1.+.028*stress;
    p.z+=front*(stress*.028+across*lip*(opened*.105+rollOpen*.115));
    p.y-=lip*across*(opened*.031+rollOpen*.153);
    n=rx(n,-front*lip*across*(opened*.32+rollOpen*.91));
    p.x+=stress*.025*sin(aUv.x*9.);
    if(uAge>=0.){
      float q=smoothstep(.60,1.0,age);
      p=rz(p,-q*.37);n=rz(n,-q*.37);p.y-=q*1.08;p.x+=q*.30;alpha=1.-q;
      p.y+=.144*sin(smoothstep(0.,.60,age)*3.14159);
      p.x*=1.-.132*sin(smoothstep(0.,.38,age)*3.14159);
    }
  }else if(uStrip<1.5){
    // The removed portion continues as a curling ribbon on the overlay.
    if(aSurface>4.5){
     float tip=pow(1.-aUv.x,1.8);
     float beckon=pow(max(0.,sin(1.52*uTime)),7.)*.044;
     p.z+=tip*(.012+beckon+.045*uTouch.z);
     p.y+=tip*(beckon+.011);
    }else if(uRip>.001){
     float fold=exp(-abs(uRip-aUv.x)*12.)*smoothstep(.003,.055,uRip);
     p.y+=fold*.067;p.x+=fold*.035;p.z+=front*fold*.076;
     n.x+=fold*.31;
    }
  }else{
    // Actual thin stacked card edges sit inside the pouch; DOM cards take over at .35s.
    alpha=smoothstep(.15,.27,age)*(1.-smoothstep(.53,.65,age));
    p.y+=smoothstep(.31,.60,age)*.48*(.97+.08*aUv.x);
  }
  p=rz(rx(ry(p,uYaw),uPitch),uRoll);n=rz(rx(ry(n,uYaw),uPitch),uRoll);
  if(uAge<0.)p.y+=.016*sin(uTime*1.41);
  vPos=p;vNormal=normalize(n);vUv=aUv;vSurface=aSurface;vAlpha=alpha;
  float k=4.1/(4.1-p.z);
  gl_Position=vec4(p.x*.64/uAspect*k,p.y*.64*k,-p.z*.22,1.);
 }`;
 const fs=`
 precision highp float;
 uniform sampler2D uFront,uBack,uPhoto;
 uniform float uStrip,uRip,uTime;
 uniform vec4 uTouch;
 varying vec3 vPos,vNormal;
 varying vec2 vUv;
 varying float vSurface,vAlpha;
 float hash(vec2 p){vec3 x=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));x+=dot(x,x.yzx+33.33);return fract((x.x+x.y)*x.z);}
 float sat(float v){return clamp(v,0.,1.);}
 float bump(float x,float w){float q=x/w;return exp(-q*q);}
 float section(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));
 }
 float box(vec2 p,vec2 b,float rad){
  vec2 d=abs(p)-b+rad;return min(max(d.x,d.y),0.)+length(max(d,0.))-rad;
 }
 vec3 paper=vec3(.996,.987,.960);
 vec3 navy=vec3(.140,.159,.207);
 vec3 pearl(vec3 N,vec3 R){
  float nl=dot(N,normalize(vec3(-.45,.49,1.24)));
  float dx=R.x-.172*R.y;
  float wash=.37*R.y-.15*R.x;
  float key=bump(dx+.61,.33)*(.58+.42*bump(R.y-.25,.82));
  float rim=bump(dx-.84,.21);
  float wrap=bump(R.y-.8,.24);
  float recess=bump(dx-.56,.32);
  vec3 c=vec3(.63,.728,.897)+vec3(.295,.257,.184)*(nl-.824)+.047*wash;
  c-=vec3(.085,.08,.067)*recess;
  c+=vec3(.14,.126,.094)*key+vec3(.115,.115,.097)*rim+vec3(.085,.075,.057)*wrap;
  c+=vec3(.058,.058,.061)*bump(dx+.170,.147)*bump(R.y-.48,.55);
  c+=vec3(.072,.079,.097)*bump(dx+.66,.06)*bump(R.y-.2,.67);
  c+=.023*bump(R.y+.8,.24);
  return c;
 }
 vec3 silver(vec3 n,vec2 p){
  float k=n.x*2.7+n.y*1.37+p.x*.84+p.y*.21;
  float l=bump(k-.63,.22)-1.22*bump(k-.114,.22)+.52*bump(k-1.53,.28);
  return mix(vec3(.92,.936,.953),vec3(.98,.975,.955),sat(p.x-.16))+l*.084;
 }
 void main(){
  if(vAlpha<.009)discard;
  if(uStrip>.5&&uStrip<1.5&&uRip>.004&&(vSurface>4.5||vUv.x<uRip))discard;
  vec2 uv=vUv;
  float g=hash(floor(uv*vec2(690.,1040.)))-.5;
  float seam=step(uv.y,.054)+step(.9425,uv.y);
  vec3 N=normalize(vNormal);
  float groove=sin(uv.x*301.5929);
  float sdist=min(uv.y,1.-uv.y);
  float foil=sin(uv.x*124.5+uv.y*5.9)+.56*sin(uv.x*76.-uv.y*8.9);
  vec3 tangent=normalize(cross(abs(N.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.),N));
  N=normalize(N+tangent*(.014*g+seam*.067*groove+.004*foil)+vec3(0.,.003*sin(uv.x*659.),0.));
  vec3 V=normalize(vec3(0.,0.,4.1)-vPos);
  vec3 R=reflect(-V,N);
  float fres=pow(clamp(1.-dot(V,N),0.,1.),3.);
  vec3 col=pearl(N,R)+.066*fres;
  float pressure=bump(sdist-.050,.0025)+.57*bump(sdist-.056,.0018);
  if(seam>.5)col=col*(.965+.078*groove)+vec3(.042,.046,.058)*cos(uv.x*301.5929);
  col+=.106*pressure-.053*bump(sdist-.058,.004);
  if(uStrip>1.5)col=mix(vec3(.966,.938,.862),vec3(.62,.64,.69),step(.45,fract(uv.y*18.)))+.08*R.y;
  else if(vSurface>2.9&&vSurface<3.9)col=vec3(.22,.27,.40)+.14*R.y+.04*fres;
  if(vSurface<1.5&&uStrip<.5){
    bool b=vSurface>.5;
    vec2 coord=b?vec2(1.-uv.x,uv.y):uv;
    vec4 ink=b?texture2D(uBack,coord):texture2D(uFront,coord);
    vec3 metal=silver(N,coord);
    vec2 emboss=coord+vec2(.0022,.0026);
    float bevel=b?texture2D(uBack,emboss).a:texture2D(uFront,emboss).a;
    col-=.078*bevel;
    if(b){
      // Dark, slightly reflective ink. This is the only print on the back.
      metal=ink.rgb+.026*R.y+.048*bump(R.x+.47,.24);
      col+=.078*bevel;
    }else{
      // The upper fold lifts, exposing the actual cloud photograph beneath a perforated edge.
      float flap=smoothstep(.001,.095,uv.x)*(1.-smoothstep(.07,.365,uv.x));
      float wide=smoothstep(.0,.09,uRip)*(1.-smoothstep(uRip-.055,uRip+.02,uv.x));
      float bottom=.942-.048*flap-.051*wide*pow(max(0.,sin(uv.x*3.14159)),.62);
      float d=uv.y-bottom;
      col+=.080*bump(d+.008,.007)*flap-.111*bump(d+.001,.003)*flap;
      if(d>-.003 && (flap+.99*wide)>.021){
        vec2 sky=vec2(.731+uv.x*.47+.009*sin(uTime*.72)+R.x*.032,.574+(uv.y-.905)*3.18+R.y*.017);
        sky.x=mix(sky.x,.68+.235*uv.x,smoothstep(.2,.41,uv.x));
        vec3 inside=texture2D(uPhoto,clamp(sky,.01,.986)).rgb;
        float perforation=box(vec2(fract(uv.x*25.)-.5,(uv.y-.933)*28.),vec2(.219,.136),.035);
        vec3 rail=mix(navy,paper,1.-smoothstep(-.044,.06,perforation));
        inside=mix(inside,rail,smoothstep(.925,.928,uv.y));
        inside*=1.-.28*bump(d,.007);
        col=mix(col,inside,smoothstep(-.002,.002,d));
      }
    }
    col=mix(col,metal,ink.a);
  }
  if(vSurface>1.5&&vSurface<2.9&&uStrip<1.5)col*=.88+fres*.12;
  if(vSurface>4.5){
    vec2 p=vec2(uv.x*2.85,uv.y);
    col=mix(vec3(.893,.474,.410),vec3(1.,.723,.642),.28+.53*bump(p.x-.34,.44)+.17*R.y);
    col+=.070*pow(1.-uv.y,6.)+.22*pow(uv.y,12.);
    col+=.074*smoothstep(2.15,2.42,p.x)*cos(p.x*54.);
    float line=section(p,vec2(.57,.5),vec2(1.97,.5));
    line=min(line,section(vec2(p.x,abs(p.y-.5)),vec2(1.63,.25),vec2(1.98,.0)));
    col=mix(col,paper,1.-smoothstep(.031,.077,line));
  }
  col+=.031*g;
  gl_FragColor=vec4(col,vAlpha);
 }
`;
 function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 let program=gl.createProgram();try{gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))}catch(e){console.warn('Pack mesh fallback',e);return null}gl.useProgram(program);
 const loc={};for(let n of ['aPos','aNormal','aUv','aSurface'])loc[n]=gl.getAttribLocation(program,n);for(let n of ['uYaw','uPitch','uRoll','uRip','uAge','uStrip','uAspect','uTime','uFront','uBack','uPhoto','uTouch'])loc[n]=gl.getUniformLocation(program,n);
 function patch(ystart,yend,strip=false){let U=144,V=strip?12:100,verts=[],idx=[];
  function pos(u,v,back){u=Math.max(0,Math.min(1,u));v=Math.max(0,Math.min(1,v));let y=ystart+(yend-ystart)*v,g=(y+1)/2;
   // Rounded planform corners and a soft, inflated central pocket; welded edges remain narrow.
   const radius=.029, inset=Math.min(y+1,1-y),corner=inset<radius?radius-Math.sqrt(Math.max(0,radius*radius-(radius-inset)**2)):0;
   let x=(2*u-1)*(.67-corner);
   // Fine die-cut sawtooth geometry at the outer two heat-sealed edges.
   let tooth=1-Math.abs(2*((u*24)%1)-1),seamT=Math.min(1,strip?v*2.8:(1-v-.94)*17);
   if(strip)y-=.018*tooth*Math.pow(Math.max(0,seamT),2);
   else y+=.018*tooth*Math.pow(Math.max(0,seamT),2);
   const su=Math.sin(Math.PI*u),sv=Math.sin(Math.PI*v),pulse=Math.pow(Math.max(0,su*sv),.44);
   const seam=.010,edge=1-pulse,nearSeal=Math.max(0,1-Math.min(g,1-g)/.08);
   const envelope=Math.pow(Math.max(0,su*sv),.48);
   const tension=envelope*Math.pow(edge,1.8);
   const wave=tension*(.007*Math.sin(u*25+v*14)+.003*Math.sin(u*48-v*21));
   // Tiny short gathered folds terminate at the welds, leaving the face unbroken.
   const softFold=(uc,vc,tilt,amp)=>amp*envelope*Math.exp(-Math.pow((u-uc-(v-vc)*tilt)/.023,2)-Math.pow((v-vc)/.071,2));
   const cornerFolds=softFold(.12,.14,.38,.009)-softFold(.84,.18,-.35,.005)+softFold(.87,.86,.32,.007)-softFold(.16,.85,-.22,.005);
   const fromEdge=Math.min(v,1-v),veer=u+fromEdge*(.5-u)*.88;
   const gathers=Math.exp(-fromEdge*10.8)*envelope*(.014*Math.sin(veer*89+Math.sin(veer*21))+.0068*Math.cos(veer*127.4));
   const folds=.74*softFold(.077,.21,.12,.023)-softFold(.905,.75,-.22,.018)+softFold(.812,.87,.26,.019)-softFold(.19,.88,-.45,.017);
   const foil=seam+.0022*Math.sin(u*301.5929)*Math.sin(Math.PI*v);
   let z=strip?foil:seam+(back?.240:.284)*pulse+wave+cornerFolds+gathers+folds;
   if(!strip&&g<.055){
    const crimp=seam+.0022*Math.sin(u*301.5929)*Math.sin(Math.PI*g/.055);
    const ramp=Math.min(1,Math.max(0,(g-.035)/.020));const blend=ramp*ramp*(3-2*ramp);
    z=crimp*(1-blend)+z*blend;
   }
   return[x,y,back?-z:z];
  }
  function norm(u,v,back){let e=.0008,l=pos(u-e,v,back),r=pos(u+e,v,back),a=pos(u,v-e,back),b=pos(u,v+e,back),x=r.map((q,i)=>q-l[i]),y=b.map((q,i)=>q-a[i]),n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],m=Math.hypot(...n)||1;return n.map(q=>q/m*(back?-1:1))}
  function append(p,n,u,v,face){verts.push(...p,...n,u,(ystart+(yend-ystart)*v+1)/2,face);return verts.length/9-1}
  for(let back=0;back<2;back++){let base=verts.length/9;for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){let u=i/U,v=j/V;append(pos(u,v,!!back),norm(u,v,!!back),u,v,back)}
   for(let j=0;j<V;j++)for(let i=0;i<U;i++){let a=base+j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;idx.push(a,b,c,b,d,c)}}
  if(!strip){
   for(let back=0;back<2;back++){
    const sign=back?-1:1,base=verts.length/9,L=12;
    for(let j=0;j<=L;j++)for(let i=0;i<=U;i++){
      let u=i/U,v=.80+.20*j/L,p=pos(u,v,!!back),n=norm(u,v,!!back).map(x=>-x);
      p[2]-=sign*.006;
      append(p,n,u,v,3);
    }
    for(let j=0;j<L;j++)for(let i=0;i<U;i++){let a=base+j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;idx.push(a,b,c,b,d,c)}
    const rimBase=verts.length/9;
    for(let i=0;i<=U;i++){const u=i/U,p=pos(u,1,!!back),q=p.slice();q[2]-=sign*.006;append(p,[0,1,0],u,1,3);append(q,[0,1,0],u,1,3);}
    for(let i=0;i<U;i++){let a=rimBase+i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
   }
  }
  // Each face is joined with a round-welded lip rather than a hard rectangular extrusion.
  // UVs are still shared by the two original face meshes and the crimp stays sealed.
  for(let side=0;side<4;side++){if(!strip&&side===3)continue;
   const count=side<2?V:U,segments=6,base=verts.length/9;
   const uv=k=>side===0?[0,k/count]:side===1?[1,k/count]:side===2?[k/count,0]:[k/count,1];
   const outward=side===0?[-1,0,0]:side===1?[1,0,0]:side===2?[0,-1,0]:[0,1,0];
   for(let k=0;k<=count;k++){
    const q=uv(k),fp=pos(...q,false),bp=pos(...q,true),fn=norm(...q,false),bn=norm(...q,true);
    // A welded edge is thinner than the pouch's central air cavity, and curved through thickness.
    for(let r=0;r<=segments;r++){
     const theta=r/segments*Math.PI,t=(1-Math.cos(theta))*.5,mid=Math.sin(theta);
     const extra=(strip?.0035:.006)*mid*Math.sin(Math.PI*k/count);
     const posi=fp.map((v,i)=>v+(bp[i]-v)*t+outward[i]*extra);
     let faceN=(r<=segments/2?fn:bn);
     const weight=Math.pow(mid,.6);
     let normal=faceN.map((v,i)=>v*(1-weight)+outward[i]*weight),l=Math.hypot(...normal)||1;
     append(posi,normal.map(v=>v/l),...q,2);
    }
   }
   for(let k=0;k<count;k++)for(let r=0;r<segments;r++){
    const a=base+k*(segments+1)+r,b=a+1,c=a+segments+1,d=c+1;
    idx.push(a,b,c,b,d,c);
   }
  }
  if(strip){
   // The folded pull tab lives in the same mesh as the seal. Its root overlaps
   // the crimp, so it follows the same perspective, yaw and tear trajectory.
   const root=verts.length/9,cols=18,rows=14;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    let u=i/cols,v=j/rows,lift=(1-u)**2;
    let corner=Math.max(0,Math.abs(v-.5)-.27)/.23;
    let x=-.958+.315*u+.022*(1-Math.sqrt(Math.max(0,1-corner*corner)))*(1-u);
    let y=.942+.108*(v-.5)+lift*.022,z=.012+lift*.065+.004*Math.sin(3.14159*v);
    verts.push(x,y,z,.494*(1-u),-.14*Math.cos(3.14159*v),1,u,v,5);
   }
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=root+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;idx.push(a,b,c,b,d,c)
   }
  }
  let vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);return{vb,ib,count:idx.length,vertices:verts.length/9};
 }
 const body=patch(-1,.885),strip=patch(.885,1,true);
 function stackGeometry(){
  const v=[],idx=[];
  function quad(a,b,c,d,n,uvy){let k=v.length/9;for(let p of [a,b,c,d])v.push(...p,...n,(p[0]+.57)/1.14,uvy,4);idx.push(k,k+1,k+2,k,k+2,k+3)}
  for(let i=0;i<10;i++){const z=-.092+i*.019,zz=z+.012,y=.70+i*.004,b=-.72,x=.54;
    quad([-x,b,zz],[x,b,zz],[x,y,zz],[-x,y,zz],[0,0,1],i/10);
    quad([-x,y,z],[x,y,z],[x,y,zz],[-x,y,zz],[0,1,0],i/10+.01);
    quad([x,b,z],[x,b,zz],[x,y,zz],[x,y,z],[1,0,0],i/10);
    quad([-x,b,z],[-x,b,zz],[-x,y,zz],[-x,y,z],[-1,0,0],i/10);
  }
  const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);return {vb,ib,count:idx.length,vertices:v.length/9}
 }
 const stack=stackGeometry();

 function tex(){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
 const front=tex(),back=tex(),photo=tex(),logo=new Image(),clouds=new Image();
 const url=path=>globalThis.lenURL?globalThis.lenURL(path):path;
 function upload(src,texUnit,mips=false){
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texUnit);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  if(mips){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 }
 logo.onload=()=>{
  const c=document.createElement('canvas');c.width=1024;c.height=2048;
  const x=c.getContext('2d'),w=526,h=w*logo.height/logo.width*4/3;
  x.drawImage(logo,(1024-w)/2,1026-h*.5,w,h);upload(c,front,true);
  canvas.dataset.mark='ready';
 };
 const imprint=new Image();
 imprint.onload=()=>{
  const c=document.createElement('canvas');c.width=1024;c.height=2048;
  const x=c.getContext('2d'),w=876,h=w*imprint.height/imprint.width*4/3;
  x.drawImage(imprint,(1024-w)/2,1026-h*.5,w,h);upload(c,back,true);canvas.dataset.imprint='ready'
 };
 imprint.src=url('assets/len-imprint.png');
 clouds.onload=()=>{upload(clouds,photo);canvas.dataset.cloud='ready'};
 logo.src=url('assets/len-brand.webp');clouds.src=url('assets/16-photo.webp');
 // Closed mesh: render the nearest fragment once with straight alpha. Standard blending
 // doubles the opacity/color of overlapping faces during peel and leaves ghost silhouettes.
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);
 let renderedAt=-100,quietPose='';
 function render(t){let s=state();
  // A held foil is still moving. Only its stationary packet may be reused.
  const pose=s.visible&&s.quiet&&s.age<0&&s.rip>0&&!s.paused?
   [s.yaw,s.pitch,s.rip,s.shake,s.u,s.v,s.depth,s.flex,canvas.clientWidth,canvas.clientHeight,devicePixelRatio].join('/'):'';
  if(pose&&pose===quietPose&&t-renderedAt<195){frame=requestAnimationFrame(render);return}
  quietPose=pose;
  if(s.visible&&(s.paused||(s.still&&t-renderedAt<(s.quiet?200:32)))){frame=requestAnimationFrame(render);return}
  renderedAt=t;if(!s.visible){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);frame=0;return}let dpr=Math.min(2.45,Math.max(1.35,devicePixelRatio||1)),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  gl.uniform1f(loc.uYaw,(s.yaw-2.35+(s.quiet?0:1.15*Math.sin(t*.00081)))*Math.PI/180);gl.uniform1f(loc.uPitch,(s.pitch+1.3)*Math.PI/180);gl.uniform1f(loc.uRoll,(-1.62+(s.shake||0))*Math.PI/180);gl.uniform1f(loc.uRip,s.rip);gl.uniform1f(loc.uAge,s.age);gl.uniform1f(loc.uAspect,w/h);gl.uniform1f(loc.uTime,s.quiet?0:t/1000);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);gl.uniform1i(loc.uFront,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back);gl.uniform1i(loc.uBack,1);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,photo);gl.uniform1i(loc.uPhoto,2);
  gl.uniform4f(loc.uTouch,s.u??.50,s.v??.5,s.depth||0,s.flex||0);
  for(const [group,kind] of [[body,0],[strip,1],[stack,2]]){if(kind===2&&s.age<0)continue;gl.uniform1f(loc.uStrip,kind);gl.bindBuffer(gl.ARRAY_BUFFER,group.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,group.ib);for(const [name,size,off] of [['aPos',3,0],['aNormal',3,12],['aUv',2,24],['aSurface',1,32]]){let i=loc[name];if(i>=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,off)}}gl.drawElements(gl.TRIANGLES,group.count,gl.UNSIGNED_SHORT,0)}
  frame=requestAnimationFrame(render);
 }
 let frame=0;canvas.parentElement.classList.add('mesh-ready');canvas.dataset.vertices=String(body.vertices+strip.vertices+stack.vertices);canvas.dataset.triangles=String((body.count+strip.count+stack.count)/3);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.parentElement.classList.remove('mesh-ready');cancelAnimationFrame(frame);frame=0});
 return{start(){if(!frame)frame=requestAnimationFrame(render)},stop(){if(frame)cancelAnimationFrame(frame);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);frame=0},vertices:body.vertices+strip.vertices+stack.vertices};
}
