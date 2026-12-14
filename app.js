'use strict';
const $=id=>document.getElementById(id);
const view=$('view'), vctx=null;
/* ---------- WebGL pipeline ---------- */
const VS='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;varying vec2 uv;uniform sampler2D t;
uniform vec4 crop;uniform vec2 px;uniform vec3 gain;uniform vec2 bw;
uniform float gam,ex,con,sat,shp,den,hdr,mir,vib,clar,zm,hl,look,bar,tm;uniform vec4 La,Lb;uniform vec3 Ls,Lh;uniform vec2 ts,opx,off;
vec2 P0(){vec2 u=vec2(mir>.5?1.-uv.x:uv.x,uv.y);return crop.xy+off+u*crop.zw;}
vec3 S(vec2 o){return texture2D(t,P0()+o).rgb;}
vec3 BC(){vec2 tc=P0()*ts-.5;vec2 f=fract(tc);vec2 i=floor(tc)+.5;
 vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.;vec2 w1=(3.*f*f*f-6.*f*f+4.)/6.;vec2 w2=(-3.*f*f*f+3.*f*f+3.*f+1.)/6.;vec2 w3=f*f*f/6.;
 vec2 g0=w0+w1,g1=w2+w3;vec2 h0=(i-1.+w1/g0)/ts,h1=(i+1.+w3/g1)/ts;
 vec3 c00=texture2D(t,vec2(h0.x,h0.y)).rgb,c10=texture2D(t,vec2(h1.x,h0.y)).rgb,c01=texture2D(t,vec2(h0.x,h1.y)).rgb,c11=texture2D(t,vec2(h1.x,h1.y)).rgb;
 return g0.y*(g0.x*c00+g1.x*c10)+g1.y*(g0.x*c01+g1.x*c11);}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec3 c=zm>1.02?BC():S(vec2(0.));
 vec2 sx=zm>1.02?opx*1.3:px;
 vec3 e=S(vec2(sx.x,0.)),w=S(vec2(-sx.x,0.)),n=S(vec2(0.,sx.y)),s=S(vec2(0.,-sx.y));
 vec3 bl=(c*2.+e+w+n+s)/6.;
 // edge-preserving denoise
 vec3 acc=c;float ws=1.;float sig=.015+.14*den;
 if(den>.01){
  for(int i=0;i<8;i++){
   float a=float(i)*0.7853982;vec2 d=vec2(cos(a),sin(a));
   vec3 q1=S(d*px*1.5);vec3 q2=S(d*px*3.);
   vec3 d1=q1-c,d2=q2-c;
   float w1=exp(-dot(d1,d1)/(sig*sig));float w2=exp(-dot(d2,d2)/(sig*sig))*.7;
   acc+=q1*w1+q2*w2;ws+=w1+w2;
  }
  c=mix(c,acc/ws,min(1.,den*1.3));
 }
 {vec3 dd=c-bl;float w=smoothstep(.008,.05,length(dd));c+=shp*1.5*dd*mix(.25,1.,w);}
 // local tone (shadows lift / highlights hold)
 vec3 wb=(S(vec2(.012,0.))+S(vec2(-.012,0.))+S(vec2(0.,.012))+S(vec2(0.,-.012))+S(vec2(.03,.03))+S(vec2(-.03,-.03))+S(vec2(.03,-.03))+S(vec2(-.03,.03)))/8.;
 float lb=L(wb)*L(vec3(gain))/max(L(vec3(1.)),.001);
 c+=clar*(c-wb)*.6;
 c*=pow(clamp(.5/(L(wb)+.03),.6,3.5),hdr*.55);
 c=c*gain*exp2(ex);
 if(hl>.001){float lm=max(c.r,max(c.g,c.b));float kn=.62;if(lm>kn){float t=lm-kn,r=1.-kn;float nm=kn+r*t/(t+r*(1.-.55*hl));c*=nm/lm;}}
 c=(c-bw.x)/max(bw.y-bw.x,.1);
 c=pow(clamp(c,0.,1.),vec3(gam));
 c=mix(c,c*c*(3.-2.*c),.22);
 c=(c-.5)*(1.+con)+.5;
 float l=L(c);float sp=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,(1.+sat)*(1.+vib*(1.-sp)));

 if(look>.5){float l0=L(c);
  c+=Ls*(1.-l0)*.5+Lh*l0*.5;
  if(abs(Lb.y)>.001){float a=Lb.y,cs=cos(a),sn=sin(a);vec3 y=vec3(.299,.587,.114);float Y=dot(c,y);float I=.596*c.r-.274*c.g-.322*c.b,Q=.211*c.r-.523*c.g+.312*c.b;float I2=I*cs-Q*sn,Q2=I*sn+Q*cs;c=vec3(Y+.956*I2+.621*Q2,Y-.272*I2-.647*Q2,Y-1.106*I2+1.703*Q2);}
  c=mix(c,vec3(L(c)),Lb.x);
  c=mix(vec3(L(c)),c,1.+La.x);
  c=(c-.5)*(1.+La.y)+.5+La.z;
  c=c*(1.-La.w)+La.w*.9;
  if(Lb.w>0.){vec2 q=uv-.5;c*=1.-Lb.w*smoothstep(.25,.85,length(q*vec2(1.,.9)));}
  if(Lb.z>0.){float n=fract(sin(dot(uv*vec2(731.,517.)+tm,vec2(12.9898,78.233)))*43758.5453)-.5;c+=n*Lb.z*(1.-abs(L(c)-.5));}
 }
 if(bar<.999&&abs(uv.y-.5)>bar*.5)c=vec3(0.);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
class Pipe{
 constructor(canvas){
  this.cv=canvas;const gl=this.gl=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
  if(!gl)throw new Error('no webgl');
  const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const pr=this.pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  this.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tex);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  this.u={};for(const n of ['t','crop','px','gain','bw','gam','ex','con','sat','shp','den','hdr','hl','look','bar','tm','La','Lb','Ls','Lh','mir','vib','clar','zm','ts','opx','off'])this.u[n]=gl.getUniformLocation(pr,n);
 }
 draw(src,sw,sh,ow,oh,P){
  const gl=this.gl;if(this.cv.width!==ow)this.cv.width=ow;if(this.cv.height!==oh)this.cv.height=oh;
  gl.viewport(0,0,ow,oh);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);
  const z=Math.max(1,P.zoom||1),u=this.u,f=1/z;
  gl.uniform1i(u.t,0);gl.uniform4f(u.crop,(1-f)/2,(1-f)/2,f,f);{const m=(1-f)/2;gl.uniform2f(u.off,clamp((P.ox||0),-m,m),clamp((P.oy||0),-m,m))}gl.uniform1f(u.zm,z);gl.uniform2f(u.ts,sw,sh);gl.uniform2f(u.opx,f/ow,f/oh);{const rs=Math.min(3,Math.max(1,sw/1280));gl.uniform2f(u.px,rs/sw,rs/sh);}
  gl.uniform3f(u.gain,...P.gain);gl.uniform2f(u.bw,...P.bw);gl.uniform1f(u.gam,P.gam);
  gl.uniform1f(u.ex,P.ex);gl.uniform1f(u.con,P.con);gl.uniform1f(u.sat,P.sat);
  gl.uniform1f(u.shp,P.shp);gl.uniform1f(u.den,P.den);gl.uniform1f(u.hdr,P.hdr);gl.uniform1f(u.hl,P.hl||0);{const k=P.lk;gl.uniform1f(u.look,k?1:0);const q=k||[0,0,0,0,0,0,0,0,0,0,0,0,0,0];gl.uniform4f(u.La,q[0],q[1],q[2],q[3]);gl.uniform4f(u.Lb,q[4],q[5],q[6],q[7]);gl.uniform3f(u.Ls,q[8],q[9],q[10]);gl.uniform3f(u.Lh,q[11],q[12],q[13]);}gl.uniform1f(u.bar,P.bar||1);gl.uniform1f(u.tm,(performance.now()%1000)/10);gl.uniform1f(u.mir,P.mir?1:0);gl.uniform1f(u.vib,P.vib);gl.uniform1f(u.clar,P.clar);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }
}
/* ---------- state ---------- */
const S={mode:'photo',auto:true,facing:'environment',zoom:1,hw:{min:1,max:1,has:false},hwZoom:1,
 ex:0,con:0,sat:0,shp:.6,den:.5,hdr:.4,scene:null,stream:null,track:null,video:document.createElement('video'),
 auto_p:{gain:[1,1,1],bw:[0,1],gam:1},busy:false,rec:null,last:null,stats:{}};
