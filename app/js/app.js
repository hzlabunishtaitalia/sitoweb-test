import { t, getLang, setLang } from './i18n.js';
import { esc, isEmail, cardLabel, periodOf, formatDate, validateRequest, matches, membersCsv, parseCardQr } from './util.js';
import { SupabaseApi, DemoApi } from './api.js';

const cfg = window.HZ_CONFIG || {};
const api = cfg.supabaseUrl && cfg.supabaseAnonKey && !/[?&]demo\b/.test(location.search)
  ? new SupabaseApi(cfg) : new DemoApi();
const SITE = cfg.siteUrl || 'https://hzlabunishta.it/';
const app = document.getElementById('app');
if (/[?&]video\b/.test(location.search)) document.documentElement.classList.add('video');
const YEAR = new Date().getFullYear();

const state = { adminTab: 'requests', search: '', feeYear: YEAR, flash: '' };

// ---------- cornice ----------
const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  admin: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  key: svg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>'),
  out: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
};
function frame(body, { user, admin } = {}) {
  stopScanner();
  const other = getLang() === 'mk' ? 'it' : 'mk';
  const demo = api.demo ? `
    <div class="demoBar" role="region" aria-label="${esc(t('demo.bar'))}">
      <strong>${esc(t('demo.bar'))}</strong>
      <div class="demoSeg">${['guest', 'new', 'member', 'admin'].map((r) => `<button type="button" data-demo-role="${r}" class="${api.s.role === r ? 'on' : ''}" aria-pressed="${api.s.role === r}">${esc(t('demo.' + r))}</button>`).join('')}</div>
      <button type="button" class="demoReset" data-demo-reset aria-label="${esc(t('demo.reset'))}" title="${esc(t('demo.reset'))}">↺</button>
    </div>` : '';
  app.innerHTML = `${demo}
    <header class="top"><div class="wrap topIn">
      <a class="brand" href="#/"><img src="img/logo-badge.webp" alt="" width="46" height="46">
        <span><strong>Humanitarno Zdruzenie<br>Labunishta Italia</strong><small>${esc(t('brandSub'))}</small></span></a>
      <nav class="topNav">
        ${admin ? `<a href="#/admin" class="pill" aria-label="${esc(t('admin.title'))}">${ICON.admin}<span class="lbl">${esc(t('admin.title'))}</span></a>` : ''}
        ${user ? `<a href="#/password" class="pill" aria-label="${esc(t('pw.menu'))}" title="${esc(t('pw.menu'))}">${ICON.key}</a>` : ''}
        ${user ? `<button type="button" class="pill" data-logout aria-label="${esc(t('logout'))}">${ICON.out}<span class="lbl">${esc(t('logout'))}</span></button>` : `<a class="pill" href="${esc(SITE)}">${esc(t('backToSite'))}</a>`}
        <button type="button" class="lang" data-lang="${other}" aria-label="${other === 'it' ? 'Italiano' : 'Македонски'}">
          <img src="img/${other}.svg" alt="" width="26" height="26"></button>
      </nav></div></header>
    <main class="wrap main">${body}</main>
    <footer class="foot wrap">Вера • Солидарност • Заедница<br>Fede • Solidarietà • Comunità</footer>`;
}

const panel = (title, inner, cls = '') => `<section class="panel ${cls}">${title ? `<h1>${esc(title)}</h1>` : ''}${inner}</section>`;
const loading = () => frame(`<p class="muted center">${esc(t('loading'))}</p>`);
const errorBox = (e) => { console.error(e); return `<p class="msg err" role="alert">${esc(t('error'))}</p>`; };

