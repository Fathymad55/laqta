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
async function lookup(code){
 const dbs=[['food','https://world.openfoodfacts.org'],['beauty','https://world.openbeautyfacts.org'],['products','https://world.openproductsfacts.org']];
 for(const [k,u] of dbs){try{const r=await fetch(u+'/api/v2/product/'+code+'.json?fields=product_name,product_name_ar,brands,quantity,categories');const j=await r.json();if(j.status===1&&j.product){const p=j.product;return{db:k,name:p.product_name_ar||p.product_name||'(بدون اسم)',brand:p.brands||'',qty:p.quantity||'',cat:(p.categories||'').split(',').slice(0,3).join('، ')}}}catch(e){}}
 return null;
}
async function translate(t){
 if(AR.test(t))return{same:true};
 try{const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(t.slice(0,480))+'&langpair=Autodetect|ar');const j=await r.json();const o=j&&j.responseData&&j.responseData.translatedText;if(o&&!/MYMEMORY WARNING|INVALID/i.test(o))return{text:o};return{err:'الخدمة رفضت الترجمة (حد الاستخدام المجاني)'}}catch(e){return{err:'محتاج إنترنت للترجمة'}}
}
function show(html){card.innerHTML=html;card.classList.add('show')}
async function showCode(c){
 const k=classify(c.text,c.format);const key=c.text;if(key===last)return;last=key;
 let h=`<div class="k">اتقرأ من ${esc(c.format||'كود')} (بدون إنترنت)</div><b>${esc(k.label)}</b><div style="word-break:break-all">${esc(k.val)}</div><div class="row" id="scr"></div><div id="scx"></div>`;
 show(h);const row=$('scr'),x=$('scx');
 const add=(t,fn,g)=>{const b=document.createElement('button');if(g)b.className='g';b.textContent=t;b.onclick=fn;row.appendChild(b)};
 if(k.type==='link')add('فتح الرابط',()=>{if(confirm('فتح الرابط؟\n'+k.val))window.open(k.val,'_blank','noopener')});
 if(k.type==='tel')add('اتصال',()=>location.href='tel:'+k.val);
 if(k.type==='product'){x.innerHTML='<div class="tr">بدور على المنتج في قواعد البيانات المفتوحة...</div>';lookup(k.val).then(p=>{x.innerHTML=p?`<div class="tr"><b>${esc(p.name)}</b><br>${p.brand?'الماركة: '+esc(p.brand)+'<br>':''}${p.qty?'الكمية: '+esc(p.qty)+'<br>':''}${p.cat?'النوع: '+esc(p.cat):''}<div class="k">المصدر: Open Food/Beauty/Products Facts (مفتوحة، ممكن تكون ناقصة)</div></div>`:'<div class="tr">المنتج مش موجود في القواعد المفتوحة (ناقصة لبعض المنتجات المحلية).</div>'}).catch(()=>{x.innerHTML='<div class="tr">محتاج إنترنت للبحث عن المنتج.</div>'})}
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
const bar=document.querySelector('.top');
function mk(t,fn){const b=document.createElement('button');b.className='pill';b.textContent=t;b.style.display='none';b.onclick=fn;$('modes').appendChild(b);return b}
const bWhat=mk('ما هذا؟',()=>whatIs());const bTxt=mk('اقرأ نص',()=>readText());
btn.onclick=()=>{on=!on;btn.classList.toggle('on',on);bWhat.style.display=bTxt.style.display=on?'':'none';last='';if(on){ensureDetector();timer=setInterval(tick,700);show('<div class="tr">وجّه الكاميرا على QR أو باركود، أو اضغط "ما هذا؟" / "اقرأ نص".</div>')}else{clearInterval(timer);card.classList.remove('show')}};
window.LS={classify,lookup,translate,readCodes,tick,ensureDetector};
})();
