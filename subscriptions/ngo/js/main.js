(()=>{
'use strict';
const C=window.DT1_CONFIG;
const $=i=>document.getElementById(i);
const T={2:'هنا كل شيء بنتكلم عنه: المحتويات',3:'01 نبذة',4:'نبذة عن DT1 ومشاركاتها',5:'التأسيس والخدمات',6:'البعض من مشاريعنا',7:'02 فريق العمل',8:'الهيكل التنظيمي لفريق العمل',9:'أ. مشعل البقمي، الرئيس التنفيذي',10:'03 نطاق العمل',11:'رحلة تجربة العميل',12:'04 الخدمات المقدمة',13:'الخدمات من 01 إلى 03',14:'الخدمات من 04 إلى 06',15:'الخدمات من 07 إلى 09',16:'الخدمات من 10 إلى 12',17:'الخدمات 13 و14',18:'05 آلية الدفع',19:'آلية الدفع: دفعة واحدة 38,400 ريال، أو دفعتان 21,600 ريال لكل دفعة، وتضاف رسوم تأسيس 8,000 ريال',20:'06 سياسة الاشتراك',22:'المستندات',24:'الله يطيّب حظك: بيانات التواصل'};
const pg=n=>`<button type="button" class="pg" aria-label="تكبير: ${T[n]}"><img src="img/${String(n).padStart(2,'0')}.webp" alt="${T[n]}" width="1800" height="900" loading="lazy"></button>`;
$('slides').innerHTML=Object.keys(T).filter(n=>n<21).map(n=>pg(+n)).join('');
$('docs').innerHTML=pg(22);$('end').innerHTML=pg(24);
document.addEventListener('click',e=>{const b=e.target.closest('.pg');if(b){const i=b.firstChild;$('big').src=i.src;$('big').alt=i.alt;$('zoom').showModal()}});
$('close').onclick=()=>$('zoom').close();
const digits=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\s-]/g,'');
const val=()=>({name:$('f-name').value.trim().replace(/\s+/g,' '),cr:digits($('f-cr').value),ans:$('a-yes').checked?'نعم أوافق':$('a-no').checked?'لا أوافق':'',pay:$('a-no').checked?'':$('p-one').checked?'دفعة واحدة':$('p-two').checked?'دفعتان':''});
const PAY={'دفعة واحدة':'دفعة واحدة، 38,400 ريال','دفعتان':'دفعتان، 21,600 ريال لكل دفعة، الإجمالي 43,200 ريال'};
const check=v=>({name:v.name.length<3?'اكتب اسم المستفيد.':'',cr:/^\d{2,15}$/.test(v.cr)?'':'اكتب رقم السجل أو الترخيص بالأرقام.',ans:v.ans?'':'اختر نعم أوافق أو لا أوافق.',pay:v.ans==='نعم أوافق'&&!v.pay?'اختر طريقة السداد.':''});
const defs=new Map([...document.querySelectorAll('[data-f]')].map(e=>[e,e.textContent]));
const text=v=>`الرد على عرض الجمعيات من DT1
اسم المستفيد: ${v.name}
رقم السجل أو الترخيص: ${v.cr}
الرد: ${v.ans}${v.ans==='نعم أوافق'?' على العرض وعلى سياسة الاشتراك كاملة':''}${v.pay?`
طريقة السداد: ${PAY[v.pay]}
رسوم التأسيس: 8,000 ريال تُدفع مرة واحدة مع الدفعة الأولى`:''}
مدة الاتفاقية: 11 شهراً
وقت التعبئة: ${new Date().toLocaleString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',dateStyle:'medium',timeStyle:'short'})} بتوقيت الرياض`;
document.addEventListener('input',e=>{const v=val();
 for(const [el,d] of defs){const x=v[el.dataset.f];el.textContent=x||d;el.classList.toggle('blank',!x);el.style.textDecoration=x?'none':''}
 const k=e.target.id.startsWith('a-')?'ans':e.target.id.startsWith('p-')?'pay':e.target.id.slice(2);if($('e-'+k))$('e-'+k).textContent='';
 $('done').hidden=$('sent').hidden=true;
 $('payset').hidden=v.ans==='لا أوافق';
 $('send').textContent=v.ans==='لا أوافق'?'إرسال الرد عبر الإيميل':'إرسال الاعتماد عبر الإيميل'});
const go=e=>{const v=val(),r=check(v);let bad;
 for(const k in r){$('e-'+k).textContent=r[k];const f=$(k==='ans'?'a-yes':k==='pay'?'p-one':'f-'+k);f.setAttribute('aria-invalid',!!r[k]);if(r[k])bad=bad||f}
 if(bad){e.preventDefault();bad.focus({preventScroll:true});(bad.closest('.cover')||bad).scrollIntoView({block:bad.closest('.cover')?'start':'center',behavior:'instant'});return}
 const m=text(v);const E=encodeURIComponent,to=C.email,su=E((v.ans==='نعم أوافق'?'اعتماد عرض الجمعيات - ':'رد على عرض الجمعيات - ')+v.name),bo=E(m.replace(/\n/g,'\r\n'));
 $('send').href=`mailto:${to}?subject=${su}&body=${bo}`;$('gm').href=`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${bo}`;$('ol').href=`https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${su}&body=${bo}`;$('msg').textContent=m;
 // بدون رابط استقبال: يفتح بريد العميل. مع رابط استقبال: يصل الرد مباشرة.
 if(!C.endpoint){$('done').hidden=false;return}
 e.preventDefault();post(v)};
let busy=false;
const post=async v=>{if(busy)return;busy=true;
 const b=$('send'),label=b.textContent;b.textContent='جارٍ الإرسال…';$('done').hidden=$('sent').hidden=true;
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),30000);
 try{
  // text/plain مقصودة: خدمة Google Apps Script لا تقبل طلب CORS المسبق.
  const res=await fetch(C.endpoint,{method:'POST',signal:stop.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...v,website:$('f-website').value})});
  const out=await res.json();if(!out.ok)throw new Error(out.error);
  $('sent').textContent='وصل ردك إلى الشركة. رقم المرجع: '+out.ref;$('sent').hidden=false;
 }catch(err){console.error(err);$('step').innerHTML='<b>تعذر تأكيد وصول الرد تلقائياً.</b> أرسله من بريدك:';$('done').hidden=false}
 finally{clearTimeout(timer);busy=false;b.textContent=label}};
$('send').addEventListener('click',go);
if(C.email!=='info@dt1marketing.com')document.querySelectorAll('bdi').forEach(b=>{if(b.textContent==='info@dt1marketing.com')b.textContent=C.email});
$('f-name').addEventListener('keydown',e=>{if(e.key==='Enter')$('f-cr').focus()});
$('form').addEventListener('submit',e=>{e.preventDefault();$('send').click()});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('msg').textContent);$('copy').textContent='تم النسخ'}catch{const s=getSelection();s.selectAllChildren($('msg'));$('copy').textContent='حُدد النص، انسخه يدوياً'}setTimeout(()=>$('copy').textContent='نسخ النص',2500)};
})();
