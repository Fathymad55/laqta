'use strict';
(function(){
const $=id=>document.getElementById(id);
const css=document.createElement('style');css.textContent=`
#scanBtn{margin-inline-start:4px}
#sc{position:fixed;left:10px;right:96px;top:calc(env(safe-area-inset-top) + 58px);z-index:7;display:none;max-height:46%;overflow:auto;border-radius:22px;padding:12px 14px;background:#2b2530ee;color:#f6efe9;box-shadow:0 10px 24px #000a,inset 0 0 14px #ffffff22;font-size:14px;line-height:1.7;direction:rtl}
#sc.show{display:block;animation:fi .3s both}
#sc .k{opacity:.7;font-size:12px}
#sc .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#sc button{border:0;border-radius:16px;padding:7px 12px;font-size:13px;color:#3a2412;background:#f2a65a;box-shadow:0 4px 8px #0006,inset 0 0 8px #fff6}
#sc button.g{background:#4a4150;color:#f6efe9}
#sc .tr{margin-top:6px;padding:8px 10px;border-radius:12px;background:#ffffff14}
`;document.head.appendChild(css);
const card=document.createElement('div');card.id='sc';document.body.appendChild(card);
const btn=document.createElement('button');btn.className='pill';btn.id='scanBtn';btn.textContent='🔍';
document.body.appendChild(btn);btn.style.cssText='position:fixed;right:18px;bottom:calc(env(safe-area-inset-bottom) + 94px);z-index:7;width:auto;padding:9px 14px;font-size:13px';
const AR=/[\u0600-\u06FF]/;
const LATc=/[A-Za-z]/g;
function scriptOf(t){const a=(String(t).match(/[\u0600-\u06FF]/g)||[]).length,l=(String(t).match(LATc)||[]).length;if(!a&&!l)return'none';return a>=l?'ar':'en'}
function isArabicText(t){return scriptOf(t)==='ar'}
function junk(t){
 const s=String(t||'').replace(/\s+/g,' ').trim();if(s.length<2)return true;
 const letters=(s.match(/[A-Za-z\u0600-\u06FF]/g)||[]).length;
 if(letters<3)return true;
 const dens=s.replace(/\s/g,'');
 if(!dens.length||letters/dens.length<0.55)return true;
 const words=s.split(' ').filter(w=>/[A-Za-z\u0600-\u06FF]{2,}/.test(w));
 if(!words.length)return true;
 if(words.length<2&&!/[A-Za-z\u0600-\u06FF]{4,}/.test(s))return true;
 return false;
}
function prep(src,maxW){
 const w=(src&&(src.videoWidth||src.width))||0,h=(src&&(src.videoHeight||src.height))||0;
 if(!w||!h)return null;
 const sc=Math.min(1,(maxW||1400)/Math.max(w,h));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*sc));c.height=Math.max(1,Math.round(h*sc));
 const x=c.getContext('2d',{willReadFrequently:true});
 try{x.filter='grayscale(1) contrast(1.45) brightness(1.04)'}catch(e){}
 x.drawImage(src,0,0,c.width,c.height);x.filter='none';
 return c;
}

function skewAngle(src,maxDeg,step){
 if(!src)return 0;
 const md=maxDeg||18,st=step||2;
 const W=300,H=Math.max(1,Math.round(300*(src.height/src.width)));
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const x=c.getContext('2d',{willReadFrequently:true});
 const s=1.28*Math.max(W/src.width,H/src.height);
 let best=0,bestV=-1;
 const g=new Float64Array(H);
 for(let a=-md;a<=md;a+=st){
  x.setTransform(1,0,0,1,0,0);x.fillStyle='#fff';x.fillRect(0,0,W,H);
  x.translate(W/2,H/2);x.rotate(a*Math.PI/180);
  x.drawImage(src,-src.width*s/2,-src.height*s/2,src.width*s,src.height*s);
  x.setTransform(1,0,0,1,0,0);
  const d=x.getImageData(0,0,W,H).data;
  g.fill(0);let tot=0;
  for(let y=4;y<H-3;y++){
   let sum=0;const off=y*W*4,pof=(y-1)*W*4;
   for(let px=0;px<W;px++){
    const o=off+px*4,o2=pof+px*4;
    const l=d[o]*.299+d[o+1]*.587+d[o+2]*.114;
    const l2=d[o2]*.299+d[o2+1]*.587+d[o2+2]*.114;
    if(l>238&&l2>238)continue;
    const gd=l-l2;sum+=gd<0?-gd:gd;
   }
   g[y]=sum;tot+=sum;
  }
  if(tot<=0)continue;
  const mean=tot/H;let v=0;
  for(let y=1;y<H;y++){const dd=g[y]-mean;v+=dd*dd}
  v/=(tot*tot/(H*H)+1e-6);
  if(v>bestV){bestV=v;best=a}
 }
 return best;
}
function deskew(src,deg){
 if(!deg||!src)return src;
 const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
 const x=c.getContext('2d',{willReadFrequently:true});
 x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
 x.translate(c.width/2,c.height/2);x.rotate(deg*Math.PI/180);
 x.drawImage(src,-src.width/2,-src.height/2);
 return c;
}
function scoreLines(l){if(!l||!l.length)return 0;return l.reduce((a,o)=>a+(o.c||0)*(o.t.length>3?1:.4),0)}