// ---------- viste socio ----------
let lastEmail = '';
// mode: 'password' (email + password), 'link' (chiede il link/codice), 'sent' (link inviato)
function viewLogin(mode = 'password') {
  const sentBox = `
      <p class="msg ok" role="status">${esc(t('login.sent'))}</p>
      <form id="codeForm" class="form" novalidate>
        <label>${esc(t('login.code'))}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" required class="codeInput"></label>
        <p class="msg err" hidden data-err></p>
        <button class="btn" type="submit">${esc(t('login.enter'))}</button>
      </form>
      ${api.demo ? `<button class="btn ghostDark" type="button" data-demo-role="new">${esc(t('demo.openLink'))}</button>` : ''}
      <p class="muted small"><a href="#/" data-mode="link">${esc(t('login.other'))}</a></p>`;
  const linkBox = `
      <p class="lead">${esc(t('login.text'))}</p>
      <form id="linkForm" class="form" novalidate>
        <label>${esc(t('login.email'))}<input type="email" name="email" autocomplete="email" required inputmode="email" value="${esc(lastEmail)}"></label>
        <p class="msg err" hidden data-err></p>
        <button class="btn" type="submit">${esc(t('login.send'))}</button>
      </form>
      <p class="muted small"><a href="#/" data-mode="password">${esc(t('login.withPw'))}</a></p>`;
  const pwBox = `
      <form id="pwLoginForm" class="form" novalidate>
        <label>${esc(t('login.email'))}<input type="email" name="email" autocomplete="username" required inputmode="email" value="${esc(lastEmail)}"></label>
        <label>${esc(t('login.password'))}<input type="password" name="password" autocomplete="current-password" required></label>
        <p class="msg err" hidden data-err></p>
        <button class="btn" type="submit">${esc(t('login.enter'))}</button>
      </form>
      <p class="loginAlt"><strong>${esc(t('login.firstTime'))}</strong><br>
        <a href="#/" data-mode="link">${esc(t('login.useLink'))}</a></p>`;
  frame(panel(t('login.title'), mode === 'sent' ? sentBox : mode === 'link' ? linkBox : pwBox, 'narrow'));
  const failBtn = (form, msg) => { const err = form.querySelector('[data-err]'); err.textContent = msg; err.hidden = false; form.querySelector('button').disabled = false; };
  document.getElementById('pwLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const email = f.email.value.trim();
    if (!isEmail(email)) return failBtn(f, t('login.badEmail'));
    if (!f.password.value) return failBtn(f, t('login.badPw'));
    f.querySelector('button').disabled = true; lastEmail = email;
    try { await api.signInPassword(email, f.password.value); route(); }
    catch (x) { console.warn(x); failBtn(f, t('login.badPw')); }
  });
  document.getElementById('linkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const email = f.email.value.trim();
    if (!isEmail(email)) return failBtn(f, t('login.badEmail'));
    f.querySelector('button').disabled = true;
    try { await api.sendLink(email); lastEmail = email; viewLogin('sent'); } catch (x) { console.warn(x); failBtn(f, t('error')); }
  });
  document.getElementById('codeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const code = f.code.value.replace(/\D/g, '');
    if (code.length < 6) return failBtn(f, t('login.badCode'));
    f.querySelector('button').disabled = true;
    try { await api.verifyCode(lastEmail, code); route(); }
    catch (x) { console.warn(x); failBtn(f, t('login.badCode')); }
  });
  app.querySelectorAll('[data-mode]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); if (api.demo) api.setRole('guest'); viewLogin(a.dataset.mode);
  }));
}

// Crea o cambia la password. first = proposta subito dopo il primo accesso con il link.
function viewPassword(user, admin, first) {
  frame(panel(t(first ? 'pw.firstTitle' : 'pw.title'), `
    <p class="lead">${esc(t(first ? 'pw.firstText' : 'pw.text'))}</p>
    <form id="pwForm" class="form" novalidate>
      <input type="email" name="username" autocomplete="username" value="${esc(user.email)}" hidden>
      <label>${esc(t('pw.new'))}<input type="password" name="pw" autocomplete="new-password" minlength="8" required></label>
      <label>${esc(t('pw.repeat'))}<input type="password" name="pw2" autocomplete="new-password" minlength="8" required></label>
      <p class="muted small">${esc(t('pw.rule'))}</p>
      <p class="msg err" hidden data-err></p>
      <button class="btn" type="submit">${esc(t('pw.save'))}</button>
      ${first ? `<button class="btn ghostDark" type="button" data-later>${esc(t('pw.later'))}</button>` : `<a class="btn ghostDark" href="#/">${esc(t('back'))}</a>`}
    </form>`, 'narrow'), { user, admin });
  const f = document.getElementById('pwForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = f.querySelector('[data-err]');
    const show = (m) => { err.textContent = m; err.hidden = false; f.querySelector('button').disabled = false; };
    if (f.pw.value.length < 8) return show(t('pw.short'));
    if (f.pw.value !== f.pw2.value) return show(t('pw.mismatch'));
    f.querySelector('button').disabled = true;
    try { await api.setPassword(f.pw.value); state.flash = t('pw.done'); location.hash = '#/'; route(); }
    catch (x) { console.warn(x); show(/weak|pwned|leaked/i.test(x?.message || '') ? t('pw.weak') : t('error')); }
  });
  f.querySelector('[data-later]')?.addEventListener('click', () => { sessionStorage.setItem('hzPwLater', '1'); route(); });
}

