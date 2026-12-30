import { FIELDS, agreementHtml, esc, fieldsFor, fullName, normalize, sectionsOf, summaryRows, validate } from './shared.js';
import { ENDPOINT, TURNSTILE_SITE_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
const PREVIEW = !ENDPOINT; // بلا رابط استقبال في config.js تعمل الصفحة كمعاينة ولا ترسل
const asset = (path) => new URL(path, import.meta.url).href; // الملفات بجانب main.js أياً كان مسار الصفحة
const PAGE = document.documentElement.dataset.page || 'packages';
const DRAFT = `dt1-draft-${PAGE}`;
const SEND = 'إرسال طلب الاشتراك';
const TICK = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
const LAYERS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/></svg>';

const content = await (await fetch(asset('content.json'))).json();
const packages = content.packages.filter((p) => p.page === PAGE);
const only = packages.length === 1 ? packages[0].id : null; // صفحة الباقة الواحدة: الباقة مختارة من البداية
const sections = [...document.querySelectorAll('section[data-step]')];
const inputs = Object.fromEntries(FIELDS.map((f) => [f.id, $(`f-${f.id}`)]));

let step = 0;
let pkgId = only;
let agreed = false;
let sending = false;
let turnstileWidget = null;
let turnstileLoading = false;

function mountTurnstile() {
  if (turnstileWidget !== null || turnstileLoading) return;

  let box = $('turnstile-box');

  if (!box) {
    box = document.createElement('div');
    box.id = 'turnstile-box';
    box.style.margin = '16px 0';
    $('review').after(box);
  }

  const render = () => {
    try {
      box.textContent = '';
      turnstileWidget = window.turnstile.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'subscription',
        language: 'ar',
        size: box.clientWidth < 300 ? 'compact' : 'normal'
      });
    } catch {
      box.textContent = 'تعذر تحميل التحقق الأمني.';
    } finally {
      turnstileLoading = false;
    }
  };

  turnstileLoading = true;

  if (window.turnstile) {
    window.turnstile.ready(render);
    return;
  }

  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async = true;
  script.onload = () => window.turnstile.ready(render);
  script.onerror = () => {
    turnstileLoading = false;
    script.remove();
    box.textContent = 'تعذر تحميل التحقق الأمني.';
  };

  document.head.appendChild(script);
}
const pkg = () => packages.find((p) => p.id === pkgId);
const raw = () => Object.fromEntries(FIELDS.map((f) => [f.id, inputs[f.id].value]));

function save() {
  try {
    sessionStorage.setItem(DRAFT, JSON.stringify({ pkgId, data: raw() }));
  } catch {}
}

function problem(i) {
  if (i === 0) return pkgId ? '' : `${content.pages[PAGE].step} للمتابعة.`;
  if (i === 1) return Object.keys(validate(normalize(raw()), pkg())).length ? 'أكمل البيانات المطلوبة للمتابعة.' : '';
  if (i === 2) return agreed ? '' : 'يلزم تفعيل الموافقة على السياسة للمتابعة.';
  return '';
}
const reachable = (to) => [0, 1, 2].slice(0, to).every((i) => !problem(i));