const COCO={person:'شخص',bicycle:'عجلة',car:'سيارة',motorcycle:'موتوسيكل',airplane:'طيارة',bus:'أوتوبيس',train:'قطر',truck:'عربية نقل',boat:'مركب','traffic light':'إشارة مرور','fire hydrant':'حنفية حريق','stop sign':'علامة قف','parking meter':'عداد انتظار',bench:'دكة',bird:'طائر',cat:'قطة',dog:'كلب',horse:'حصان',sheep:'خروف',cow:'بقرة',elephant:'فيل',bear:'دب',zebra:'حمار وحشي',giraffe:'زرافة',backpack:'شنطة ضهر',umbrella:'شمسية',handbag:'شنطة يد',tie:'كرافتة',suitcase:'شنطة سفر',frisbee:'فريسبي',skis:'زلاجات',snowboard:'لوح تزلج',sports_ball:'كرة','sports ball':'كرة',kite:'طيارة ورق','baseball bat':'مضرب بيسبول','baseball glove':'قفاز بيسبول',skateboard:'سكيت',surfboard:'لوح ركمجة','tennis racket':'مضرب تنس',bottle:'زجاجة','wine glass':'كوب نبيذ',cup:'كوب',fork:'شوكة',knife:'سكينة',spoon:'معلقة',bowl:'طبق عميق',banana:'موز',apple:'تفاحة',sandwich:'ساندوتش',orange:'برتقالة',broccoli:'بروكلي',carrot:'جزر','hot dog':'هوت دوج',pizza:'بيتزا',donut:'دونات',cake:'تورتة',chair:'كرسي',couch:'كنبة','potted plant':'نبات في أصيص',bed:'سرير','dining table':'سفرة',toilet:'تواليت',tv:'تليفزيون',laptop:'لاب توب',mouse:'ماوس',remote:'ريموت',keyboard:'كيبورد','cell phone':'موبايل',microwave:'ميكروويف',oven:'فرن',toaster:'محمصة',sink:'حوض',refrigerator:'تلاجة',book:'كتاب',clock:'ساعة',vase:'مزهرية',scissors:'مقص','teddy bear':'دبدوب','hair drier':'مجفف شعر',toothbrush:'فرشة أسنان'};
let on=false,timer=null,det=null,fmts=null,busy=false,last='',zx=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function load(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));document.head.appendChild(s)})}
async function ensureDetector(){
 if(det!==null)return det;
 if('BarcodeDetector' in window){try{fmts=await BarcodeDetector.getSupportedFormats();det=new BarcodeDetector({formats:fmts});window.__scanMode='native';return det}catch(e){}}
 try{await load('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js');zx=window.ZXing;const hints=new Map();hints.set(zx.DecodeHintType.TRY_HARDER,true);const r=new zx.MultiFormatReader();r.setHints(hints);det={zx:r};window.__scanMode='zxing'}catch(e){det=false;window.__scanMode='none'}
 return det;
}
function frame(){const v=L.S.video;const w=v.videoWidth,h=v.videoHeight;if(!w)return null;const c=document.createElement('canvas');const sc=Math.min(1,960/Math.max(w,h));c.width=Math.round(w*sc);c.height=Math.round(h*sc);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c}
async function readCodes(){
 const d=await ensureDetector();if(!d)return[];const c=frame();if(!c)return[];
 if(d.detect){const r=await d.detect(c);return r.map(x=>({text:x.rawValue,format:x.format}))}
 try{const lum=new zx.HTMLCanvasElementLuminanceSource(c);const bm=new zx.BinaryBitmap(new zx.HybridBinarizer(lum));const r=d.zx.decode(bm);return[{text:r.getText(),format:zx.BarcodeFormat[r.getBarcodeFormat()]}]}catch(e){return[]}
}
function classify(t,f){
 if(/^https?:\/\//i.test(t))return{type:'link',label:'رابط ويب',val:t};
 if(/^WIFI:/i.test(t)){const m=t.match(/S:((?:\\.|[^;])*)/i),p=t.match(/P:((?:\\.|[^;])*)/i);return{type:'wifi',label:'شبكة واي فاي',val:'الاسم: '+(m?m[1]:'?')+(p?' | الباسورد: '+p[1]:'')}}
 if(/^tel:/i.test(t))return{type:'tel',label:'رقم تليفون',val:t.slice(4)};
 if(/^mailto:/i.test(t))return{type:'mail',label:'إيميل',val:t.slice(7)};
 if(/^smsto?:/i.test(t))return{type:'sms',label:'رسالة SMS',val:t};
 if(/^geo:/i.test(t))return{type:'geo',label:'موقع على الخريطة',val:t};
 if(/^BEGIN:VCARD/i.test(t)){const n=t.match(/FN:(.*)/i),tel=t.match(/TEL[^:]*:(.*)/i);return{type:'vcard',label:'كارت جهة اتصال',val:(n?n[1]:'')+(tel?' - '+tel[1]:'')}}
 if(/^\d{8,14}$/.test(t)&&/EAN|UPC|ean|upc|code/i.test(f||'ean'))return{type:'product',label:'باركود منتج ('+(f||'')+')',val:t};
 return{type:'text',label:'نص',val:t};
}
const BC_TTL=30*864e5,BC_NEG=864e5;
function bcGet(c){try{const o=JSON.parse(localStorage.getItem('lq_bc_'+c)||'null');if(!o)return undefined;if(Date.now()-o.t>(o.v?BC_TTL:BC_NEG)){localStorage.removeItem('lq_bc_'+c);return undefined}return o.v}catch(e){return undefined}}
function bcPut(c,v){try{localStorage.setItem('lq_bc_'+c,JSON.stringify({t:Date.now(),v:v||null}))}catch(e){}}
async function fetchJ(url,ms,hdr){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms||7000);try{const r=await fetch(url,{signal:ac.signal,headers:hdr||{}});if(!r.ok&&r.status!==404)throw new Error('http '+r.status);return await r.json()}finally{clearTimeout(t)}}
const SRC={food:'Open Food Facts',beauty:'Open Beauty Facts',products:'Open Products Facts',book:'Open Library'};
async function openDbs(code){
 const dbs=[['food','https://world.openfoodfacts.org'],['beauty','https://world.openbeautyfacts.org'],['products','https://world.openproductsfacts.org']];
 const jobs=dbs.map(([k,u])=>fetchJ(u+'/api/v2/product/'+code+'.json?fields=product_name,product_name_ar,brands,quantity,categories,image_front_small_url',7000).then(j=>{if(j&&j.status===1&&j.product){const p=j.product;return{db:k,src:SRC[k],name:p.product_name_ar||p.product_name||'',brand:p.brands||'',qty:p.quantity||'',cat:(p.categories||'').split(',').slice(0,3).join('، '),img:p.image_front_small_url||''}}return null}).catch(()=>null));
 if(/^97[89]\d{10}$/.test(code))jobs.push(fetchJ('https://openlibrary.org/api/books?bibkeys=ISBN:'+code+'&format=json&jscmd=data',7000).then(j=>{const b=j&&j['ISBN:'+code];return b?{db:'book',src:SRC.book,name:b.title||'',brand:(b.authors||[]).map(x=>x.name).join('، '),qty:b.number_of_pages?b.number_of_pages+' صفحة':'',cat:(b.subjects||[]).slice(0,3).map(x=>x.name).join('، ')}:null}).catch(()=>null));
 const r=await Promise.all(jobs);return r.find(x=>x&&x.name)||null;
}
const SKIP=/barcodelookup|upcitemdb|go-upc|isbndb|17track|ordertracker|gs1\.|duckduckgo|bing\.com|google\.|youtube|facebook|tiktok|wikipedia/i;
function cleanTitle(t){return String(t||'').replace(/^\s*سعر\s+/,'').replace(/\s+price\s*$/i,'').replace(/\s*[|\-–—]\s*(Price|Prices|سعر|Drugex|Dawaa|Egypt|مصر).*$/i,'').replace(/\s*\|.*$/,'').replace(/\s+/g,' ').trim()}
async function webLookup(code){
 const deadline=new Promise(r=>setTimeout(()=>r(null),14000));
 return Promise.race([webLookupInner(code),deadline]);
}
async function webLookupInner(code){
 const J=(u,ms)=>fetchJ('https://r.jina.ai/'+u,ms||9000,{Accept:'application/json'});
 const re=new RegExp('(^|\\D)'+code+'(\\D|$)');
 const BAD=/duckduckgo\.com|brave\.com|bing\.com|r\.jina\.ai|google\.|youtube|facebook|tiktok|pinterest|amazon\.|ebay\./i;
 const parse=md=>{const o=[];for(const m of String(md||'').matchAll(/\[([^\]\n]{3,140})\]\((https?:\/\/[^)\s]+)\)/g)){
   let u=m[2];const mm=u.match(/[?&]uddg=([^&]+)/);if(mm){try{u=decodeURIComponent(mm[1])}catch(e){}}
   if(!u||SKIP.test(u)||BAD.test(u))continue;
   o.push({title:m[1],url:u});
  }return o};
 const ENG=[
  q=>'https://lite.duckduckgo.com/lite/?q='+encodeURIComponent(q),
  q=>'https://search.brave.com/search?q='+encodeURIComponent(q),
  q=>'https://html.duckduckgo.com/html/?q='+encodeURIComponent(q)
 ];
 const run=u=>J(u).then(sr=>parse(sr&&sr.data&&sr.data.content)).catch(()=>[]);
 const grab=async(i1,i2)=>{const l=await Promise.all([run(ENG[i1](code)),run(ENG[i2]('barcode '+code))]);const o=[];for(const x of l)for(const c of x)if(!o.some(y=>y.url===c.url))o.push(c);return o};
 let cands=await grab(0,1);
 if(!cands.length)cands=await grab(2,0);
 if(!cands.length)cands=await grab(1,2);
 if(!cands.length)return null;
 const check=c=>J(c.url).then(r=>{const d=r&&r.data;if(!d)throw 0;const txt=String(d.content||'')+' '+String(d.title||'');if(!re.test(txt))throw 0;
  const man=(txt.match(/(?:Manufacturer|الشركة المصنعة|المصنع)[:\s]+([^\n|]{2,40})/i)||[])[1];
  const pr=(txt.match(/([\d.,]{1,8})\s*(?:EGP|جنيه|ج\.م)/i)||[])[1];
  let host='';try{host=new URL(c.url).hostname.replace(/^www\./,'')}catch(e){}
  return{db:'web',src:host,name:cleanTitle(d.title||c.title),brand:(man||'').trim(),qty:'',cat:'',price:pr?pr+' ج.م':'',url:c.url,web:1}});
 try{return await Promise.any(cands.slice(0,6).map(check))}catch(e){return null}
}
async function lookup(code,onStage){
 const c=bcGet(code);if(c)return Object.assign({cached:1},c);
 if(c===null)return null;
 const neg=false;
 if(navigator.onLine===false)return{offline:1};
 let r=await openDbs(code);
 if(!r&&!neg){onStage&&onStage('web');try{r=await webLookup(code)}catch(e){r=null}}
 if(r||!neg)bcPut(code,r);
 return r;
}
async function gtx(text,tl){
 const u='https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl='+tl+'&dt=t&q='+encodeURIComponent(text.slice(0,1800));
 const ac=new AbortController();const to=setTimeout(()=>ac.abort(),6000);
 try{const r=await fetch(u,{signal:ac.signal,cache:'no-store'});if(!r.ok)throw new Error('http '+r.status);
  const j=await r.json();const segs=j&&j[0];if(!segs||!segs.length)throw new Error('bad');
  return{text:segs.map(s=>s[0]||'').join(''),src:(j[2]||'').slice(0,2)};
 }finally{clearTimeout(to)}
}
async function translate(t){
 if(isArabicText(t))return{same:true};
 try{const g=await gtx(t,'ar');if(g&&g.text&&g.text.trim())return{text:g.text,by:'Google'}}catch(e){}
 try{const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(t.slice(0,480))+'&langpair=Autodetect|ar');const j=await r.json();const o=j&&j.responseData&&j.responseData.translatedText;if(o&&!/MYMEMORY WARNING|INVALID/i.test(o))return{text:o,by:'MyMemory'};return{err:'الخدمة رفضت الترجمة (حد الاستخدام المجاني)'}}catch(e){return{err:'محتاج إنترنت للترجمة'}}
}
function show(html){card.innerHTML=html;card.classList.add('show')}
async function showCode(c){
 const k=classify(c.text,c.format);const key=c.text;if(key===last)return;last=key;
 let h=`<div class="k">اتقرأ من ${esc(c.format||'كود')} </div><b>${esc(k.label)}</b><div style="word-break:break-all">${esc(k.val)}</div><div class="row" id="scr"></div><div id="scx"></div>`;
 show(h);const row=$('scr'),x=$('scx');
 const add=(t,fn,g)=>{const b=document.createElement('button');if(g)b.className='g';b.textContent=t;b.onclick=fn;row.appendChild(b)};
 if(k.type==='link')add('فتح الرابط',()=>{if(confirm('فتح الرابط؟\n'+k.val))window.open(k.val,'_blank','noopener')});
 if(k.type==='tel')add('اتصال',()=>location.href='tel:'+k.val);
 if(k.type==='product'){x.innerHTML='<div class="tr">بدوّر على المنتج أونلاين...</div>';lookup(k.val,st=>{if(st==='web')x.innerHTML='<div class="tr">مش في القواعد المفتوحة، بدوّر في مواقع الويب (مصري/محلي)...</div>'}).then(p=>{if(p&&p.offline){x.innerHTML='<div class="tr">مفيش إنترنت دلوقتي. الباركود اتقرا والبحث محتاج إنترنت.</div>';return}
  x.innerHTML=p?`<div class="tr"><b>${esc(p.name)}</b><br>${p.brand?'الماركة/الشركة: '+esc(p.brand)+'<br>':''}${p.qty?'الكمية: '+esc(p.qty)+'<br>':''}${p.cat?'النوع: '+esc(p.cat)+'<br>':''}${p.price?'السعر: '+esc(p.price)+'<br>':''}<div class="k">المصدر: ${esc(p.src)}${p.web?' (نتيجة من الويب، اتأكد إن الباركود نفسه مكتوب في الصفحة، ممكن تكون غير دقيقة)':''}${p.cached?' · محفوظ على الجهاز':''}</div></div>`:'<div class="tr">ملقيتش المنتج ده في أي مصدر مجاني (القواعد المفتوحة ومواقع الويب). ممكن الباركود محلي ومش متسجل أونلاين.</div>'}).catch(()=>{x.innerHTML='<div class="tr">حصلت مشكلة في البحث. جرّب تاني.</div>'})}
 if(k.type==='text'||k.type==='link'||k.type==='sms'||k.type==='vcard')add('ترجم للعربي',async()=>{x.innerHTML='<div class="tr">بترجم...</div>';const r=await translate(k.val);x.innerHTML='<div class="tr">'+(r.same?'النص عربي أصلا':r.text?esc(r.text)+'<div class="k">ترجمة آلية عبر MyMemory (محتاج إنترنت، ممكن تغلط)</div>':esc(r.err))+'</div>'});
 add('نسخ',()=>navigator.clipboard&&navigator.clipboard.writeText(k.val),true);add('إغلاق',()=>{card.classList.remove('show');last=''},true);
}
async function tick(){
 if(!on||busy||L.S.busy)return;busy=true;
 try{
  const codes=await readCodes();if(codes.length)await showCode(codes[0]);
  if('FaceDetector' in window&&!codes.length){try{const fd=window.__fd||(window.__fd=new FaceDetector({fastMode:true}));const c=frame();const f=await fd.detect(c);if(f.length&&!card.classList.contains('show'))show(`<b>وجوه: ${f.length}</b><div class="k">اتكشفت بالجهاز</div>`)}catch(e){}}
 }catch(e){}
 busy=false;
}
async function whatIs(kind){
 show('<div class="tr">بحمّل نموذج التعرف (مرة واحدة، محتاج إنترنت، حوالي 5-10 ميجا)...</div>');
 try{
  if(!window.cocoSsd){await load('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');await load('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js')}
  if(!window.__coco)window.__coco=await cocoSsd.load({base:'lite_mobilenet_v2'});
  const c=frame();const r=await window.__coco.detect(c,10);
  const good=r.filter(x=>x.score>.45);const ppl=good.filter(x=>x.class==='person').length;
  const names={};good.forEach(x=>{const n=COCO[x.class]||x.class;names[n]=(names[n]||0)+1});
  show(good.length?`<b>اللي ظاهر في الصورة</b><div>${Object.entries(names).map(([n,c])=>esc(n)+(c>1?' ×'+c:'')).join('، ')}</div>${ppl?'<div>أشخاص: '+ppl+'</div>':''}<div class="k">تعرف بالذكاء الاصطناعي على الجهاز (80 نوع أشياء فقط، ممكن يغلط)</div><div class="row"><button class="g" id="scc">إغلاق</button></div>`:'<div class="tr">مش قادر أحدد حاجة واضحة. قرّب وثبّت الكاميرا.</div><div class="row"><button class="g" id="scc">إغلاق</button></div>');
  const b=$('scc');if(b)b.onclick=()=>card.classList.remove('show');
 }catch(e){show('<div class="tr">محتاج إنترنت لتحميل نموذج التعرف أول مرة.</div><div class="row"><button class="g" id="scc">إغلاق</button></div>');$('scc').onclick=()=>card.classList.remove('show')}
}
async function readText(){
 show('<div class="tr">بقرأ النص... (لو أول مرة ممكن ياخد شوية)</div>');
 try{
  const hasTD=('TextDetector' in window);
  if(!hasTD)show('<div class="tr">بحمّل قارئ النص (مرة واحدة، محتاج إنترنت)...</div>');
  const base=prep(L.S.video,1500);
  if(!base)throw new Error('no frame');
  const ang=skewAngle(base,18,2);
  let lines=await ocrLines(deskew(base,ang),'eng+ara',56);
  if(!hasTD&&scoreLines(lines)<420){
   for(const d of [ang-2,ang+2]){
    const l2=await ocrLines(deskew(base,d),'eng+ara',56);
    if(scoreLines(l2)>scoreLines(lines))lines=l2;
   }
  }
  if(!lines.length){show('<div class="tr">مقدرتش أقرا نص واضح. قرّب الكاميرا من النص، خلي النص مضوّي مش معكوس، وثبّت إيدك.</div><div class="row"><button class="g" id="scc">إغلاق</button></div>');$('scc').onclick=()=>card.classList.remove('show');return}
  const txt=lines.map(l=>l.t).join('\n');
  const sc=scriptOf(txt);
  last='';await showCode({text:txt,format:'نص من الصورة · '+(sc==='ar'?'عربي':'إنجليزي')});
 }catch(e){show('<div class="tr">قراءة النص محتاجة إنترنت أول مرة، وممكن متشتغلش على الموبايل ده.</div><div class="row"><button class="g" id="scc">إغلاق</button></div>');$('scc').onclick=()=>card.classList.remove('show')}
}
/* ---------- live camera translate (overlay) ---------- */
const ovc=document.createElement('canvas');ovc.id='trov';
ovc.style.cssText='position:fixed;inset:0;z-index:5;pointer-events:none;display:none;width:100%;height:100%';
document.body.appendChild(ovc);
const tbar=document.createElement('div');tbar.id='tbar';
tbar.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 62px);z-index:8;display:none;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:92vw';
tbar.innerHTML='<button class="pill" id="tdir" style="font-size:12px;padding:7px 11px">إنجليزي ← عربي</button><button class="pill" id="tstop" style="font-size:12px;padding:7px 11px">إيقاف</button><span class="pill" id="tst" style="font-size:11px;padding:7px 11px;opacity:.9">بيقرأ...</span>';
document.body.appendChild(tbar);
let trAngle=0,trOn=false,trDir='en2ar',trTimer=null,trBusy=false,trW={},trPrev=new Set(),trDrawn=new Set(),trCache={},trCanvasW=1,trCanvasH=1;
function trSt(t){const e=$('tst');if(e)e.textContent=t}
async function ensureTess(lang){
 if(trW[lang])return trW[lang];
 if(!window.Tesseract)await load('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
 const w=await Tesseract.createWorker(lang);trW[lang]=w;return w;
}
async function ocrLines(c,lang,minConf){
 const mc=minConf||62;
 if('TextDetector' in window){
  try{const td=new TextDetector();const r=await td.detect(c);
   return r.map(x=>({t:(x.rawValue||'').replace(/\s+/g,' ').trim(),box:{x0:x.boundingBox.x,y0:x.boundingBox.y,x1:x.boundingBox.x+x.boundingBox.width,y1:x.boundingBox.y+x.boundingBox.height},c:99}))
    .filter(o=>o.t&&!junk(o.t)).slice(0,16)}catch(e){return[]}
 }
 const w=await ensureTess(lang);const r=await w.recognize(c);
 const out=[];
 for(const l of (r.data.lines||[])){
  const t=(l.text||'').replace(/\s+/g,' ').trim();
  if(!t||junk(t))continue;
  let conf=l.confidence||0;
  const ws=(l.words||[]).filter(w=>w.text&&w.text.trim());
  if(ws.length){
   conf=ws.reduce((a,w)=>a+(w.confidence||0),0)/ws.length;
   if(!ws.some(w=>/[A-Za-z\u0600-\u06FF]{3,}/.test(w.text)&&w.confidence>=65))continue;
  }
  if(conf<mc)continue;
  out.push({t,box:l.bbox,c:conf});
 }
 out.sort((a,b)=>b.c-a.c);
 const keep=out.slice(0,16);
 keep.sort((a,b)=>(a.box.y0-b.box.y0)||(a.box.x0-b.box.x0));
 return keep;
}
function drawTr(items){
 const v=L.S.video;if(!v)return;const vw=v.videoWidth||1,vh=v.videoHeight||1;
 const el=$('view');if(!el)return;const r=el.getBoundingClientRect();
 const sc=Math.min(r.width/vw,r.height/vh);const dw=vw*sc,dh=vh*sc;
 const ox=r.left+(r.width-dw)/2,oy=r.top+(r.height-dh)/2;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 ovc.width=Math.round(innerWidth*dpr);ovc.height=Math.round(innerHeight*dpr);
 const x=ovc.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,innerWidth,innerHeight);
 const dz=Math.max(1,L.S.dz||1),f=1/dz,mir=L.S.facing==='user';
 const ang=(trAngle||0)*Math.PI/180,ca=Math.cos(-ang),sa=Math.sin(-ang),hcx=trCanvasW/2,hcy=trCanvasH/2;
 const inv=(px,py)=>{const dx=px-hcx,dy=py-hcy;return[hcx+dx*ca-dy*sa,hcy+dx*sa+dy*ca]};
 for(const it of items){
  if(!it.t)continue;
  const b=it.box;
  const p0=inv(b.x0,b.y0),p1=inv(b.x1,b.y1);
  const rx0=Math.min(p0[0],p1[0]),rx1=Math.max(p0[0],p1[0]),ry0=Math.min(p0[1],p1[1]),ry1=Math.max(p0[1],p1[1]);
  let a0=(rx0/trCanvasW-(1-f)/2)*dz,a1=(rx1/trCanvasW-(1-f)/2)*dz;
  const c0=(ry0/trCanvasH-(1-f)/2)*dz,c1=(ry1/trCanvasH-(1-f)/2)*dz;
  if(mir){const t=1-a0;a0=1-a1;a1=t}
  let X0=ox+a0*dw,X1=ox+a1*dw,Y0=oy+c0*dh,Y1=oy+c1*dh;
  if(X1<X0){const t=X0;X0=X1;X1=t}
  if(X0<-40||X1>innerWidth+40||Y1<0||Y0>innerHeight)continue;
  const bw=Math.max(28,X1-X0),bh=Math.max(14,Y1-Y0);
  const hLine=Math.max(8,Math.abs(b.y1-b.y0)*(dh/trCanvasH)*dz);
  let fs=Math.max(10,Math.min(26,hLine*.95));
  const F=z=>'700 '+z.toFixed(1)+'px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif';
  x.font=F(fs);
  let tw=x.measureText(it.t).width;
  if(tw>bw*1.18&&tw>0){fs=Math.max(9,fs*(bw*1.18/tw));x.font=F(fs);tw=x.measureText(it.t).width}
  const padX=7,padY=Math.max(3,fs*.2);
  const boxW=Math.min(innerWidth-10,tw+padX*2),boxH=Math.min(hLine*1.25,Math.max(fs+padY*2,hLine));
  const bx=Math.max(5,Math.min(innerWidth-boxW-5,X0));
  const by=Math.max(5,Math.min(innerHeight-boxH-5,Y0+bh/2-boxH/2));
  x.save();x.beginPath();
  if(x.roundRect)x.roundRect(bx,by,boxW,boxH,Math.min(9,boxH/2));else x.rect(bx,by,boxW,boxH);
  x.fillStyle='rgba(24,16,12,.86)';x.fill();
  x.strokeStyle='rgba(242,166,90,.6)';x.lineWidth=1;x.stroke();
  const rtl=AR.test(it.t);
  x.fillStyle='#fff6ec';x.textBaseline='middle';x.textAlign=rtl?'right':'left';
  x.fillText(it.t,rtl?bx+boxW-padX:bx+padX,by+boxH/2+1,boxW-padX*2);
  x.restore();
 }
}
async function trTick(){
 if(!trOn||trBusy)return;if(L.S.busy)return;
 trBusy=true;
 try{
  const base=prep(L.S.video,1400);
  if(!base)return;
  trAngle=skewAngle(base,16,2);
  const c=deskew(base,trAngle);
  trCanvasW=c.width;trCanvasH=c.height;
  const lang=trDir==='en2ar'?'eng':'ara';
  const lines=await ocrLines(c,lang,57);
  if(!trOn){trBusy=false;return}
  if(!lines.length){drawTr([]);trDrawn=new Set();trPrev=new Set();trSt('مفيش نص واضح · قرّب الكاميرا من النص');trBusy=false;return}
  const cur=new Set(lines.map(l=>l.t));
  const showLines=lines.filter(l=>trPrev.has(l.t)||trDrawn.has(l.t));
  trPrev=cur;
  if(!showLines.length){trSt('بيثبّت النص...');trBusy=false;return}
  const tl=trDir==='en2ar'?'ar':'en';
  const joined=showLines.map(l=>l.t).join('\n');
  let parts=trCache[trDir+'|'+joined];
  if(!parts){
   const res=await gtx(joined,tl);
   parts=res.text.split('\n').map(s=>s.trim());
   if(parts.length!==showLines.length)parts=[res.text.trim()];
   trCache[trDir+'|'+joined]=parts;
   const keys=Object.keys(trCache);if(keys.length>120)keys.slice(0,60).forEach(k=>delete trCache[k]);
  }
  const items=showLines.map((l,i)=>({box:l.box,t:(parts[i]||'').trim()}));
  drawTr(items);
  trDrawn=new Set(showLines.map(l=>l.t));
  trSt('ترجمة مباشرة · '+(trDir==='en2ar'?'إنجليزي ← عربي':'عربي ← إنجليزي'));
 }catch(e){trSt('الترجمة محتاجة إنترنت')}
 trBusy=false;
}
function trStop(){
 trOn=false;trAngle=0;clearInterval(trTimer);trTimer=null;
 ovc.style.display='none';tbar.style.display='none';
 const x=ovc.getContext('2d');x&&x.clearRect(0,0,ovc.width,ovc.height);
 trPrev=new Set();trDrawn=new Set();
}
function trStart(){
 trOn=true;ovc.style.display='block';tbar.style.display='flex';card.classList.remove('show');last='';
 trPrev=new Set();trDrawn=new Set();
 trSt('بحمّل قارئ النص (مرة واحدة)...');
 trTick();clearInterval(trTimer);trTimer=setInterval(trTick,1500);
}