function viewJoin(user, admin) {
  frame(panel(t('join.title'), `
    <p class="lead">${esc(t('join.text'))}</p>
    <form id="joinForm" class="form" novalidate>
      <div class="two">
        <label>${esc(t('first'))}<input name="first_name" autocomplete="given-name" required maxlength="80"></label>
        <label>${esc(t('last'))}<input name="last_name" autocomplete="family-name" required maxlength="80"></label>
      </div>
      <label>${esc(t('email'))}<input name="email" value="${esc(user.email)}" readonly></label>
      <div class="two">
        <label>${esc(t('phone'))}<input name="phone" type="tel" autocomplete="tel" required maxlength="30"></label>
        <label>${esc(t('city'))}<input name="city" autocomplete="address-level2" required maxlength="80"></label>
      </div>
      <label class="check"><input type="checkbox" name="privacy" required><span>${t('join.privacy')}</span></label>
      <label class="check"><input type="checkbox" name="comms_consent"><span>${esc(t('join.comms'))}</span></label>
      <p class="msg err" hidden data-err></p>
      <button class="btn" type="submit">${esc(t('join.send'))}</button>
    </form>`, 'narrow'), { user, admin });
  document.getElementById('joinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const f = { ...fd, privacy: !!fd.privacy, comms_consent: !!fd.comms_consent };
    const err = e.target.querySelector('[data-err]');
    if (!validateRequest(f)) { err.textContent = t('join.required'); err.hidden = false; return; }
    e.target.querySelector('button[type=submit]').disabled = true;
    try { await api.submitRequest(f); route(); } catch (x) { err.innerHTML = errorBox(x); err.hidden = false; e.target.querySelector('button[type=submit]').disabled = false; }
  });
}

function qrSvg(text) {
  const qr = window.qrcode(0, 'M');
  qr.addData(text); qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

async function viewCard(user, admin, m) {
  const fees = await api.myFees(m.id, YEAR);
  const paid = new Set(fees.map((f) => f.period));
  const verifyUrl = `${location.origin}${location.pathname}#/verifica/${m.card_number}/${m.card_token}`;
  const months = t('months');
  frame(`
    <section class="cardWrap">
      <div class="memberCard" id="memberCard">
        <div class="cardHead"><img src="img/logo-badge.webp" alt="" width="54" height="54">
          <div><strong>Humanitarno Zdruzenie<br>Labunishta Italia</strong><span>${esc(t('card.title'))}</span></div></div>
        <div class="cardBody">
          <div class="cardName">${esc(m.first_name)}<br>${esc(m.last_name)}</div>
          <dl><div><dt>${esc(t('card.number'))}</dt><dd>${cardLabel(m.card_number)}</dd></div>
              <div><dt>${esc(t('card.since'))}</dt><dd>${formatDate(m.member_since, getLang())}</dd></div></dl>
          <span class="badge">✓ ${esc(t('card.active'))}</span>
        </div>
        <div class="cardQr" aria-label="QR">${qrSvg(verifyUrl)}</div>
      </div>
      <p class="muted center small">${esc(t('card.qrHelp'))}</p>
      <div class="center noPrint"><button class="btn ghostDark" type="button" data-print>${esc(t('card.print'))}</button></div>
    </section>
    ${panel(`${t('fees.title')} ${YEAR}`, `<p class="muted">${esc(t('fees.text'))}</p>
      <ol class="months">${months.map((mm, i) => {
        const ok = paid.has(periodOf(YEAR, i));
        return `<li class="${ok ? 'paid' : ''}" title="${esc(ok ? t('fees.paid') : t('fees.unpaid'))}"><span>${esc(mm)}</span><b aria-label="${esc(ok ? t('fees.paid') : t('fees.unpaid'))}">${ok ? '✓' : '·'}</b></li>`;
      }).join('')}</ol>`, 'noPrint')}
    ${panel(t('profile.title'), `
      <form id="profileForm" class="form">
        <div class="two">
          <label>${esc(t('phone'))}<input name="phone" type="tel" value="${esc(m.phone)}" required maxlength="30"></label>
          <label>${esc(t('city'))}<input name="city" value="${esc(m.city)}" required maxlength="80"></label>
        </div>
        <label class="check"><input type="checkbox" name="comms_consent" ${m.comms_consent ? 'checked' : ''}><span>${esc(t('join.comms'))}</span></label>
        <div class="row"><button class="btn" type="submit">${esc(t('save'))}</button><span class="muted" data-saved></span></div>
        <p class="muted small">${esc(t('profile.delete'))}</p>
      </form>`, 'noPrint')}
  `, { user, admin });
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api.updateMine(m.id, { phone: fd.get('phone').trim(), city: fd.get('city').trim(), comms_consent: !!fd.get('comms_consent') });
      e.target.querySelector('[data-saved]').textContent = t('saved');
    } catch (x) { e.target.querySelector('[data-saved]').innerHTML = errorBox(x); }
  });
}