S.video.playsInline=true;S.video.muted=true;
let pipe;
try{pipe=new Pipe(view)}catch(e){showPh('المتصفح ده مش بيدعم WebGL. جرّب كروم.')}
const off=document.createElement('canvas');let pipe2;
const small=document.createElement('canvas');small.width=64;small.height=48;const sctx=small.getContext('2d',{willReadFrequently:true});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function msg(t,ms=1800){const m=$('msg');m.textContent=t;m.classList.add('show');clearTimeout(msg.t);if(ms)msg.t=setTimeout(()=>m.classList.remove('show'),ms)}
/* ---------- save to the device (gallery through the APK bridge, download in a browser) ---------- */
function bridge(){return !!(window.LaqtaApp&&typeof LaqtaApp.save==='function')}
function toB64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{try{res(String(r.result).split(',')[1])}catch(e){rej(e)}};r.onerror=()=>rej(r.error);r.readAsDataURL(blob)})}
async function saveToDevice(blob,name){
 if(bridge()){
  try{const b64=await toB64(blob);LaqtaApp.save(name,b64);return 'gallery'}catch(e){S.stats.saveErr=String(e)}
 }
 try{const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return 'download'}catch(e){S.stats.saveErr=String(e)}
 return null
}
window.__saveRes=(ok,err)=>{try{msg(ok?'اتحفظت في المعرض ✓':('مقدرتش أحفظ: '+(err||'')),ok?1600:4000)}catch(e){}};
document.addEventListener('click',e=>{const a=e.target&&e.target.closest?e.target.closest('a[download]'):null;if(!a)return;const h=a.getAttribute('href')||'';if(!h.startsWith('blob:'))return;if(!bridge())return;e.preventDefault();e.stopPropagation();fetch(h).then(r=>r.blob()).then(b=>saveToDevice(b,a.download))},true);
/* ---------- EXIF orientation: the camera stores the rotation as a tag, the pixels stay sideways ---------- */
function exifOrient(u8){
 try{
  if(u8.length<4||u8[0]!==0xFF||u8[1]!==0xD8)return 1;
  let p=2;
  while(p+3<u8.length){
   if(u8[p]!==0xFF){p++;continue}
   const m=u8[p+1];
   if(m===0xFF){p++;continue}
   if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){p+=2;continue}
   if(m===0xDA||m===0xD9)break;
   const len=(u8[p+2]<<8)|u8[p+3];if(len<2)break;
   const s=p+4;
   if(m===0xE1&&s+6<u8.length&&u8[s]===0x45&&u8[s+1]===0x78&&u8[s+2]===0x69&&u8[s+3]===0x66){
    const t=s+6,le=u8[t]===0x49;
    const r16=o=>le?(u8[o]|(u8[o+1]<<8)):((u8[o]<<8)|u8[o+1]);
    const r32=o=>le?((u8[o]|(u8[o+1]<<8)|(u8[o+2]<<16)|(u8[o+3]<<24))>>>0):((u8[o]<<24)|(u8[o+1]<<16)|(u8[o+2]<<8)|u8[o+3])>>>0;
    if(r16(t+2)!==0x002A)return 1;
    const ifd=t+r32(t+4),n=r16(ifd);
    if(!(n>0&&n<512))return 1;
    for(let i=0;i<n;i++){const e=ifd+2+i*12;if(e+12>u8.length)break;if(r16(e)===0x0112){const v=r16(e+8);return v>=1&&v<=8?v:1}}
    return 1;
   }
   p+=2+len;
  }
 }catch(e){}
 return 1;
}
function applyOrient(src,sw,sh,o){
 o=o|0;if(o<2||o>8)return{canvas:src,sw,sh,rot:o||1};
 const swap=o>=5;
 const c=document.createElement('canvas');c.width=swap?sh:sw;c.height=swap?sw:sh;
 const x=c.getContext('2d');
 switch(o){
  case 2:x.transform(-1,0,0,1,sw,0);break;
  case 3:x.transform(-1,0,0,-1,sw,sh);break;
  case 4:x.transform(1,0,0,-1,0,sh);break;
  case 5:x.transform(0,1,1,0,0,0);break;
  case 6:x.transform(0,1,-1,0,sh,0);break;
  case 7:x.transform(0,-1,-1,0,sh,sw);break;
  case 8:x.transform(0,-1,1,0,0,sw);break;
 }
 x.drawImage(src,0,0);
 return{canvas:c,sw:c.width,sh:c.height,rot:o};
}
function mirrorCanvas(c){const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const x=o.getContext('2d');x.translate(c.width,0);x.scale(-1,1);x.drawImage(c,0,0);return o}
function jpegSize(u8){
 try{
  if(u8[0]!==0xFF||u8[1]!==0xD8)return null;
  let p=2;
  while(p+9<u8.length){
   if(u8[p]!==0xFF){p++;continue}
   const m=u8[p+1];
   if(m===0xFF){p++;continue}
   if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){p+=2;continue}
   if(m===0xDA||m===0xD9)break;
   const len=(u8[p+2]<<8)|u8[p+3];
   if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC){return{h:(u8[p+5]<<8)|u8[p+6],w:(u8[p+7]<<8)|u8[p+8]}}
   if(len<2)break;
   p+=2+len;
  }
 }catch(e){}
 return null;
}
const exifDeg=o=>o===6?90:o===8?270:o===3?180:0;
function thumbSq(src,sw,sh,n){
 const c=document.createElement('canvas');c.width=n;c.height=n;const x=c.getContext('2d',{willReadFrequently:true});
 const m=Math.min(sw,sh);x.drawImage(src,(sw-m)/2,(sh-m)/2,m,m,0,0,n,n);
 const d=x.getImageData(0,0,n,n).data;const g=new Float32Array(n*n);
 for(let i=0,k=0;i<d.length;i+=4,k++)g[k]=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255;
 return g;
}
function ncc(a,b){const n=a.length;let ma=0,mb=0;for(let i=0;i<n;i++){ma+=a[i];mb+=b[i]}ma/=n;mb/=n;
 let sa=0,sb=0,sab=0;for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;sa+=x*x;sb+=y*y;sab+=x*y}
 return sab/Math.sqrt(Math.max(1e-9,sa*sb));
}
function rotCanvas(src,sw,sh,deg){
 const swap=deg%180!==0;const c=document.createElement('canvas');c.width=swap?sh:sw;c.height=swap?sw:sh;
 const x=c.getContext('2d',{willReadFrequently:true});
 if(deg===90)x.transform(0,1,-1,0,sh,0);
 else if(deg===180)x.transform(-1,0,0,-1,sw,sh);
 else if(deg===270)x.transform(0,-1,1,0,0,sw);
 x.drawImage(src,0,0);return c;
}
function bestRot(src,sw,sh){
 const n=20,v=S.video;
 if(!v||!v.videoWidth)return{deg:0,score:0,gap:0};
 const ref=thumbSq(v,v.videoWidth,v.videoHeight,n);
 const sc=[];
 for(const d of [0,90,180,270]){
  const c=rotCanvas(src,sw,sh,d);
  sc.push([d,ncc(thumbSq(c,c.width,c.height,n),ref)]);
 }
 sc.sort((a,b)=>b[1]-a[1]);
 return{deg:sc[0][0],score:sc[0][1],gap:sc[0][1]-sc[1][1],all:sc.map(x=>x[0]+':'+x[1].toFixed(2)).join(' ')};
}
function showPh(t){const p=$('ph');p.textContent=t;p.style.display=t?'flex':'none'}
/* ---------- auto analysis ---------- */
function analyze(data,night){
 const n=data.length/4;let r=0,g=0,b=0,dark=0,bright=0,skin=0,cn=0;const h=new Uint32Array(64);
 for(let p=0,i=0;i<data.length;i+=4,p++){const R=data[i],G=data[i+1],B=data[i+2];r+=R;g+=G;b+=B;const l=(.299*R+.587*G+.114*B)/255;h[Math.min(63,l*64|0)]++;if(l<.1)dark++;if(l>.92)bright++;
  const x=p%64,y=(p/64)|0;if(x>=16&&x<48&&y>=10&&y<38){cn++;if(R>95&&G>40&&B>20&&R>G&&R>B&&R-Math.min(G,B)>15&&Math.abs(R-G)>12&&R<250)skin++}}
 r/=n*255;g/=n*255;b/=n*255;const m=(r+g+b)/3;
 let acc=0,p1=0,p99=1;for(let i=0;i<64;i++){acc+=h[i]/n;if(acc<.01)p1=(i+1)/64;if(acc<.995)p99=(i+1)/64}
 const st={mean:m,p1,p99,dark:dark/n,bright:bright/n,rb:r/Math.max(b,.02),skin:skin/cn};
 const sc=sceneOf(st,night);
 const lim=x=>clamp(x,.7,1.45);const k=(sc==='tungsten'?.55:.85);
 let gain=[lim(m/Math.max(r,.02)),lim(m/Math.max(g,.02)),lim(m/Math.max(b,.02))].map(x=>1+(x-1)*k);
 const bk=clamp(p1*.8,0,night?.14:.1),wh=clamp(p99*1.02,.55,1);
 const mean=clamp(((m*(gain[0]+gain[1]+gain[2])/3)-bk)/(wh-bk),.03,.95);
 const target=night?.42:(sc==='lowlight'?.40:.45);
 const gam=clamp(Math.log(target)/Math.log(mean),night?.4:.6,1.5);
 return{gain,bw:[bk,wh],gam,mean:m,p1,p99,scene:sc,st};
}
const SCENES={
 normal:{n:'عادي',den:.35,shp:.5,hdr:.3,clar:.2,vib:.25,con:.04,sat:.04,ex:0,hl:.3},
 daylight:{n:'نهار ساطع',den:.15,shp:.45,hdr:.5,clar:.12,vib:.28,con:-.02,sat:.02,ex:-.18,hl:1},
 lowlight:{n:'إضاءة ضعيفة',den:.7,shp:.35,hdr:.4,clar:.1,vib:.2,con:.02,sat:0,ex:.15},
 dim:{n:'داخلي خافت',den:.5,shp:.45,hdr:.35,clar:.15,vib:.2,con:.03,sat:.02,ex:.08},
 backlit:{n:'ضوء من الخلف',den:.35,shp:.45,hdr:.8,clar:.25,vib:.25,con:0,sat:.04,ex:.1,hl:.6},
 tungsten:{n:'إضاءة صفراء',den:.4,shp:.45,hdr:.3,clar:.15,vib:.2,con:.04,sat:0,ex:0},
 portrait:{n:'وجوه / بورتريه',den:.5,shp:.3,hdr:.35,clar:.05,vib:.15,con:0,sat:0,ex:.03}
};
function sceneOf(s,night){
 if(night||s.mean<.13)return'lowlight';
 if(s.rb>1.7&&s.mean>.15)return'tungsten';
 if(s.skin>.2&&s.rb<1.7&&s.mean>.15&&s.mean<.75)return'portrait';
 if(s.p99-s.p1>.78&&s.dark>.22&&s.bright>.06)return'backlit';
 if(s.mean>.55&&s.p99>.93)return'daylight';
 if(s.mean<.27)return'dim';
 if(s.rb>1.4)return'tungsten';
 return'normal';
}
function lerpP(a,b,k){return{gain:a.gain.map((x,i)=>x+(b.gain[i]-x)*k),bw:a.bw.map((x,i)=>x+(b.bw[i]-x)*k),gam:a.gam+(b.gam-a.gam)*k}}
const LK={cur:null,cine:false,idx:0};
const DEF={ex:0,con:0,sat:0,shp:.6,den:.5,hdr:.4};
function params(auto,extra={}){
 const on=S.auto;const A=on?auto:{gain:[1,1,1],bw:[0,1],gam:1};
 const night=S.mode==='night';
 const pr=on?(extra.preset||SCENES[auto.scene]||SCENES.normal):{den:0,shp:0,hdr:0,clar:0,vib:0,con:0,sat:0,ex:0};
 const d=k=>on?(S[k]-DEF[k]):S[k];
 return{gain:A.gain,bw:A.bw,gam:A.gam,ex:pr.ex+d('ex'),con:pr.con+d('con'),sat:pr.sat+d('sat'),
  shp:clamp(pr.shp+d('shp')+(extra.zoomShp||0),0,1.8),den:clamp(Math.max(pr.den+d('den'),night?.7:0)+Math.min(.25,((extra.zoom||1)-1)*.08),0,1),hdr:clamp(Math.max(pr.hdr+d('hdr'),S.mode==='hdr'?.85:0),0,1),
  hl:pr.hl||0,lk:LK.cur,bar:LK.cine?Math.min(1,((S.video.videoWidth||16)/(S.video.videoHeight||9))/2.35):1,vib:pr.vib,clar:pr.clar,zoom:extra.zoom||1,mir:!!extra.mir,ox:extra.ox||0,oy:extra.oy||0};
}
/* ---------- camera ---------- */
async function startCam(){
  showPh('');
  if(S.stream)S.stream.getTracks().forEach(t=>t.stop());
  try{
    S.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:S.facing},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}},audio:false});
  }catch(e){showPh('محتاج تسمح للكاميرا. اضغط على القفل في شريط العنوان وفعّل الكاميرا، وبعدين حدّث الصفحة.');return false}
  S.track=S.stream.getVideoTracks()[0];S.video.srcObject=S.stream;await S.video.play().catch(()=>{});
  const cap=S.track.getCapabilities?S.track.getCapabilities():{};
  S.hw=cap.zoom?{has:true,min:cap.zoom.min,max:cap.zoom.max}:{has:false,min:1,max:1};
  S.cap=cap;buildZoomBtns();S.zoom=1;S.zoomT=1;S.hwZoom=1;S.dz=1;updZ();return true;
}
function buildZoomBtns(){
 const zr=$('zr');zr.innerHTML='';const lv=[1,2,5,10];
 for(const z of lv){const b=document.createElement('button');b.className='z';b.textContent=z+'×';b.dataset.z=z;b.onclick=()=>setZoom(z);zr.appendChild(b)}
}
function setZoom(z){S.zoomT=clamp(z,1,15)}
let hwBusy=false;
function stepZoom(){
 if(S.zoomT==null)S.zoomT=1;
 const d=S.zoomT-S.zoom;if(Math.abs(d)>.002){S.zoom+=d*.28;if(Math.abs(S.zoomT-S.zoom)<.004)S.zoom=S.zoomT;updZ()}
 if(S.hw.has&&!hwBusy){const t=clamp(S.zoom,S.hw.min,S.hw.max);if(Math.abs(t-S.hwZoom)>.03||(t!==S.hwZoom&&S.zoom===S.zoomT)){hwBusy=true;S.hwZoom=t;S.track.applyConstraints({advanced:[{zoom:t}]}).catch(()=>{S.hwZoom=1}).finally(()=>setTimeout(()=>hwBusy=false,60))}}
 S.dz=Math.max(1,S.zoom/(S.hwZoom||1));
}
function updZ(){document.querySelectorAll('.z').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.z-S.zoomT)<.3));updInfo()}
function updInfo(){
 let t='زوم '+S.zoom.toFixed(1)+'×';
 if(S.dz>1.05)t+=' (رقمي '+S.dz.toFixed(1)+'×)';else if(S.hwZoom>1.05)t+=' (بالعدسة)';
 $('info').textContent=S.rec?'● تسجيل':t+(S.auto&&S.scene?' · '+SCENES[S.scene].n:'');
}
/* ---------- stabilization (image based) ---------- */
const gsm=document.createElement('canvas');gsm.width=64;gsm.height=48;const gctx=gsm.getContext('2d',{willReadFrequently:true});
function grayOf(src,sx,sy,sw_,sh_,cv,cx,w,h){cx.drawImage(src,sx,sy,sw_,sh_,0,0,w,h);const d=cx.getImageData(0,0,w,h).data;const g=new Float32Array(w*h);for(let i=0,k=0;i<d.length;i+=4,k++)g[k]=.299*d[i]+.587*d[i+1]+.114*d[i+2];return g}
function estShift(A,B,w,h,R){
 const x0=R,x1=w-R,y0=R,y1=h-R;let best=1e18,bx=0,by=0;const sad=[];
 for(let dy=-R;dy<=R;dy++){const row=[];for(let dx=-R;dx<=R;dx++){let s=0;for(let y=y0;y<y1;y+=2){const ia=y*w,ib=(y+dy)*w+dx;for(let x=x0;x<x1;x+=2)s+=Math.abs(A[ia+x]-B[ib+x])}row.push(s);if(s<best){best=s;bx=dx;by=dy}}sad.push(row)}
 const sub=(l,c,r)=>{const dd=l-2*c+r;return dd>1e-6?clamp(.5*(l-r)/dd,-.5,.5):0};
 let fx=0,fy=0;const ix=bx+R,iy=by+R;if(ix>0&&ix<2*R)fx=sub(sad[iy][ix-1],sad[iy][ix],sad[iy][ix+1]);if(iy>0&&iy<2*R)fy=sub(sad[iy-1][ix],sad[iy][ix],sad[iy+1][ix]);
 const flat=sad.flat().slice().sort((p,q)=>p-q);const med=flat[flat.length>>1];return[bx+fx,by+fy,best/(((x1-x0)/2)*((y1-y0)/2)),med/Math.max(best,1)];
}
S.stab=true;S.align=false;
const ST={prev:null,Mx:0,My:0,Sx:0,Sy:0,n:0,rawSq:0,outSq:0,pSx:0,pSy:0,ox:0,oy:0};
function stabStep(v,vw,vh,dz){
 if(!S.stab){ST.prev=null;ST.ox=ST.oy=0;return}
 const f=1/Math.max(dz,1.0);const g=grayOf(v,vw*(1-f)/2,vh*(1-f)/2,vw*f,vh*f,gsm,gctx,64,48);
 if(ST.prev&&ST.pf===f){const r=estShift(ST.prev,g,64,48,5);
  if(r[2]<40&&r[3]>1.5){const fx=r[0]/64*f,fy=-r[1]/48*f;ST.Mx+=fx;ST.My+=fy;ST.rawSq+=fx*fx+fy*fy}
  ST.Sx+=(ST.Mx-ST.Sx)*.10;ST.Sy+=(ST.My-ST.Sy)*.10;
  const mg=Math.max(.012,(1-f)/2)*.9;ST.ox=clamp(-(ST.Mx-ST.Sx),-mg,mg);ST.oy=clamp(-(ST.My-ST.Sy),-mg,mg);
  const sx=ST.Sx-ST.pSx,sy=ST.Sy-ST.pSy;ST.outSq+=sx*sx+sy*sy;ST.n++;ST.pSx=ST.Sx;ST.pSy=ST.Sy;
 }
 ST.prev=g;ST.pf=f;
}
/* ---------- preview loop ---------- */
let frame=0,lastStat=0;
function loop(){
 if(S.video.requestVideoFrameCallback)S.video.requestVideoFrameCallback(loop);else requestAnimationFrame(loop);
 const T=performance.now();try{loopBody()}finally{const d=performance.now()-T;S.stats.loopMs=(S.stats.loopMs||d)*.9+d*.1}
}
function loopBody(){
 stepZoom();const v=S.video;if(!pipe||v.readyState<2||!v.videoWidth)return;
 const vw=v.videoWidth,vh=v.videoHeight,dz0=S.dz||1,dz=S.stab&&dz0<1.08?1.08:dz0;
 const night=S.mode==='night';
 const now=performance.now();
 if(now-lastStat>350){lastStat=now;
  const f=1/dz;sctx.drawImage(v,vw*(1-f)/2,vh*(1-f)/2,vw*f,vh*f,0,0,64,48);
  const a=analyze(sctx.getImageData(0,0,64,48).data,night);
  S.auto_p=S.stats.init?lerpP(S.auto_p,a,.25):a;S.stats.init=1;S.stats.mean=a.mean;
  if(a.scene===S.candS){S.candN++}else{S.candS=a.scene;S.candN=1}
  if(S.candN>=3&&S.scene!==S.candS){S.scene=S.candS;updInfo()}
  const tp=SCENES[S.scene||a.scene];S.sp=S.sp||{...tp};for(const k in tp)if(k!=='n')S.sp[k]+=(tp[k]-S.sp[k])*.2;S.auto_p.scene=S.scene||a.scene;
 }
 stabStep(v,vw,vh,dz);
 const sc=Math.min(1,1024/Math.max(vw,vh));
 const P=params(S.auto_p,{ox:ST.ox,oy:ST.oy,preset:S.sp,zoom:dz,mir:S.facing==='user',zoomShp:Math.min(.3,(dz-1)*.07)});
 pipe.draw(v,vw,vh,Math.round(vw*sc),Math.round(vh*sc),P);
 if(frame++===3)$('gi').style.opacity=1;
}
/* ---------- capture ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CAMERR='الكاميرا مش متاحة. اسمح بالوصول للكاميرا من إعدادات المتصفح وجرّب تاني';
function camReady(){try{const v=S.video;return !!(v&&v.videoWidth>0&&v.videoHeight>0&&v.readyState>=2)}catch(e){return false}}
function camFail(e){throw Object.assign(new Error('CAM'),{code:'CAM',cause:e})}
function grab(){if(!camReady())camFail();const v=S.video,c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;if(!c.width||!c.height)camFail();c.getContext('2d').drawImage(v,0,0);return c}
async function process(src,sw,sh,mode){
 // src: canvas/bitmap; outputs jpeg blob using full pipeline
 if(!pipe2){pipe2=new Pipe(off)}
 const dz=S.dz||1;
 const cw=sw/dz,ch=sh/dz;
 const ow=Math.round(Math.min(4096,Math.max(cw,Math.min(sw,2600)))),oh=Math.round(ow*sh/sw);
 // analyze on the crop
 const f=1/dz;sctx.drawImage(src,sw*(1-f)/2,sh*(1-f)/2,sw*f,sh*f,0,0,64,48);
 const a=analyze(sctx.getImageData(0,0,64,48).data,mode==='night');
 S.stats.scene=a.scene;const P=params(a,{zoom:dz,mir:S.facing==='user',zoomShp:Math.min(.6,(dz-1)*.15)});
 pipe2.draw(src,sw,sh,ow,oh,P);
 return await new Promise(r=>off.toBlob(r,'image/jpeg',.95));
}
async function takeStill(){
 const v=S.video;const va=v.videoWidth/Math.max(1,v.videoHeight);
 try{
  if(window.ImageCapture&&S.track&&!window.__noIC){
   const ic=new ImageCapture(S.track);const bl=await ic.takePhoto();
   const buf=await bl.arrayBuffer();const u8=new Uint8Array(buf);
   const o=exifOrient(u8),sz=jpegSize(u8);
   const bm=await createImageBitmap(new Blob([buf],{type:bl.type||'image/jpeg'}));
   // did the browser already bake the tag into the bitmap? compare against the JPEG header
   const pre=!!(sz&&o>=5&&bm.width!==sz.w);
   const g=bestRot(bm,bm.width,bm.height);
   let rot,from='pixels';
   if(g.score>0.3&&g.gap>0.05)rot=g.deg;
   else{from='exif';rot=pre?0:exifDeg(o)}
   const or=applyOrient(bm,bm.width,bm.height,rot===0?1:(rot===90?6:rot===180?3:8));
   S.stats.exif=o;S.stats.rot=rot;S.stats.rotFrom=from;S.stats.rotScore=g.score.toFixed(2)+'/'+g.gap.toFixed(2);S.stats.pre=pre?1:0;S.stats.jpg=sz?[sz.w,sz.h]:null;
   S.stats.photo=[or.sw,or.sh];S.stats.video=[v.videoWidth,v.videoHeight];S.origBlob=bl;
   const pa=or.sw/or.sh;
   if(Math.abs(pa-va)/va<.03)return{src:or.canvas,sw:or.sw,sh:or.sh,orig:bl};
   const c=document.createElement('canvas');let w=or.sw,h=or.sh;
   if(pa>va)w=Math.round(h*va);else h=Math.round(w/va);
   c.width=w;c.height=h;c.getContext('2d').drawImage(or.canvas,(or.sw-w)/2,(or.sh-h)/2,w,h,0,0,w,h);
   return{src:c,sw:w,sh:h,orig:bl};
  }
 }catch(e){S.stats.icErr=String(e)}
 const c=grab();return{src:c,sw:c.width,sh:c.height};
}
async function stack(n,gap,label){
 const v=S.video,w=v.videoWidth,h=v.videoHeight;const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
 for(let i=0;i<n;i++){msg(label+' '+(n-i),0);x.globalAlpha=1/(i+1);x.drawImage(v,0,0);await sleep(gap)}
 x.globalAlpha=1;return c;
}
async function alignedStack(n,gap){
 const v=S.video,w=v.videoWidth,h=v.videoHeight,dz=Math.max(1,S.dz||1),f=1/dz;
 const cx0=w*(1-f)/2,cy0=h*(1-f)/2,cw=w*f,ch=h*f;
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
 const gc=document.createElement('canvas');gc.width=192;gc.height=144;const gx=gc.getContext('2d',{willReadFrequently:true});
 let ref=null,shifts=[],orig=null,origP=null;
 for(let i=0;i<n;i++){
  msg('ثبّت '+(n-i),0);
  const g=grayOf(v,cx0,cy0,cw,ch,gc,gx,192,144);let sx=0,sy=0;
  if(ref){const r=estShift(ref,g,192,144,14);if(r[2]<45&&r[3]>1.6){sx=r[0]/192*cw;sy=r[1]/144*ch}else{S.stats.skipped=(S.stats.skipped||0)+1;await sleep(gap);continue}}
  else{ref=g;const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').drawImage(v,0,0);origP=new Promise(r=>t.toBlob(r,'image/jpeg',.97))}
  shifts.push([sx,sy]);x.globalAlpha=1/shifts.length;x.drawImage(v,-sx,-sy);await sleep(gap);
 }
 x.globalAlpha=1;orig=await origP;return{canvas:c,shifts,orig};
}
async function nightStack(n,gap){
 const v=S.video,w=v.videoWidth,h=v.videoHeight;
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
 const gc=document.createElement('canvas');gc.width=192;gc.height=144;const gx=gc.getContext('2d',{willReadFrequently:true});
 let ref=null,used=0,shifts=[];
 for(let i=0;i<n;i++){
  msg('ثبّت الموبايل '+(n-i),0);
  const g=grayOf(v,0,0,w,h,gc,gx,192,144);let sx=0,sy=0;
  if(ref){const r=estShift(ref,g,192,144,16);if(r[2]<40&&r[3]>1.5){sx=r[0]/192*w;sy=r[1]/144*h;shifts.push([sx,sy])}else{S.stats.skipped=(S.stats.skipped||0)+1;await sleep(gap);continue}}
  else ref=g;
  x.globalAlpha=1/(used+1);x.drawImage(v,-sx,-sy);used++;await sleep(gap);
 }
 x.globalAlpha=1;S.stats.nightShifts=shifts.length;return c;
}
async function fuse(){
 if(!camReady())camFail();
 const v=S.video,w=v.videoWidth,h=v.videoHeight;const cap=S.cap||{};const ec=cap.exposureCompensation;
 const shots=[];const evs=ec?[ec.min*.6,0,ec.max*.6]:[0,0,0];
 for(let i=0;i<3;i++){
  if(ec){try{await S.track.applyConstraints({advanced:[{exposureCompensation:evs[i]}]})}catch(e){}await sleep(550)}else await sleep(150);
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(v,0,0);shots.push(x.getImageData(0,0,w,h))}
 if(ec){try{await S.track.applyConstraints({advanced:[{exposureCompensation:0}]})}catch(e){}}
 const out=new ImageData(w,h);const wt=l=>Math.exp(-((l-.5)*(l-.5))/(2*.04))+1e-4;
 for(let k=0;k<w*h*4;k+=4){let sr=0,sg=0,sb=0,sw=0;
  for(const s of shots){const d=s.data;const l=(.299*d[k]+.587*d[k+1]+.114*d[k+2])/255;const q=wt(l);sr+=d[k]*q;sg+=d[k+1]*q;sb+=d[k+2]*q;sw+=q}
  out.data[k]=sr/sw;out.data[k+1]=sg/sw;out.data[k+2]=sb/sw;out.data[k+3]=255}
 const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(out,0,0);return{c,fused:!!ec};
}
async function shoot(){
 if(S.busy)return;
 if(!camReady()){const ph=$('ph');if(ph&&ph.style.display!=='none'&&ph.textContent){try{ph.animate([{opacity:.3},{opacity:1}],{duration:520})}catch(e){}}else msg(CAMERR,3200);return}
 if(S.mode==='video'){return toggleRec()}
 const quick=S.mode==='photo';if(quick)flash();S.busy=true;$('shot').style.opacity=.5;const T0=performance.now();
 try{
  let src,sw,sh,blob,orig=null;const mode=S.mode;
  if(mode==='night'){
   const cap=S.cap||{},tr=S.track;let how='';
   if(cap.exposureTime&&cap.exposureMode&&cap.exposureMode.includes('manual')){
    const et=Math.min(cap.exposureTime.max,Math.max(cap.exposureTime.min,150));
    const adv={exposureMode:'manual',exposureTime:et};if(cap.iso)adv.iso=Math.min(cap.iso.max,Math.max(cap.iso.min,cap.iso.max*.7));
    try{await tr.applyConstraints({advanced:[adv]});how='غالق طويل +ISO';await sleep(700)}catch(e){}
   }
   if(!how){const ec=cap.exposureCompensation;if(ec){try{await tr.applyConstraints({advanced:[{exposureCompensation:ec.max*.5}]});how='تعويض تعريض';await sleep(500)}catch(e){}}}
   msg('ثبّت الموبايل...',0);const c=await nightStack(10,80);
   try{if(cap.exposureMode&&cap.exposureMode.includes('continuous'))await tr.applyConstraints({advanced:[{exposureMode:'continuous'}]})}catch(e){}
   try{const ec=cap.exposureCompensation;if(ec)await tr.applyConstraints({advanced:[{exposureCompensation:0}]})}catch(e){}
   src=c;sw=c.width;sh=c.height;S.stats.lastNote='night aligned stack 10 ('+(how||'بدون تحكم يدوي')+')';
  }else if(mode==='hdr'){
   msg('HDR... ثبّت الموبايل',0);const r=await fuse();src=r.c;sw=r.c.width;sh=r.c.height;S.stats.lastNote=r.fused?'hdr bracket 3':'hdr tone-map only (no exposure control)';
  }else if(S.fast){const c=await burstBest(8);src=c;sw=c.width;sh=c.height;S.stats.lastNote='fast burst best of 8'}else{const lowl=S.stats.mean<.2;if(S.align&&(S.dz||1)>1.3&&!lowl){const c=await alignedStack(5,70);src=c.canvas;sw=c.canvas.width;sh=c.canvas.height;orig=c.orig;S.stats.lastNote='aligned stack 5, shifts='+c.shifts.map(s=>s[0].toFixed(1)+','+s[1].toFixed(1)).join(' ')}else if(lowl){const c=await stack(3,60,'');src=c;sw=c.width;sh=c.height;S.stats.lastNote='photo low-light 3-frame'}else{const r=await takeStill();src=r.src;sw=r.sw;sh=r.sh;orig=r.orig||null;S.stats.lastNote='photo single'}}
  S.stats.tp=performance.now();blob=await process(src,sw,sh,mode);
  if(!orig&&src.toBlob)orig=await new Promise(r=>src.toBlob(r,'image/jpeg',.97));
  if(S.facing==='user'&&orig){try{const obm=await createImageBitmap(orig);orig=await new Promise(r=>mirrorCanvas(obm).toBlob(r,'image/jpeg',.95))}catch(e){}}
  const rec=await saveItem(blob,'image',orig);S.last=rec;S.stats.lastSize=[off.width,off.height,blob.size];S.stats.stab={n:ST.n,raw:Math.sqrt(ST.rawSq/Math.max(1,ST.n)),out:Math.sqrt(ST.outSq/Math.max(1,ST.n))};S.stats.ms=Math.round(performance.now()-T0);S.stats.proc=Math.round(performance.now()-S.stats.tp);
  if(!quick)flash();
  msg('بيتحفظ في الجهاز...',0);
  const where=await saveToDevice(blob,'laqta-'+rec.id+'.jpg');
  rec.saved=where?1:0;if(!where)rec.unsaved=1;await patchItem(rec);S.stats.saved=where||'none';
  msg(where==='gallery'?'اتحفظت في المعرض ✓':where==='download'?'اتنزلت في التنزيلات ✓':'مقدرتش أحفظ - الصورة موجودة في استوديو التطبيق',where?1600:3500);
 }catch(e){const raw=String(e&&e.message||e);const cam=(e&&e.code==='CAM')||/source width|width or height of 0|INVALID_STATE|NotAllowed|Permission|drawImage|getImageData|toBlob|no webgl/i.test(raw);msg(cam?CAMERR:'حصلت مشكلة أثناء التصوير — جرّب تاني',3200);S.stats.err=raw}
 S.busy=false;$('shot').style.opacity=1;
}
function flash(){const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:#fff;z-index:20;opacity:.7;transition:opacity .3s';document.body.appendChild(d);requestAnimationFrame(()=>d.style.opacity=0);setTimeout(()=>d.remove(),400)}
/* ---------- video ---------- */
async function toggleRec(){
 if(!camReady()){msg(CAMERR,3200);return}
 if(S.rec){S.rec.stop();return}
 const cs=view.captureStream(30);
 let mime=['video/mp4;codecs=avc1','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
 if(!mime){msg('المتصفح مش بيدعم تسجيل الفيديو');return}
 try{const a=await navigator.mediaDevices.getUserMedia({audio:true});a.getAudioTracks().forEach(t=>cs.addTrack(t));S.audio=a}catch(e){}
 const chunks=[];const mr=new MediaRecorder(cs,{mimeType:mime,videoBitsPerSecond:12e6});
 mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 mr.onstop=async()=>{if(S.rawMr&&S.rawMr.state!=='inactive'){await new Promise(r=>{S.rawMr.onstop=r;S.rawMr.stop()})}if(S.audio)S.audio.getTracks().forEach(t=>t.stop());S.rec=null;$('shot').classList.remove('rec');$('rt').style.display='none';clearInterval(S.rt);
  const blob=new Blob(chunks,{type:mime.split(';')[0]});const origV=S.rawChunks&&S.rawChunks.length?new Blob(S.rawChunks,{type:mime.split(';')[0]}):null;const rec=await saveItem(blob,'video',origV);S.last=rec;S.stats.vidSize=blob.size;msg('بيتحفظ في الجهاز...',0);const where=await saveToDevice(blob,'laqta-'+rec.id+'.'+(mime.includes('mp4')?'mp4':'webm'));rec.saved=where?1:0;if(!where)rec.unsaved=1;await patchItem(rec);msg(where==='gallery'?'الفيديو اتحفظ في المعرض ✓':where==='download'?'الفيديو اتنزل في التنزيلات ✓':'مقدرتش أحفظ الفيديو',where?1600:3500);updInfo()};
 let rawMr=null;const rawChunks=[];try{const rs=new MediaStream([...S.stream.getVideoTracks(),...(S.audio?S.audio.getAudioTracks():[])]);rawMr=new MediaRecorder(rs,{mimeType:mime,videoBitsPerSecond:12e6});rawMr.ondataavailable=e=>e.data.size&&rawChunks.push(e.data);rawMr.start(500)}catch(e){rawMr=null}
 S.rawMr=rawMr;S.rawChunks=rawChunks;mr.start(500);S.rec=mr;$('shot').classList.add('rec');const t0=Date.now();$('rt').style.display='block';
 S.rt=setInterval(()=>{const s=(Date.now()-t0)/1000|0;$('rt').textContent='● '+String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},500);updInfo();
}
/* ---------- gallery (IndexedDB) ---------- */
let db;
const dbp=new Promise(res=>{const r=indexedDB.open('laqta',1);r.onupgradeneeded=()=>r.result.createObjectStore('m',{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>res()});
async function saveItem(blob,kind,orig){await dbp;const rec={id:Date.now()+''+Math.random().toString(36).slice(2,5),kind,blob,ts:Date.now()};if(orig)rec.orig=orig;
 await new Promise(r=>{try{const t=db.transaction('m','readwrite');t.objectStore('m').put(rec);t.oncomplete=r;t.onerror=r}catch(e){r()}});setThumb(rec);return rec}
async function allItems(){await dbp;return new Promise(r=>{try{const q=db.transaction('m').objectStore('m').getAll();q.onsuccess=()=>r(q.result.sort((a,b)=>b.ts-a.ts));q.onerror=()=>r([])}catch(e){r([])}})}
async function patchItem(rec){await dbp;try{await new Promise(r=>{const t=db.transaction('m','readwrite');t.objectStore('m').put(rec);t.oncomplete=r;t.onerror=r})}catch(e){}}
function setThumb(rec){const t=$('thumb');if(rec.kind==='image'){t.src=URL.createObjectURL(rec.blob);t.style.display='block';$('gi').style.display='none'}}
async function openGal(){const g=$('gg');g.innerHTML='';$('gal').classList.add('open');const items=await allItems();
 if(!items.length){g.outerHTML='<div class="g" id="gg" style="display:block;text-align:center;padding:40px;opacity:.7">مفيش صور لسه</div>'}
 for(const it of items){const u=URL.createObjectURL(it.blob);const e=document.createElement(it.kind==='image'?'img':'video');e.src=u;if(it.kind==='video')e.muted=true;e.onclick=()=>openBig(it,u);g.appendChild(e)}}
let cur,showOrig=false;
function openBig(it,u){cur=it;showOrig=false;$('bOrig').style.display=it.orig?'':'none';$('bOrig').textContent='عرض الأصلية';$('bSaveO').style.display=it.orig?'':'none';const bc=$('bc');bc.innerHTML='';const e=document.createElement(it.kind==='image'?'img':'video');e.src=u;if(it.kind==='video')e.controls=true;bc.appendChild(e);$('big').classList.add('open')}
const ext=it=>it.kind==='image'?'jpg':(it.blob.type.includes('mp4')?'mp4':'webm');
$('bSave').onclick=async()=>{const w=await saveToDevice(cur.blob,'laqta-'+cur.ts+'.'+ext(cur));msg(w==='gallery'?'اتحفظت في المعرض ✓':'اتنزلت في التنزيلات ✓',1400)};
$('bShare').onclick=async()=>{try{const f=new File([cur.blob],'laqta-'+cur.ts+'.'+ext(cur),{type:cur.blob.type});if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else $('bSave').click()}catch(e){}};
$('bDel').onclick=async()=>{await dbp;db.transaction('m','readwrite').objectStore('m').delete(cur.id);$('big').classList.remove('open');openGal()};
$('bBack').onclick=()=>$('big').classList.remove('open');
$('gClose').onclick=()=>$('gal').classList.remove('open');$('bGal').onclick=openGal;
/* ---------- UI ---------- */
const MODES=[['photo','صورة'],['night','ليلي'],['hdr','HDR'],['video','فيديو']];
const md=$('modes');for(const [k,t] of MODES){const b=document.createElement('button');b.className='pill'+(k===S.mode?' on':'');b.textContent=t;b.dataset.m=k;b.onclick=()=>{S.mode=k;md.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.m===k));$('shot').classList.remove('rec')};md.appendChild(b)}
$('shot').onclick=shoot;
$('bFlip').onclick=async()=>{S.facing=S.facing==='user'?'environment':'user';S.hwZoom=1;await startCam()};
$('bAuto').onclick=()=>{S.auto=!S.auto;$('bAuto').textContent=S.auto?'تلقائي ✓':'تلقائي ✗';$('bAuto').classList.toggle('on',S.auto)};$('bAuto').classList.add('on');
$('bSet').onclick=()=>$('panel').classList.add('open');$('bClose').onclick=()=>$('panel').classList.remove('open');
for(const [id,k] of [['sExp','ex'],['sCon','con'],['sSat','sat'],['sShp','shp'],['sDen','den'],['sHdr','hdr']])$(id).oninput=e=>S[k]=+e.target.value;
$('cGrid').onchange=e=>{$('grid').style.display=e.target.checked?'block':'none'};
// pinch zoom + tap focus
const pts=new Map();let pd0=0,pz0=1;
$('stage').addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [a,b]=[...pts.values()];pd0=Math.hypot(a[0]-b[0],a[1]-b[1]);pz0=S.zoom}});
$('stage').addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2&&pd0){const [a,b]=[...pts.values()];setZoom(pz0*Math.hypot(a[0]-b[0],a[1]-b[1])/pd0)}});
$('stage').addEventListener('pointerup',async e=>{const was=pts.size;pts.delete(e.pointerId);if(was===1){
 const r=view.getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 const d=document.createElement('div');d.style.cssText=`position:fixed;left:${e.clientX-30}px;top:${e.clientY-30}px;width:60px;height:60px;border:2px solid #ffb020;border-radius:50%;z-index:6;transition:all .4s`;document.body.appendChild(d);setTimeout(()=>d.style.opacity=0,300);setTimeout(()=>d.remove(),700);
 try{await S.track.applyConstraints({advanced:[{pointsOfInterest:[{x,y}],focusMode:'single-shot'}]})}catch(e){}}if(was<2)pd0=0});