function paintSteps() {
  document.querySelectorAll('#steps li').forEach((li, i) => {
    li.className = step === 4 || i < step ? 'past' : i === step ? 'here' : '';
    const b = li.firstElementChild;
    b.disabled = sending || step === 4 || (i > step && !reachable(i));
    if (i === step) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
}

function show(to, focus = true) {
  step = to;
  sections.forEach((s) => (s.hidden = Number(s.dataset.step) !== step));
  $('actions').hidden = step === 4;
  $('back').hidden = step === 0;
  $('next').textContent = step === 3 ? SEND : 'التالي';
  $('e-nav').textContent = '';
  $('fail').hidden = true;
  $('picked').textContent = step < 3 && pkgId ? `${pkg().plan || pkg().name}، ${pkg().price} ريال` : '';
  if (step === 1) paintIdField();
  if (step === 2) paintPolicy();
  if (step === 3) {
  paintReview();
  mountTurnstile();
}
  paintSteps();
  if (focus) {
    $('start').scrollIntoView();
    sections[step].querySelector('h2')?.focus({ preventScroll: true });
  }
}

function paintCards() {
  $('cards').innerHTML = packages
    .map((p) => {
      const services = content.services[p.services];
      const list = services
        ? `<ul class="svc${services[0].no ? '' : ' plain'}">${services.map((s) => `<li>${s.no ? `<i>${s.no}</i>` : ''}<div><b>${esc(s.name)}</b><span>${esc(s.details)}</span></div></li>`).join('')}</ul>`
        : `<ul class="points">${p.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`;
      return `<article class="card${p.gold ? ' gold' : ''}" data-id="${p.id}">
        <span class="tick">${TICK}</span>
        <h3>${esc(p.plan || p.name)}</h3>
        <p class="price"><b>${p.price}</b><span>${esc(p.priceUnit)}</span><small>${esc(p.payment)}</small></p>
        <p class="count">${LAYERS}<span>عدد الخدمات: ${esc(p.servicesShort)}</span></p>
        <p>${esc(p.description)}</p>
        <button type="button" class="pick" id="pick-${p.id}"></button>
        <details><summary>${esc(p.detailsTitle)}${services && services.length > 10 ? ` (${services.length} خدمة)` : ''}</summary>${list}</details>
      </article>`;
    })
    .join('');
  markCards();
}

function markCards() {
  document.querySelectorAll('.card').forEach((c) => {
    const on = c.dataset.id === pkgId;
    c.classList.toggle('on', on);
    const b = c.querySelector('.pick');
    b.setAttribute('aria-pressed', on);
    b.textContent = on ? (PAGE === 'friends' ? 'تم الاختيار' : 'تم اختيار الباقة') : PAGE === 'friends' ? 'اختيار آلية الدفع' : 'اختيار الباقة';
  });
}

function paintIdField() {
  $('l-cr').textContent = fieldsFor(pkg())[1].label;
  $('f-cr').placeholder = pkg().freelance ? 'كما يظهر في الوثيقة' : '10 أرقام';
  $('f-cr').inputMode = pkg().freelance ? 'text' : 'numeric';
}

function paintPolicy() {
  const box = $('policy');
  if (box.dataset.for === pkgId) return;
  box.dataset.for = pkgId;
  box.innerHTML = sectionsOf(content, pkg())
    .map((s) => {
      return `<h3>${esc(s.title)}</h3>${s.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}${s.clauses.length ? `<ol>${s.clauses.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}`;
    })
    .join('');
  box.scrollTop = 0;
}

const rows = (list) => `<dl>${list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

function paintReview() {
  const d = normalize(raw());
  $('review').innerHTML = `
    <div><h3>بيانات المستفيد<button type="button" data-go="1">تعديل البيانات</button></h3>${rows(fieldsFor(pkg()).map((f) => [f.label, `<bdi>${esc(d[f.id])}</bdi>`]))}</div>
    <div><h3>الباقة<button type="button" data-go="0">${content.pages[PAGE].change}</button></h3>${rows(summaryRows(pkg()).map(([k, v]) => [k, esc(v)]))}</div>
    <p class="ok"><b>تمت الموافقة على سياسة الاشتراك</b>${esc(content.approval)}</p>`;
}

function showErrors(errors) {
  for (const f of FIELDS) {
    $(`e-${f.id}`).textContent = errors[f.id] || '';
    inputs[f.id].setAttribute('aria-invalid', Boolean(errors[f.id]));
  }
  const first = FIELDS.find((f) => errors[f.id]);
  if (first) inputs[first.id].focus();
}

function next() {
  if (sending) return;
  const msg = problem(step);
  if (step === 1) showErrors(validate(normalize(raw()), pkg()));
  if (step === 2) $('e-agree').textContent = msg;
  $('e-nav').textContent = step === 2 ? '' : msg;
  if (msg) return;
  if (step === 3) return send();
  show(step + 1);
}

async function send() {
  const blocked = [0, 1, 2].find((i) => problem(i));
  if (blocked !== undefined) return show(blocked);
  const data = normalize(raw());
  if (PREVIEW) return finish({ ref: 'DT1-PREVIEW', date: new Date().toISOString() }, data);
let turnstileToken = '';

if (turnstileWidget !== null) {
  turnstileToken = window.turnstile.getResponse(turnstileWidget);
}

if (!turnstileToken) {
  mountTurnstile();
  $('fail').textContent = 'يرجى إكمال التحقق الأمني قبل إرسال الطلب.';
  $('fail').hidden = false;
  return;
}
  sending = true;
  $('next').disabled = $('back').disabled = true;
  $('next').textContent = 'جارٍ إرسال الطلب…';
  $('fail').hidden = true;
  paintSteps();
  let failure = '';
  let result;
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // يمنع طلب CORS المسبق الذي لا يدعمه Apps Script
     body: JSON.stringify({ packageId: pkgId, data, agreed, website: $('f-website').value, turnstileToken }),
      signal: AbortSignal.timeout(60000),
    });
    result = await res.json();
    if (!res.ok || !result.ok) failure = result.message || 'تعذر إرسال الطلب. أعد المحاولة بعد قليل.';
  } catch {
    failure = 'تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة، ولن يُسجَّل طلبك مرتين.';
  }
  sending = false;
  $('next').disabled = $('back').disabled = false;
  $('next').textContent = SEND;
  paintSteps();
  if (failure) {
    try {
  window.turnstile.reset(turnstileWidget);
} catch {}
    $('fail').textContent = failure;
    $('fail').hidden = false;
    return;
  }
  finish(result, data);
}
function finish({ ref, date, duplicate }, data) {
  const doc = agreementHtml(content, { data, pkg: pkg(), ref, date: new Date(date), logo: asset('img/logo.png') });
  if (PREVIEW) {
    $('done').innerHTML = `<h2 tabindex="-1">نسخة معاينة: لم يُرسل الطلب</h2><p>الإرسال يعمل بعد نشر الموقع وربط البريد. هذه هي الاتفاقية التي ستصل إلى بريد الشركة:</p><div class="doc" tabindex="0">${doc}</div><button type="button" class="ghost" id="again">بدء طلب جديد</button>`;
  } else {
    $('done').innerHTML = `<span class="seal">${TICK}</span><h2 tabindex="-1">${duplicate ? 'طلبك مستلم مسبقاً' : 'تم إرسال طلب الاشتراك بنجاح'}</h2>
      <p>رقم الطلب<br><strong><bdi>${esc(ref)}</bdi></strong></p>
      <p>${duplicate ? 'وصلنا هذا الطلب بنفس البيانات من قبل، ولم نسجله مرة ثانية.' : `وصل طلبك في ${esc(fullName(pkg()))} إلى فريق DT1 على هيئة اتفاقية اشتراك.`} احتفظ بنسختك من الاتفاقية.</p>
      <div class="actions"><button type="button" class="ghost" id="copy">طباعة الاتفاقية أو حفظها PDF</button></div>`;
    $('print').innerHTML = doc;
    $('copy').onclick = () => window.print();
  }
  if ($('again')) $('again').onclick = () => { reset(); show(0); };
  try {
    sessionStorage.removeItem(DRAFT);
  } catch {}
  show(4);
}

function setAgreed(v) {
  agreed = v;
  $('agree').checked = v;
}

function reset() {
  pkgId = only;
  setAgreed(false);
  $('form').reset();
  markCards();
}

function choose(id) {
  if (pkgId !== id) setAgreed(false); // لكل باقة شروطها، فتلزم موافقة جديدة
  pkgId = id;
  $('e-nav').textContent = '';
  $('picked').textContent = `${pkg().plan || pkg().name}، ${pkg().price} ريال`;
  markCards();
  paintSteps();
  save();
}

$('cards').addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (card && !e.target.closest('details')) choose(card.dataset.id);
});
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go && !go.disabled && !sending) show(Number(go.dataset.go));
});
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  next();
});
$('form').addEventListener('input', (e) => {
  const id = e.target.name;
  if (inputs[id]) {
    $(`e-${id}`).textContent = '';
    inputs[id].removeAttribute('aria-invalid');
  }
  $('e-nav').textContent = '';
  paintSteps();
  save();
});
$('form').addEventListener('focusout', (e) => {
  const id = e.target.name;
  if (!inputs[id] || !e.target.value.trim()) return;
  const msg = validate(normalize(raw()), pkg())[id];
  $(`e-${id}`).textContent = msg || '';
  inputs[id].setAttribute('aria-invalid', Boolean(msg));
});
$('agree').addEventListener('change', (e) => {
  agreed = e.target.checked;
  $('e-agree').textContent = '';
  paintSteps();
});
$('next').addEventListener('click', next);
$('back').addEventListener('click', () => show(step - 1));

$('approval').textContent = content.approval;
const c = content.company;
$('foot').textContent = `${c.name} | السجل التجاري ${c.cr} | ${c.address} | رقم العضوية ${c.membership} | الرمز البريدي ${c.postal}`;
try {
  const d = JSON.parse(sessionStorage.getItem(DRAFT));
  if (packages.some((p) => p.id === d?.pkgId)) pkgId = d.pkgId;
  for (const f of FIELDS) inputs[f.id].value = d?.data?.[f.id] ?? '';
} catch {}
$('agree').checked = false;
paintCards();
if (only) {
  document.querySelectorAll('.card details').forEach((d) => (d.open = true));
  document.querySelectorAll('.pick').forEach((b) => (b.hidden = true));
}
$('preview').hidden = !PREVIEW;
show(0, false);