function viewStatus(user, admin, title, text) {
  frame(panel(title, `<p class="lead">${esc(text)}</p>`, 'narrow'), { user, admin });
}

function viewPrivacyNeeded(user, admin, m) {
  frame(panel(t('privacyNeeded.title'), `<p class="lead">${esc(t('privacyNeeded.text'))}</p>
    <form id="pForm" class="form"><label class="check"><input type="checkbox" name="privacy" required><span>${t('join.privacy')}</span></label>
    <label class="check"><input type="checkbox" name="comms_consent"><span>${esc(t('join.comms'))}</span></label>
    <button class="btn" type="submit">${esc(t('accept'))}</button></form>`, 'narrow'), { user, admin });
  document.getElementById('pForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!e.target.privacy.checked) return;
    try {
      await api.updateMine(m.id, { privacy_accepted_at: new Date().toISOString(), comms_consent: e.target.comms_consent.checked });
      route();
    } catch (x) { e.target.insertAdjacentHTML('beforeend', errorBox(x)); }
  });
}

// ---------- verifica tessera (QR) ----------
async function viewVerify(user, admin, card, token) {
  if (!admin) return viewStatus(user, admin, t('verify.title'), t('verify.onlyAdmin'));
  const r = await api.verifyCard(card, token);
  const ok = r && r.status === 'active';
  frame(panel(t('verify.title'), `
    <div class="verify ${ok ? 'good' : 'bad'}" role="status">
      <div class="big">${ok ? '✓' : '✕'}</div>
      <h2>${esc(ok ? t('verify.ok') : t('verify.bad'))}</h2>
      ${r ? `<p><strong>${esc(r.first_name)} ${esc(r.last_name)}</strong><br>${esc(t('card.number'))} ${cardLabel(r.card_number)} · ${esc(t('status.' + r.status))}</p>
      <p>${esc(r.paid_this_month ? t('verify.feeOk') : t('verify.feeNo'))}</p>` : ''}
      <button type="button" class="btn" data-scan-again>${esc(t('scan.again'))}</button>
    </div>`, 'narrow'), { user, admin });
  app.querySelector('[data-scan-again]').addEventListener('click', () => { state.adminTab = 'scan'; location.hash = '#/admin'; });
}