$('stage').addEventListener('wheel',e=>setZoom(S.zoom*(e.deltaY<0?1.1:.9)),{passive:true});
(async()=>{
 if('serviceWorker' in navigator&&location.protocol.startsWith('http')){let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{const chk=()=>r.update().catch(()=>{});setInterval(chk,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()})}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had){had=true;return}const go=()=>{if(S.rec||S.busy)return setTimeout(go,2000);msg('تحديث جديد... جاري التطبيق',700);setTimeout(()=>location.reload(),700)};go()})}
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){showPh('الكاميرا محتاجة رابط https. افتح التطبيق من الرابط الرسمي.');return}
 const items=await allItems();const im=items.find(i=>i.kind==='image');if(im)setThumb(im);
 const un=items.filter(i=>i.unsaved);
 if(un.length){let n=0;for(const it of un){const w=await saveToDevice(it.blob,'laqta-'+it.id+(it.kind==='image'?'.jpg':'.webm'));if(w){it.unsaved=0;it.saved=1;await patchItem(it);n++}}if(n)msg(n+' صورة قديمة اتحفظت في المعرض ✓',2500)}

 if(await startCam()){if(S.video.requestVideoFrameCallback)S.video.requestVideoFrameCallback(loop);else requestAnimationFrame(loop)}
})();
function warm(){try{if(!pipe2)pipe2=new Pipe(off);const c=document.createElement('canvas');c.width=64;c.height=48;c.getContext('2d').fillRect(0,0,64,48);pipe2.draw(c,64,48,64,48,params(S.auto_p,{zoom:1}))}catch(e){}}
setTimeout(warm,1200);
window.L={S,ST,shoot,setZoom,startCam,analyze,exifOrient,applyOrient,mirrorCanvas,saveToDevice,takeStill,process,jpegSize,bestRot,rotCanvas,thumbSq,ncc,pipe:()=>pipe2||(pipe2=new Pipe(off))};

