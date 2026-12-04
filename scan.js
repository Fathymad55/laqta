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
 const J=u=>fetchJ('https://r.jina.ai/'+u,13000,{Accept:'application/json'});
 const re=new RegExp('(^|\\D)'+code+'(\\D|$)');
 const search=q=>J('https://duckduckgo.com/html/?q='+encodeURIComponent(q)).then(sr=>{const md=(sr&&sr.data&&sr.data.content)||'';const o=[];for(const m of md.matchAll(/^## \[([^\]]+)\]\((https:\/\/duckduckgo\.com\/l\/\?uddg=([^&)]+)[^)]*)\)/gm)){let u='';try{u=decodeURIComponent(m[3])}catch(e){}if(u&&!SKIP.test(u))o.push({title:m[1],url:u})}return o}).catch(()=>[]);
 const lists=await Promise.all([search(code),search('barcode '+code)]);
 const cands=[];for(const l of lists)for(const c of l)if(!cands.some(x=>x.url===c.url))cands.push(c);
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
 if(AR.test(t))return{same:true};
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
 show('<div class="tr">بقرأ النص...</div>');
 try{
  let txt='';
  if('TextDetector' in window){const td=new TextDetector();const r=await td.detect(frame());txt=r.map(x=>x.rawValue).join('\n')}
  else{show('<div class="tr">بحمّل قارئ النص (مرة واحدة، محتاج إنترنت، حوالي 15 ميجا)...</div>');await load('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');const r=await Tesseract.recognize(frame(),'ara+eng');txt=r.data.text}
  txt=txt.trim();if(!txt){show('<div class="tr">مفيش نص واضح. قرّب وثبّت.</div><div class="row"><button class="g" id="scc">إغلاق</button></div>');$('scc').onclick=()=>card.classList.remove('show');return}
  last='';await showCode({text:txt,format:'نص من الصورة'});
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
let trOn=false,trDir='en2ar',trTimer=null,trBusy=false,trW={},trLastText='',trLastParts=null,trCanvasW=1,trCanvasH=1;
function trSt(t){const e=$('tst');if(e)e.textContent=t}
async function ensureTess(lang){
 if(trW[lang])return trW[lang];
 if(!window.Tesseract)await load('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
 const w=await Tesseract.createWorker(lang);trW[lang]=w;return w;
}
async function ocrLines(c,lang){
 if('TextDetector' in window){try{const td=new TextDetector();const r=await td.detect(c);
  return r.filter(x=>x.rawValue&&x.rawValue.trim().length>1).map(x=>({t:x.rawValue.trim(),box:{x0:x.boundingBox.x,y0:x.boundingBox.y,x1:x.boundingBox.x+x.boundingBox.width,y1:x.boundingBox.y+x.boundingBox.height}}))}catch(e){return[]}}
 const w=await ensureTess(lang);const r=await w.recognize(c);
 return (r.data.lines||[]).filter(l=>l.confidence>=45&&l.text.trim().length>1).map(l=>({t:l.text.trim(),box:l.bbox}));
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
 for(const it of items){
  if(!it.t)continue;
  const b=it.box;
  let a0=(b.x0/trCanvasW-(1-f)/2)*dz,a1=(b.x1/trCanvasW-(1-f)/2)*dz;
  const c0=(b.y0/trCanvasH-(1-f)/2)*dz,c1=(b.y1/trCanvasH-(1-f)/2)*dz;
  if(mir){const t=1-a0;a0=1-a1;a1=t}
  let X0=ox+a0*dw,X1=ox+a1*dw,Y0=oy+c0*dh,Y1=oy+c1*dh;
  if(X1<X0){const t=X0;X0=X1;X1=t}
  if(X0<-40||X1>innerWidth+40||Y1<0||Y0>innerHeight)continue;
  const bw=Math.max(28,X1-X0),bh=Math.max(14,Y1-Y0);
  let fs=Math.max(11,Math.min(30,bh*.8));
  const F=z=>'700 '+z.toFixed(1)+'px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif';
  x.font=F(fs);
  let tw=x.measureText(it.t).width;
  if(tw>bw*1.18&&tw>0){fs=Math.max(9,fs*(bw*1.18/tw));x.font=F(fs);tw=x.measureText(it.t).width}
  const padX=7,padY=Math.max(3,fs*.2);
  const boxW=Math.min(innerWidth-10,tw+padX*2),boxH=Math.max(fs+padY*2,bh*.94);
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
  const c=frame();if(!c)return;
  trCanvasW=c.width;trCanvasH=c.height;
  const lang=trDir==='en2ar'?'eng':'ara';
  if(!window.__trTold){window.__trTold=1;trSt('بحمّل قارئ النص (مرة واحدة)...')}
  const lines=await ocrLines(c,lang);
  if(!trOn){trBusy=false;return}
  if(!lines.length){drawTr([]);trSt('مفيش نص واضح · قرّب الكاميرا');trBusy=false;return}
  const joined=lines.map(l=>l.t).join('\n');
  let parts=null;
  if(joined===trLastText&&trLastParts)parts=trLastParts;
  else{
   const tl=trDir==='en2ar'?'ar':'en';
   const res=await gtx(joined,tl);
   parts=res.text.split('\n').map(s=>s.trim());
   if(parts.length!==lines.length)parts=null;
   trLastText=joined;trLastParts=parts;
  }
  const items=lines.map((l,i)=>({box:l.box,t:parts?(parts[i]||''):''}));
  if(!parts&&items.length)items[0].t=(trLastParts||[]).length?'':joined;
  if(!parts){const tl=trDir==='en2ar'?'ar':'en';const res=await gtx(joined,tl);items[0].t=res.text.trim();items.length=1}
  drawTr(items);
  trSt('ترجمة مباشرة · '+(trDir==='en2ar'?'إنجليزي ← عربي':'عربي ← إنجليزي'));
 }catch(e){trSt('الترجمة محتاجة إنترنت')}
 trBusy=false;
}
function trStop(){
 trOn=false;clearInterval(trTimer);trTimer=null;
 ovc.style.display='none';tbar.style.display='none';
 const x=ovc.getContext('2d');x&&x.clearRect(0,0,ovc.width,ovc.height);
 trLastText='';trLastParts=null;
}
function trStart(){
 trOn=true;ovc.style.display='block';tbar.style.display='flex';card.classList.remove('show');last='';
 trSt('بحمّل قارئ النص (مرة واحدة)...');
 trTick();clearInterval(trTimer);trTimer=setInterval(trTick,1500);
}
const bar=document.querySelector('.top');
function mk(t,fn){const b=document.createElement('button');b.className='pill';b.textContent=t;b.style.display='none';b.onclick=fn;$('modes').appendChild(b);return b}
const bWhat=mk('ما هذا؟',()=>whatIs());const bTxt=mk('اقرأ نص',()=>readText());
const bTr=mk('ترجم مباشر',()=>{if(trOn)trStop();else trStart()});
$('tdir').onclick=()=>{trDir=trDir==='en2ar'?'ar2en':'en2ar';$('tdir').textContent=trDir==='en2ar'?'إنجليزي ← عربي':'عربي ← إنجليزي';trLastText='';trLastParts=null;trTick()};
$('tstop').onclick=()=>trStop();
btn.onclick=()=>{on=!on;btn.classList.toggle('on',on);bWhat.style.display=bTxt.style.display=bTr.style.display=on?'':'none';last='';if(on){ensureDetector();timer=setInterval(tick,700);show('<div class="tr">وجّه الكاميرا على QR أو باركود، أو اضغط "ما هذا؟" / "اقرأ نص".</div>')}else{clearInterval(timer);card.classList.remove('show');trStop()}};
window.LS={classify,lookup,translate,readCodes,tick,ensureDetector,trStart,trStop,trTick,gtx};
})();