// ---------- pannello organizzatori ----------
async function viewAdmin(user) {
  const [members, fees] = await Promise.all([api.listMembers(), api.listFees(state.feeYear)]);
  const pending = members.filter((m) => m.status === 'pending');
  const tabs = ['scan', 'requests', 'members', 'fees', 'add', 'admins'];
  const admins = state.adminTab === 'admins' ? await api.listAdmins() : [];
  const body = {
    admins: () => adminAdmins(admins),
    requests: () => adminRequests(pending),
    members: () => adminMembers(members),
    fees: () => adminFees(members.filter((m) => m.status === 'active'), fees),
    add: () => adminAdd(),
    scan: () => adminScan(),
  }[state.adminTab]();
  frame(`
    <h1 class="pageTitle">${esc(t('admin.title'))}</h1>
    ${state.flash ? `<p class="msg ok" role="status">${esc(state.flash)}</p>` : ''}
    <div class="tabs" role="tablist">${tabs.map((k) => `<button type="button" role="tab" aria-selected="${state.adminTab === k}" data-tab="${k}">
      ${esc(t('tab.' + k))}${k === 'requests' && pending.length ? ` <span class="count">${pending.length}</span>` : ''}</button>`).join('')}</div>
    <section class="panel wide">${body}</section>`, { user, admin: true });
  state.flash = '';
  bindAdmin(members, fees);
  if (state.adminTab === 'scan') startScanner();
}

// ---------- scansione QR dentro l'app ----------
let scan = null;
function adminScan() {
  return `<div class="scanBox"><video id="scanVideo" playsinline muted autoplay></video><div class="scanFrame" aria-hidden="true"></div></div>
    <p class="muted center">${esc(t('scan.help'))}</p><p class="msg err" hidden data-scan-err role="alert"></p>`;
}
function loadScript(src) {
  return new Promise((ok, ko) => { if (window.jsQR) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s); });
}
async function startScanner() {
  const video = document.getElementById('scanVideo');
  const err = app.querySelector('[data-scan-err]');
  const show = (k) => { err.textContent = t(k); err.hidden = false; };
  try {
    await loadScript('vendor/jsqr.js');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (!document.body.contains(video)) { stream.getTracks().forEach((x) => x.stop()); return; }
    scan = { stream, raf: 0 };
    video.srcObject = stream; await video.play();
    const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let last = 0;
    const tick = (ts) => {
      if (!scan) return;
      scan.raf = requestAnimationFrame(tick);
      if (ts - last < 150 || video.readyState < 2) return; last = ts;
      const w = video.videoWidth, h = video.videoHeight, k = Math.min(1, 640 / Math.max(w, h));
      canvas.width = w * k; canvas.height = h * k;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const code = window.jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
      if (!code) return;
      const c = parseCardQr(code.data);
      if (!c) { show('scan.notCard'); return; }
      if (navigator.vibrate) navigator.vibrate(60);
      stopScanner();
      location.hash = `#/verifica/${c.card}/${c.token}`;
    };
    scan.raf = requestAnimationFrame(tick);
  } catch (e) { console.warn(e); show('scan.noCam'); }
}
function stopScanner() {
  if (!scan) return;
  cancelAnimationFrame(scan.raf); scan.stream.getTracks().forEach((x) => x.stop()); scan = null;
}

function adminRequests(pending) {
  if (!pending.length) return `<p class="muted">${esc(t('requests.none'))}</p>`;
  return `<ul class="list">${pending.map((m) => `<li class="item">
    <div><strong>${esc(m.first_name)} ${esc(m.last_name)}</strong>
      <span class="muted">${esc(m.city)} · ${esc(m.phone)} · ${esc(m.email)}</span>
      <span class="muted small">${formatDate(m.created_at, getLang())}</span></div>
    <div class="acts"><button class="btn sm" data-act="active" data-id="${m.id}">${esc(t('approve'))}</button>
      <button class="btn sm ghostDark" data-act="rejected" data-id="${m.id}">${esc(t('reject'))}</button></div></li>`).join('')}</ul>`;
}