document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}
 const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height),s=document.createElement('span');s.className='rip';s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;b.appendChild(s);setTimeout(()=>s.remove(),520)});

$('bOrig').onclick=()=>{showOrig=!showOrig;const e=$('bc').firstChild;e.src=URL.createObjectURL(showOrig&&cur.orig?cur.orig:cur.blob);$('bOrig').textContent=showOrig?'عرض المحسّنة':'عرض الأصلية'};
$('bSaveO').onclick=async()=>{const w=await saveToDevice(cur.orig,'laqta-original-'+cur.ts+'.'+ext(cur));msg(w==='gallery'?'الأصلية اتحفظت في المعرض ✓':'الأصلية اتنزلت',1400)};
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

$('cStab').onchange=e=>{S.stab=e.target.checked};$('cAlign').onchange=e=>{S.align=e.target.checked};

;(function(){const s=document.createElement('script');s.src='scan.js';document.body.appendChild(s)})();

;(function(){
 const md=document.getElementById('modes');
 // look = [sat,con,bri,fade, bw,hue,grain,vig, shadowRGB, highlightRGB]
 const G=[
 ['حيوي',i=>[.25+i*.05,.08+i*.01,0,0,0,(i-5)*.12,0,.05,0,0,0,0,0,0]],
 ['دافئ',i=>[.05,.04,.01,.02,0,0,.02,.1,.03,.01,-.02,.03+i*.008,.015,-.03-i*.006]],
 ['بارد',i=>[.03,.05,0,.02,0,0,.02,.1,-.02-i*.005,0,.03+i*.007,-.01,.0,.03+i*.004]],
 ['أبيض وأسود',i=>[0,.05+i*.03,(i%3-1)*.02,i>6?.08:0,1,0,.03+(i%4)*.03,.1+(i%3)*.06,i%2?.02:0,i%2?.01:0,0,i%2?.03:0,i%2?.01:0,0]],
 ['قديم',i=>[-.25-i*.03,.02,.02,.08+i*.012,0,(i%3-1)*.05,.08+i*.01,.25,.04,.015,-.02,.06,.03,-.05]],
 ['سينمائي',i=>[.05,.12+i*.01,-.01,.03,0,0,.04,.2,-.05-i*.004,.01,.06+i*.004,.07+i*.004,.025,-.06-i*.004]],
 ['فيلم',i=>[-.05+i*.01,.1,0,.04+i*.005,0,0,.09+i*.012,.12,.0,.0,.02,.02,.01,-.01]],
 ['دراما',i=>[-.2-i*.02,.3+i*.03,-.03,0,0,0,.05,.3+i*.02,-.01,0,.02,.02,0,-.02]],
 ['باستيل',i=>[-.3+i*.01,-.15,.08,.12+i*.006,0,(i-5)*.1,0,0,.02,.0,.03,.03,.01,.03]],
 ['نيون',i=>[.5+i*.04,.25,-.02,0,0,(i+1)*.55,.02,.2,.0,.04,.08,.08,0,-.02]]];
 const LOOKS=[{n:'بدون',g:'',p:null}];
 G.forEach(([g,f])=>{for(let i=0;i<10;i++)LOOKS.push({n:g+' '+(i+1),g,p:f(i)})});
 window.LOOKS=LOOKS;
 // zoom slider above shutter
 const sl=document.createElement('input');sl.type='range';sl.id='zsl';sl.min=0;sl.max=1000;sl.value=0;
 const zl=document.createElement('span');zl.id='zlab';zl.textContent='1.0×';
 const zw=document.createElement('div');zw.id='zwrap';zw.append(zl,sl);document.body.appendChild(zw);
 const ZMAX=10;let drag=false;
 sl.oninput=()=>{drag=true;const t=sl.value/1000;const z=Math.exp(t*Math.log(ZMAX));L.setZoom(z);zl.textContent=z.toFixed(1)+'×'};
 sl.onchange=()=>{drag=false};
 setInterval(()=>{if(!drag&&L.S.zoomT){sl.value=Math.round(Math.log(Math.min(ZMAX,Math.max(1,L.S.zoomT)))/Math.log(ZMAX)*1000);zl.textContent=L.S.zoomT.toFixed(1)+'×'}},300);
 // filter strip
 const st=document.createElement('div');st.id='fstrip';document.body.appendChild(st);
 const cvs=[];let lastG='';
 LOOKS.forEach((lk,i)=>{
  if(lk.g&&lk.g!==lastG){lastG=lk.g;const h=document.createElement('div');h.className='fg';h.textContent=lk.g;st.appendChild(h)}
  const b=document.createElement('button');b.className='fb'+(i===0?' on':'');const c=document.createElement('canvas');c.width=56;c.height=56;const sp=document.createElement('span');sp.textContent=lk.n;b.append(c,sp);
  b.onclick=()=>{LK.idx=i;LK.cur=lk.p;st.querySelectorAll('.fb').forEach(x=>x.classList.remove('on'));b.classList.add('on')};
  st.appendChild(b);cvs.push(c)});
 // live thumbnails from a frozen small frame via a second GL pipe
 let tp,tc,busy=false;
 function thumbs(){if(busy)return;const v=L.S.video;if(!v.videoWidth)return;busy=true;
  try{if(!tp){tc=document.createElement('canvas');tp=new Pipe(tc)}
   const src=document.createElement('canvas');src.width=96;src.height=96;const vw=v.videoWidth,vh=v.videoHeight,m=Math.min(vw,vh);src.getContext('2d').drawImage(v,(vw-m)/2,(vh-m)/2,m,m,0,0,96,96);
   let i=0;const step=()=>{const end=Math.min(LOOKS.length,i+12);for(;i<end;i++){tp.draw(src,96,96,56,56,Object.assign(params({gain:[1,1,1],bw:[0,1],gam:1,scene:'normal'},{zoom:1}),{lk:LOOKS[i].p,bar:1,shp:0,den:0,hl:0}));cvs[i].getContext('2d').drawImage(tc,0,0)}
    if(i<LOOKS.length)setTimeout(step,30);else busy=false};step()
  }catch(e){busy=false;console.error('thumb',e.message)}}
 setTimeout(thumbs,2500);setInterval(thumbs,12000);
 // cinematic bars + scan stay in column
 const bc=document.createElement('button');bc.className='pill';bc.textContent='🎬 16:9';bc.onclick=()=>{LK.cine=!LK.cine;bc.classList.toggle('on',LK.cine);bc.textContent=LK.cine?'🎬 2.35:1':'🎬 16:9';if(!S.video||!S.video.videoWidth){msg(LK.cine?'النسبة اتظبطت على 2.35:1 — هتشوفها أول ما الكاميرا تشتغل':'رجعنا لنسبة 16:9 — شغّل الكاميرا عشان تشوف الفرق',2600)}else if(LK.cine&&LK.idx===0){try{const k=LOOKS.findIndex(x=>x.n==='سينمائي 5');if(k>=0)st.querySelectorAll('.fb')[k].click()}catch(e){}}};md.appendChild(bc);
 window.L2={LK};
})();