/* ---------- document scan mode (PDF / Word / Excel) ---------- */
let docPages=[];
async function ensureDoc(){
 if(!window.LQDOC){try{await load('doc.js')}catch(e){return null}}
 return window.LQDOC||null
}
function docRender(){
 const thumbs=docPages.map((p,i)=>'<img data-i="'+i+'" src="'+p.thumb+'" style="width:54px;height:54px;object-fit:cover;border-radius:8px;margin:3px;border:1px solid #ffffff33">').join('');
 show('<b>مستند · '+docPages.length+' صفحة</b><div class="k">صوّر كل صفحة وهي مسطّحة، والنص في نص الصورة. اضغط على صورة صغيرة عشان تشيلها.</div><div style="display:flex;flex-wrap:wrap;margin:6px 0">'+(thumbs||'<span class="k">لسه مفيش صفحات</span>')+'</div><div class="row" id="drow"></div><div id="dx"></div>');
 const row=$('drow');
 const add=(t,fn,g)=>{const b=document.createElement('button');if(g)b.className='g';b.textContent=t;b.onclick=fn;row.appendChild(b)};
 add('📸 صوّر صفحة',()=>docCapture());
 if(docPages.length){
  add('PDF',()=>docExport('pdf'));
  add('Word',()=>docExport('docx'));
  add('Excel',()=>docExport('xlsx'));
  add('مسح الكل',()=>{docPages=[];docRender()},true);
 }
 add('إغلاق',()=>card.classList.remove('show'),true);
 card.querySelectorAll('img[data-i]').forEach(im=>{im.onclick=()=>{docPages.splice(+im.getAttribute('data-i'),1);docRender()}});
}
function docCapture(){
 const v=L.S.video;
 if(!v||!v.videoWidth){show('<div class="tr">الكاميرا لسه مش جاهزة.</div>');return}
 const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
 const t=document.createElement('canvas');t.width=120;t.height=Math.max(1,Math.round(120*c.height/c.width));
 t.getContext('2d').drawImage(c,0,0,t.width,t.height);
 docPages.push({canvas:c,thumb:t.toDataURL('image/jpeg',.6)});
 docRender();
}
async function saveFile(blob,name){
 window.__lqLastBlob=blob;
 try{
  if(navigator.canShare&&typeof File!=='undefined'){
   const f=new File([blob],name,{type:blob.type||'application/octet-stream'});
   if(navigator.canShare({files:[f]})){await navigator.share({files:[f]});return 'share'}
  }
 }catch(e){}
 const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.style.display='none';
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},8000);
 return 'download';
}
async function docExport(kind){
 const D=await ensureDoc();
 if(!D){$('dx').innerHTML='<div class="tr">محرك التصدير محتاج إنترنت أول مرة.</div>';return}
 $('dx').innerHTML='<div class="tr">بجهّز الملف... (القراءة ممكن تاخد شوية)</div>';
 const ts=new Date().toISOString().slice(0,10);
 try{
  if(kind==='pdf'){
   const pages=[];
   for(const p of docPages){
    const blob=await new Promise(r=>p.canvas.toBlob(r,'image/jpeg',.85));
    pages.push({w:p.canvas.width,h:p.canvas.height,bytes:new Uint8Array(await blob.arrayBuffer())});
   }
   await saveFile(D.pdfFromJpegs(pages),'laqta-'+ts+'.pdf');
  }else{
   const lines=[];let ar=0;
   for(const p of docPages){
    const base=prep(p.canvas,1600);if(!base)continue;
    const a=skewAngle(base,18,2);
    const ls=await ocrLines(deskew(base,a),'eng+ara',56);
    for(const l of ls){lines.push(l.t);if(scriptOf(l.t)==='ar')ar++}
   }
   if(!lines.length){$('dx').innerHTML='<div class="tr">مقدرتش أقرا نص في الصفحات. جرّب تصوّر أقرب للنص.</div>';return}
   if(kind==='docx')await saveFile(D.docxFromLines(lines,ar>lines.length/2),'laqta-'+ts+'.docx');
   else await saveFile(D.xlsxFromRows(lines.map(t=>t.split(/\s{2,}|\t+/).filter(Boolean))),'laqta-'+ts+'.xlsx');
  }
  $('dx').innerHTML='<div class="tr">تم تجهيز الملف.</div>';
 }catch(e){$('dx').innerHTML='<div class="tr">حصلت مشكلة في التصدير: '+esc(String(e&&e.message||e))+'</div>'}
}
const bar=document.querySelector('.top');
function mk(t,fn){const b=document.createElement('button');b.className='pill';b.textContent=t;b.style.display='none';b.onclick=fn;$('modes').appendChild(b);return b}
const bWhat=mk('ما هذا؟',()=>whatIs());const bTxt=mk('اقرأ نص',()=>readText());
const bDoc=mk('مستند',()=>{docRender()});
const bTr=mk('ترجم مباشر',()=>{if(trOn)trStop();else trStart()});
$('tdir').onclick=()=>{trDir=trDir==='en2ar'?'ar2en':'en2ar';$('tdir').textContent=trDir==='en2ar'?'إنجليزي ← عربي':'عربي ← إنجليزي';trLastText='';trLastParts=null;trTick()};
$('tstop').onclick=()=>trStop();
btn.onclick=()=>{on=!on;btn.classList.toggle('on',on);bWhat.style.display=bTxt.style.display=bTr.style.display=bDoc.style.display=on?'':'none';last='';if(on){ensureDetector();timer=setInterval(tick,700);show('<div class="tr">وجّه الكاميرا على QR أو باركود، أو اضغط "ما هذا؟" / "اقرأ نص".</div>')}else{clearInterval(timer);card.classList.remove('show');trStop()}};
window.LS={docCapture,docExport,docRender,classify,lookup,translate,readCodes,tick,ensureDetector,trStart,trStop,trTick,gtx,ocrLines,prep,skewAngle,deskew,junk,scriptOf};
})();