function adminMembers(members) {
  const list = members.filter((m) => m.status !== 'pending' && matches(m, state.search))
    .sort((a, b) => (a.card_number ?? 1e9) - (b.card_number ?? 1e9));
  return `<div class="toolbar"><input type="search" id="search" placeholder="${esc(t('search'))}" value="${esc(state.search)}" aria-label="${esc(t('search'))}">
      <button class="btn sm ghostDark" data-export>${esc(t('export'))}</button></div>
    <p class="muted small">${list.length} ${esc(t('count'))}</p>
    ${list.length ? `<ul class="list">${list.map((m) => `<li class="item" data-member="${m.id}">
      <div><strong>${cardLabel(m.card_number)} · ${esc(m.first_name)} ${esc(m.last_name)}</strong>
        <span class="muted">${esc(m.city)} · ${esc(m.phone)} · ${esc(m.email)}</span>
        <span class="tag ${m.status}">${esc(t('status.' + m.status))}</span>${m.user_id ? '' : ' <span class="tag">✉ —</span>'}</div>
      <div class="acts">
        <button class="btn sm ghostDark" data-edit="${m.id}">${esc(t('edit'))}</button>
        ${m.status === 'active' ? `<button class="btn sm ghostDark" data-act="suspended" data-id="${m.id}">${esc(t('suspend'))}</button>`
          : `<button class="btn sm ghostDark" data-act="active" data-id="${m.id}">${esc(t('reactivate'))}</button>`}
        <button class="btn sm danger" data-del="${m.id}">${esc(t('remove'))}</button></div></li>`).join('')}</ul>`
      : `<p class="muted">${esc(t('members.none'))}</p>`}`;
}

function adminFees(active, fees) {
  const paid = new Map(fees.map((f) => [f.member_id + '|' + f.period, f.method]));
  const months = t('months');
  const cur = periodOf(YEAR, new Date().getMonth());
  const paidNow = active.filter((m) => paid.has(m.id + '|' + cur)).length;
  return `<div class="toolbar"><label class="inline">
      <select id="feeYear">${[YEAR + 1, YEAR, YEAR - 1, YEAR - 2].map((y) => `<option ${y === state.feeYear ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      ${state.feeYear === YEAR ? `<span class="muted">${esc(t('fees.paidMonth'))}: <strong>${paidNow} / ${active.length}</strong></span>` : ''}</div>
    <p class="muted small">${esc(t('fees.adminText'))}</p>
    <div class="feeScroll"><table class="feeGrid"><thead><tr><th scope="col"></th>${months.map((m) => `<th scope="col">${esc(m)}</th>`).join('')}</tr></thead>
    <tbody>${active.sort((a, b) => a.card_number - b.card_number).map((m) => `<tr><th scope="row">${cardLabel(m.card_number)} ${esc(m.first_name)} ${esc(m.last_name)}</th>
      ${months.map((_, i) => { const p = periodOf(state.feeYear, i); const meth = paid.get(m.id + '|' + p);
        return `<td><button type="button" class="cell ${meth ? 'paid' : ''}" data-fee="${m.id}" data-period="${p}" data-method="${meth || ''}"
          aria-label="${esc(m.first_name + ' ' + m.last_name + ' ' + months[i] + ': ' + (meth ? t('fees.paid') + ' (' + t('method.' + meth) + ')' : t('fees.unpaid')))}">${meth ? '✓' : ''}</button></td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div>`;
}

function adminAdd() {
  return `<p class="muted">${esc(t('add.text'))}</p>
    <form id="addForm" class="form">
      <div class="two"><label>${esc(t('first'))}<input name="first_name" required maxlength="80"></label>
        <label>${esc(t('last'))}<input name="last_name" required maxlength="80"></label></div>
      <div class="two"><label>${esc(t('email'))}<input name="email" type="email" required></label>
        <label>${esc(t('phone'))}<input name="phone" type="tel" required maxlength="30"></label></div>
      <div class="two"><label>${esc(t('city'))}<input name="city" required maxlength="80"></label>
        <label>${esc(t('since'))}<input name="member_since" type="date"></label></div>
      <p class="msg err" hidden data-err></p>
      <button class="btn" type="submit">${esc(t('tab.add'))}</button></form>`;
}

function adminAdmins(admins) {
  return `<p class="muted">${esc(t('admins.text'))}</p>
    <ul class="list">${admins.map((a) => `<li class="item"><div><strong>${esc(a.email)}</strong>${a.is_me ? ` <span class="muted small">(${esc(t('admins.you'))})</span>` : ''}
      <br><span class="muted small">${esc(t('admins.since'))} ${esc(formatDate(a.added_at))}</span></div>
      ${admins.length > 1 ? `<button type="button" class="btn sm danger" data-unadmin="${esc(a.user_id)}" data-me="${a.is_me ? 1 : ''}" data-email="${esc(a.email)}">${esc(t('admins.remove'))}</button>` : ''}</li>`).join('')}</ul>
    <form id="adminForm" class="form">
      <label>${esc(t('admins.email'))}<input name="email" type="email" required autocomplete="off"></label>
      <p class="msg err" hidden data-err></p>
      <button class="btn" type="submit">${esc(t('admins.add'))}</button></form>`;
}

// conferma con finestra propria (al posto di confirm(), che alcuni browser bloccano)
function ask(text, okLabel) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dlg small';
    d.innerHTML = `<form method="dialog" class="form"><p class="lead">${esc(text)}</p>
      <div class="row"><button class="btn danger" value="ok">${esc(okLabel)}</button><button class="btn ghostDark" value="cancel">${esc(t('cancel'))}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { resolve(d.returnValue === 'ok'); d.remove(); });
    d.showModal();
  });
}