;(function(){
 const row=document.querySelector('.shutrow'),gal=document.getElementById('bGal'),shot=document.getElementById('shot'),flip=document.getElementById('bFlip');
 const orig=k=>document.querySelector('#modes button[data-m="'+k+'"]');
 const defs={hdr:['<b class="t" style="font-size:11px">HDR</b>','تفاصيل'],night:['🌙','ليلي'],video:['🎥','فيديو']};
 const px={};
 const mk=(k)=>{const b=document.createElement('button');b.className='mb';b.innerHTML='<i>'+defs[k][0]+'</i><small>'+defs[k][1]+'</small>';
  b.onclick=()=>{const cur=L.S.mode;const t=(cur===k)?'photo':k;const o=orig(t);if(o)o.click()};px[k]=b;return b};
 // DOM order is RTL: gal(right) , shot, flip(left)
 row.insertBefore(mk('video'),shot);      // between gallery and shutter
 row.insertBefore(mk('night'),flip);      // between shutter and flip
 row.appendChild(mk('hdr'));               // left of flip
 setInterval(()=>{for(const k in px)px[k].classList.toggle('on',L.S.mode===k)},300);
})();

;(function(){
 async function burstBest(n){if(!camReady())camFail();const v=S.video,w=v.videoWidth,h=v.videoHeight;let best=null,bs=-1;const t=document.createElement('canvas');t.width=160;t.height=90;const tx=t.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<n;i++){
   await new Promise(r=>{if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(()=>r());else setTimeout(r,25)});
   const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(v,0,0);
   tx.drawImage(c,0,0,160,90);const d=tx.getImageData(0,0,160,90).data;let e=0;
   for(let y=1;y<89;y++)for(let x=1;x<159;x++){const k=(y*160+x)*4;const g=d[k]*.3+d[k+1]*.59+d[k+2]*.11;const gx=g-(d[k-4]*.3+d[k-3]*.59+d[k-2]*.11),gy=g-(d[k-640]*.3+d[k-639]*.59+d[k-638]*.11);e+=gx*gx+gy*gy}
   if(e>bs){bs=e;best=c}}
  S.stats.burstSharp=bs;return best}
 window.burstBest=burstBest;
 const col=document.getElementById('col');
 const mkb=(t,fn)=>{const b=document.createElement('button');b.className='pill';b.textContent=t;b.onclick=fn;col.appendChild(b);return b};
 const bf=mkb('⚡ سريع',async()=>{S.fast=!S.fast;bf.classList.toggle('on',S.fast);
  const cap=S.cap||{};const tr=S.track;
  try{if(S.fast&&cap.exposureTime&&cap.exposureMode&&cap.exposureMode.includes('manual')){const et=Math.min(cap.exposureTime.max,Math.max(cap.exposureTime.min,20));const iso=cap.iso?cap.iso.max*.6:undefined;await tr.applyConstraints({advanced:[Object.assign({exposureMode:'manual',exposureTime:et},iso?{iso}:{})]});msg('وضع سريع: غالق قصير + أفضل لقطة من 8',2500)}
   else if(S.fast){msg('وضع سريع: أفضل لقطة حادة من 8 (الموبايل مش بيسمح بتقصير الغالق)',3200)}
   else{await tr.applyConstraints({advanced:[{exposureMode:'continuous'}]}).catch(()=>{});msg('الوضع السريع اتقفل',1500)}}catch(e){msg('وضع سريع: أفضل لقطة حادة من 8',2500)}});
 const bs=mkb('🐢 بطيء',async()=>{S.slow=!S.slow;bs.classList.toggle('on',S.slow);
  try{if(S.stream)S.stream.getTracks().forEach(t=>t.stop());
   {let ok=false;for(const f of (S.slow?[240,120,60,30]:[30])){try{S.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:S.facing},width:{ideal:S.slow?1280:1920},height:{ideal:S.slow?720:1080},frameRate:{ideal:f}},audio:false});ok=true;break}catch(e){}}if(!ok)throw new Error('cam')}
   S.track=S.stream.getVideoTracks()[0];S.video.srcObject=S.stream;await S.video.play().catch(()=>{});
   const fr=Math.round(S.track.getSettings().frameRate||30);S.cap=S.track.getCapabilities?S.track.getCapabilities():{};
   msg(S.slow?('بطيء: الكاميرا بتصوّر '+fr+' إطار/ث '+(fr<=30?'(الموبايل ما يدعمش أكتر من كده من المتصفح)':'')+'، شغّل الفيديو وبعدين اعرضه بسرعة أقل'):'رجعنا للوضع العادي',4500)
  }catch(e){msg('تعذّر تغيير معدل الإطارات',2500)}});
 const bt=mkb('🔦 فلاش',async()=>{S.torch=!S.torch;
  try{await S.track.applyConstraints({advanced:[{torch:S.torch}]});bt.classList.toggle('on',S.torch);msg(S.torch?'الفلاش شغال':'الفلاش اتقفل',1200)}
  catch(e){S.torch=false;bt.classList.remove('on');msg('الموبايل مش بيسمح بالفلاش من المتصفح',2500)}});
 // slow playback control in viewer
 const ob=openBig;openBig=function(it,u){ob(it,u);const r=document.querySelector('#big .r');if(!r)return;let sp=r.querySelector('.spd');if(sp)sp.remove();
  if(it.kind==='video'){sp=document.createElement('button');sp.className='t g2 spd';const v=document.querySelector('#bc video');const L=[1,.5,.25,.1];let i=0;sp.textContent='السرعة ×1';sp.onclick=()=>{i=(i+1)%L.length;if(v)v.playbackRate=L[i];sp.textContent='السرعة ×'+L[i]};r.appendChild(sp)}};
})();
