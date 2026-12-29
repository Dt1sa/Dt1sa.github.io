// كود مشترك بين المتصفح والخادم: التحقق من البيانات وصياغة نص الاتفاقية.

export const FIELDS = [
  { id: 'name', label: 'اسم المستفيد أو المنشأة' },
  { id: 'cr', label: 'رقم السجل التجاري' },
  { id: 'rep', label: 'اسم الشخص المفوض' },
  { id: 'mobile', label: 'رقم الجوال' },
  { id: 'email', label: 'البريد الإلكتروني' },
];

// باقة أصحاب رخصة العمل الحر تطلب رقم الرخصة بدل السجل التجاري.
export const fieldsFor = (pkg) =>
  FIELDS.map((f) => (f.id === 'cr' && pkg?.freelance ? { ...f, label: 'رقم رخصة العمل الحر' } : f));

const fill = (text, pkg) => text.replace(/\{(\w+)\}/g, (_, k) => pkg[k]);

// بنود الباقة بعد تعبئة اسمها وسعرها وعدد خدماتها في النص.
export const sectionsOf = (content, pkg) =>
  pkg.sections.map((id) => {
    const s = content.sections[id];
    return {
      title: fill(s.title, pkg),
      paragraphs: (s.paragraphs || []).map((t) => fill(t, pkg)),
      clauses: (s.clauses || []).map((t) => fill(t, pkg)),
    };
  });

const latinDigits = (s) =>
  s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);

const oneLine = (v) =>
  (typeof v === 'string' ? v : '').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();

export function normalize(input) {
  const v = Object.fromEntries(FIELDS.map((f) => [f.id, oneLine(input?.[f.id])]));
  v.cr = latinDigits(v.cr).replace(/[\s-]/g, '').toUpperCase();
  v.mobile = latinDigits(v.mobile).replace(/[\s()-]/g, '').replace(/^00/, '+');
  if (/^05\d{8}$/.test(v.mobile)) v.mobile = '+966' + v.mobile.slice(1);
  else if (/^5\d{8}$/.test(v.mobile)) v.mobile = '+966' + v.mobile;
  else if (/^9665\d{8}$/.test(v.mobile)) v.mobile = '+' + v.mobile;
  v.email = v.email.toLowerCase();
  return v;
}

// يستقبل بيانات بعد normalize ويعيد رسالة لكل حقل غير صحيح.
export function validate(v, pkg) {
  const e = {};
  if (v.name.length < 2) e.name = 'اكتب اسم المستفيد أو المنشأة.';
  else if (v.name.length > 150) e.name = 'الاسم أطول من المسموح (150 حرفاً).';
  if (pkg?.freelance) {
    if (!/^[A-Z0-9/]{5,20}$/.test(v.cr)) e.cr = 'اكتب رقم رخصة العمل الحر كما يظهر في الوثيقة.';
  } else if (!/^\d{10}$/.test(v.cr)) e.cr = 'رقم السجل التجاري يتكون من 10 أرقام.';
  if (v.rep.length < 2) e.rep = 'اكتب اسم الشخص المفوض.';
  else if (v.rep.length > 100) e.rep = 'الاسم أطول من المسموح (100 حرف).';
  const saudi = v.mobile.startsWith('+966');
  if (!(saudi ? /^\+9665\d{8}$/ : /^\+[1-9]\d{7,14}$/).test(v.mobile))
    e.mobile = 'اكتب رقم جوال صحيحاً، مثل 05xxxxxxxx.';
  if (v.email.length > 254 || !/^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$/.test(v.email))
    e.email = 'اكتب بريداً إلكترونياً صحيحاً، مثل name@example.com.';
  return e;
}

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// صفحات الباقات المستقلة هي index.html نفسها بعنوان ونصوص مختلفة.
export function pageHtml(index, content, page) {
  const from = content.pages.packages;
  const to = content.pages[page];
  let html = index.replace('<html ', `<html data-page="${page}" `);
  for (const k of Object.keys(from)) html = html.replace(esc(from[k]), () => esc(to[k]));
  return html;
}

export function riyadhDate(date) {
  const part = (o) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'Asia/Riyadh', ...o }).format(date);
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit' }).format(date);
  return { weekday: part({ weekday: 'long' }), day: iso.replaceAll('-', '/'), compact: iso.replaceAll('-', ''), time };
}

export const fullName = (pkg) => (pkg.plan ? `${pkg.name} – ${pkg.plan}` : pkg.name);

export const summaryRows = (pkg) => [
  ['الباقة المختارة', pkg.name],
  ['وصف الباقة', pkg.description],
  ['عدد الخدمات', pkg.servicesCount],
  ['السعر', `${pkg.price} ${pkg.priceUnit}`],
  ['طريقة الدفع', pkg.payment],
];