function memberDialog(m, onSave) {
  const d = document.createElement('dialog');
  d.className = 'dlg';
  d.innerHTML = `<form method="dialog" class="form">
    <h2>${cardLabel(m.card_number)} · ${esc(m.first_name)} ${esc(m.last_name)}</h2>
    <div class="two"><label>${esc(t('first'))}<input name="first_name" value="${esc(m.first_name)}" required></label>
      <label>${esc(t('last'))}<input name="last_name" value="${esc(m.last_name)}" required></label></div>
    <div class="two"><label>${esc(t('email'))}<input name="email" type="email" value="${esc(m.email)}" required></label>
      <label>${esc(t('phone'))}<input name="phone" value="${esc(m.phone)}" required></label></div>
    <label>${esc(t('city'))}<input name="city" value="${esc(m.city)}" required></label>
    <label>${esc(t('notes'))}<textarea name="admin_notes" rows="3">${esc(m.admin_notes || '')}</textarea></label>
    <div class="row"><button class="btn" value="save">${esc(t('save'))}</button><button class="btn ghostDark" value="cancel" formnovalidate>${esc(t('cancel'))}</button></div></form>`;
  document.body.append(d);
  d.addEventListener('close', async () => {
    if (d.returnValue === 'save') await onSave(Object.fromEntries(new FormData(d.querySelector('form'))));
    d.remove();
  });
  d.showModal();
}

function feeDialog(btn, done) {
  const has = !!btn.dataset.method;
  const d = document.createElement('dialog');
  d.className = 'dlg small';
  d.innerHTML = `<form method="dialog" class="form"><h2>${esc(btn.getAttribute('aria-label'))}</h2>
    ${has ? '' : `<label>${esc(t('fees.method'))}<select name="method">${['contanti', 'bonifico', 'paypal', 'stripe'].map((x) => `<option value="${x}">${esc(t('method.' + x))}</option>`).join('')}</select></label>`}
    <div class="row">${has ? `<button class="btn danger" value="del">${esc(t('fees.remove'))}</button>` : `<button class="btn" value="add">${esc(t('fees.mark'))}</button>`}
    <button class="btn ghostDark" value="cancel">${esc(t('cancel'))}</button></div></form>`;
  document.body.append(d);
  d.addEventListener('close', async () => {
    const v = d.returnValue;
    const method = d.querySelector('select')?.value;
    d.remove();
    if (v === 'add') await api.recordFee(btn.dataset.fee, btn.dataset.period, method);
    if (v === 'del') await api.deleteFee(btn.dataset.fee, btn.dataset.period);
    if (v === 'add' || v === 'del') done();
  });
  d.showModal();
}

function bindAdmin(members, fees) {
  const reload = () => viewAdmin({ email: '' }).catch(fail);
  const user = { email: '' };
  app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { state.adminTab = b.dataset.tab; viewAdmin(user).catch(fail); }));
  app.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.act === 'rejected' && !(await ask(t('confirm.reject'), t('reject')))) return;
    b.disabled = true; await api.setStatus(b.dataset.id, b.dataset.act); reload();
  }));
  app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await ask(t('confirm.delete'), t('remove')))) return;
    await api.deleteMember(b.dataset.del); reload();
  }));
  app.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const m = members.find((x) => x.id === b.dataset.edit);
    memberDialog(m, async (f) => { await api.updateMember(m.id, f); reload(); });
  }));
  const s = document.getElementById('search');
  s?.addEventListener('input', () => { state.search = s.value; const pos = s.selectionStart; viewAdmin(user).then(() => { const n = document.getElementById('search'); n.focus(); n.setSelectionRange(pos, pos); }); });
  app.querySelector('[data-export]')?.addEventListener('click', async () => {
    const yearFees = await api.listFees(YEAR);
    const blob = new Blob([membersCsv(members.filter((m) => m.status !== 'pending'), yearFees, YEAR)], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `soci-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  });
  document.getElementById('feeYear')?.addEventListener('change', (e) => { state.feeYear = Number(e.target.value); reload(); });
  app.querySelectorAll('[data-fee]').forEach((b) => b.addEventListener('click', () => feeDialog(b, reload)));
  document.getElementById('adminForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = e.target.email.value.trim();
    const err = e.target.querySelector('[data-err]');
    if (!isEmail(email)) { err.textContent = t('login.badEmail'); err.hidden = false; return; }
    try {
      const r = await api.addAdmin(email);
      if (r === 'not_found') { err.textContent = t('admins.notFound'); err.hidden = false; return; }
      state.flash = t(r === 'already' ? 'admins.already' : 'admins.done', { e: email }); reload();
    } catch (x) { err.innerHTML = errorBox(x); err.hidden = false; }
  });
  app.querySelectorAll('[data-unadmin]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await ask(t('admins.confirm', { e: b.dataset.email }), t('admins.remove')))) return;
    try { await api.removeAdmin(b.dataset.unadmin); if (b.dataset.me) { location.hash = '#/'; route(); } else reload(); }
    catch (x) { b.insertAdjacentHTML('afterend', errorBox(x)); }
  }));
  document.getElementById('addForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const err = e.target.querySelector('[data-err]');
    if (!isEmail(f.email) || !validateRequest({ ...f, privacy: true })) { err.textContent = t('join.required').split('.')[0] + '.'; err.hidden = false; return; }
    try { const m = await api.addMember(f); state.flash = t('add.done', { n: cardLabel(m.card_number) }); state.adminTab = 'members'; reload(); }
    catch (x) { err.innerHTML = errorBox(x); err.hidden = false; }
  });
}

// ---------- instradamento ----------
function fail(e) { frame(panel('', errorBox(e), 'narrow')); }

async function route() {
  loading();
  try {
    const user = await api.session();
    const hash = location.hash.replace(/^#\/?/, '');
    if (!user) return viewLogin(api.demo && api.s.role === 'linkSent' ? 'sent' : 'password');
    const admin = await api.isAdmin();
    const [page, a, b] = hash.split('/');
    if (page === 'password') return viewPassword(user, admin, false);
    if (!user.hasPassword && !sessionStorage.getItem('hzPwLater') && page !== 'verifica') return viewPassword(user, admin, true);
    if (page === 'verifica') return viewVerify(user, admin, a, b);
    if (page === 'admin' && admin) return viewAdmin(user);
    const m = await api.myMembership();
    if (!m) return admin ? viewAdmin(user) : viewJoin(user, admin);
    if (!m.privacy_accepted_at) return viewPrivacyNeeded(user, admin, m);
    if (m.status === 'pending') return viewStatus(user, admin, t('pending.title'), t('pending.text'));
    if (m.status === 'rejected') return viewStatus(user, admin, t('join.title'), t('rejected.text'));
    if (m.status === 'suspended') return viewStatus(user, admin, t('card.title'), t('suspended.text'));
    return viewCard(user, admin, m);
  } catch (e) { fail(e); }
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-lang],[data-logout],[data-demo-role],[data-demo-reset],[data-print]');
  if (!el) return;
  if (el.dataset.lang) { setLang(el.dataset.lang); route(); }
  if (el.hasAttribute('data-logout')) { await api.signOut(); location.hash = '#/'; route(); }
  if (el.dataset.demoRole) { api.setRole(el.dataset.demoRole); location.hash = el.dataset.demoRole === 'admin' ? '#/admin' : '#/'; route(); }
  if (el.hasAttribute('data-demo-reset')) { api.reset(); location.hash = '#/'; route(); }
  if (el.hasAttribute('data-print')) window.print();
});
window.addEventListener('hashchange', route);
api.onAuth(() => route());
route();