// يصوغ اتفاقية الاشتراك كاملة بتنسيقات مضمّنة تعمل في برامج البريد والطباعة.
export function agreementHtml(content, { data, pkg, ref, date, logo }) {
  const c = content.company;
  const d = riyadhDate(date);
  const cell = 'padding:9px 12px;border:1px solid #cdbfe0;text-align:right;vertical-align:top;';
  const h = (t) => `<h2 style="margin:26px 0 10px;font-size:18px;line-height:1.5;color:#3a1c63;">${esc(t)}</h2>`;
  const p = (t) => `<p style="margin:0 0 10px;">${esc(t)}</p>`;
  const ltr = (t) => `<span dir="ltr">${esc(t)}</span>`;
  const table = (rows) =>
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:15px;">${rows
      .map(([k, v, raw], i) => `<tr style="background:${i % 2 ? '#f3eef9' : '#ffffff'};"><td width="32%" style="${cell}font-weight:bold;color:#3a1c63;">${esc(k)}</td><td style="${cell}">${raw ? v : esc(v)}</td></tr>`)
      .join('')}</table>`;
  const section = (s) => {
    const items = s.clauses.map((t, i) => `<p style="margin:0 0 10px;"><b>${i + 1}.</b> ${esc(t)}</p>`).join('');
    return h(s.title) + s.paragraphs.map(p).join('') + items;
  };
  const list = content.services[pkg.services];
  const numbered = list?.[0].no;
  const services = list
    ? h(pkg.detailsTitle) +
      `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;"><tr style="background:#3a1c63;color:#ffffff;">${numbered ? `<th style="${cell}">رقم الخدمة</th>` : ''}<th style="${cell}">الخدمة</th><th style="${cell}">التفاصيل</th></tr>${list
        .map((s, i) => `<tr style="background:${i % 2 ? '#f3eef9' : '#ffffff'};">${numbered ? `<td style="${cell}">${s.no}</td>` : ''}<td style="${cell}">${esc(s.name)}</td><td style="${cell}">${esc(s.details)}</td></tr>`)
        .join('')}</table>`
    : h(pkg.detailsTitle) + pkg.details.map(p).join('');

  return `<div dir="rtl" lang="ar" style="max-width:720px;margin:0 auto;padding:28px;background:#ffffff;color:#21182e;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;font-size:16px;line-height:1.8;text-align:right;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-bottom:2px solid #583093;"><tr><td style="padding:0 0 14px;text-align:right;color:#583093;font-size:15px;"><b>${esc(c.name)}</b><br>سجل تجاري رقم ${ltr(c.cr)}</td><td style="padding:0 0 14px;text-align:left;" align="left"><img src="${esc(logo)}" alt="DT1" width="92" style="width:92px;height:auto;border:0;"></td></tr></table>
<h1 style="margin:22px 0 4px;text-align:center;font-size:24px;line-height:1.5;color:#3a1c63;">اتفاقية خدمات تسويقية</h1>
<p style="margin:0 0 18px;text-align:center;">طلب اشتراك إلكتروني رقم <b>${ltr(ref)}</b></p>
<p style="margin:0 0 10px;text-align:center;font-weight:bold;">بسم الله الرحمن الرحيم</p>
${p(`إنه في يوم ${d.weekday} الموافق ${d.day} م، تم الاتفاق بين كل من:`)}
${h('أطراف الاتفاقية')}
<p style="margin:0 0 10px;"><b>الطرف الأول (مقدم الخدمة):</b> ${esc(c.name)}، سجل تجاري رقم ${ltr(c.cr)}.</p>
<p style="margin:0 0 10px;"><b>الطرف الثاني (المستفيد):</b> ${esc(data.name)}، ${pkg.freelance ? 'رخصة عمل حر' : 'سجل تجاري'} رقم ${ltr(data.cr)}.</p>
${h('بيانات المستفيد')}
${table(fieldsFor(pkg).map((f) => [f.label, /^(cr|mobile|email)$/.test(f.id) ? ltr(data[f.id]) : esc(data[f.id]), true]))}
${h('التمهيد')}
${p(fill(content.preamble, pkg))}
${h('الباقة المختارة')}
${table(summaryRows(pkg))}
${services}
${sectionsOf(content, pkg).map(section).join('')}
${h('إقرار المستفيد وموافقته')}
<div style="padding:14px 16px;border:2px solid #583093;background:#f3eef9;"><p style="margin:0 0 8px;font-weight:bold;">&#9745; ${esc(content.approval)}</p>
<p style="margin:0;">الاسم: ${esc(data.rep)}<br>تاريخ الموافقة ووقتها: ${ltr(`${d.day} ${d.time}`)} بتوقيت الرياض</p></div>
<p style="margin:26px 0 0;padding-top:12px;border-top:1px solid #cdbfe0;font-size:13px;color:#5f5470;text-align:center;">السجل التجاري ${ltr(c.cr)} | ${esc(c.address)} | رقم العضوية: ${ltr(c.membership)} | الرمز البريدي: ${ltr(c.postal)}</p>
</div>`;
}

export function agreementText(content, { data, pkg, ref, date }) {
  const d = riyadhDate(date);
  const lines = [
    `طلب اشتراك رقم ${ref}`,
    `التاريخ: ${d.weekday} ${d.day} ${d.time} بتوقيت الرياض`,
    '',
    ...fieldsFor(pkg).map((f) => `${f.label}: ${data[f.id]}`),
    '',
    ...summaryRows(pkg).map(([k, v]) => `${k}: ${v}`),
  ];
  lines.push('', pkg.detailsTitle);
  const list = content.services[pkg.services];
  if (list) lines.push(...list.map((s) => `${s.no ? `${s.no}. ` : ''}${s.name}: ${s.details}`));
  else lines.push(...pkg.details);
  for (const s of sectionsOf(content, pkg)) lines.push('', s.title, ...s.paragraphs, ...s.clauses.map((t, i) => `${i + 1}. ${t}`));
  lines.push('', `تمت الموافقة: ${content.approval}`);
  return lines.join('\n');
}
