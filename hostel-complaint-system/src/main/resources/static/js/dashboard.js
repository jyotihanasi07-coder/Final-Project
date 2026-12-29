const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ST = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REOPENED'], TR = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], PR = ['LOW', 'MEDIUM', 'HIGH'];
const SL = { PENDING: 'Pending', ASSIGNED: 'Assigned', IN_PROGRESS: 'In progress', RESOLVED: 'Awaiting feedback', CLOSED: 'Closed', REOPENED: 'Reopened' };
const CAT = { Electricity: 'bolt', 'Water Supply': 'droplet', Food: 'utensils', Cleanliness: 'broom', 'Wi-Fi': 'wifi', Furniture: 'chair', 'Room Maintenance': 'screwdriver-wrench', Other: 'ellipsis' };
const SPEC = { Electricity: 'Electrician', 'Water Supply': 'Plumber', Food: 'Mess Supervisor', Cleanliness: 'Housekeeping', 'Wi-Fi': 'Network Technician', Furniture: 'Carpenter', 'Room Maintenance': 'Maintenance Technician', Other: 'General Maintenance' };
const ROLE = { STUDENT: 'Student', ADMIN: 'Warden', STAFF: 'Maintenance staff' };
const NAV = { STUDENT: [['mine', 'list-check', 'My complaints']], ADMIN: [['overview', 'chart-pie', 'Overview'], ['complaints', 'clipboard-list', 'Complaints'], ['staff', 'users', 'Manage Staff']], STAFF: [['tasks', 'screwdriver-wrench', 'My tasks']] };
let me, list = [], staff = [], view = '', f = { s: '', q: '' }, charts = {}, newId = null, lastFocus = null;

const dt = s => new Date(String(s).replace(/(\.\d{3})\d+/, '$1'));
const full = s => dt(s).toLocaleString();
const ago = s => { const m = (Date.now() - dt(s)) / 6e4; return m < 1 ? 'just now' : m < 60 ? Math.round(m) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const cap = s => s[0] + s.slice(1).toLowerCase();
const n = s => list.filter(c => c.status === s).length;
const ic = c => `<span class="ic"><i class="fa-solid fa-${CAT[c] || 'ellipsis'}"></i></span>`;
const tag = s => `<span class="tag ${s}">${SL[s]}</span>`;
const trk = s => `<div class="trk ${s}">${TR.map((x, i) => `<span class="${i <= Math.max(0, TR.indexOf(s)) ? 'on' : ''}"></span>`).join('')}</div>`;
const head = (t, s, a = '') => `<div class="ph"><div><h1>${t}</h1><p class="mu">${s}</p></div><div class="pa">${a}</div></div>`;
const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();

async function api(u, m = 'GET', b) {
  const fd = b instanceof FormData;
  const r = await fetch(u, { method: m, headers: fd ? {} : { 'Content-Type': 'application/json' }, body: b ? (fd ? b : JSON.stringify(b)) : undefined });
  if (r.status === 401) { location.href = 'login.html'; throw new Error('Please sign in again'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
function toast(m, t = 'ok') {
  const e = document.createElement('div'); e.className = 'ts ' + t;
  e.innerHTML = `<i class="fa-solid fa-${t === 'ok' ? 'circle-check' : 'circle-exclamation'}"></i>${esc(m)}`;
  $('#toasts').append(e); setTimeout(() => e.remove(), 3000);
}
async function load() {
  list = await api({ STUDENT: '/api/student/complaints', ADMIN: '/api/admin/complaints', STAFF: '/api/staff/complaints' }[me.role]);
  if (me.role === 'ADMIN') staff = await api('/api/admin/staff');
}

/* ---------- routing + shell ---------- */
function route() {
  const ids = NAV[me.role].map(x => x[0]), h = location.hash.slice(1);
  view = ids.includes(h) ? h : ids[0];
  $('#nav').innerHTML = NAV[me.role].map(([k, i, l]) => `<a class="nv${view === k ? ' on' : ''}" href="#${k}"><i class="fa-solid fa-${i}"></i>${l}${k === 'complaints' && n('PENDING') + n('REOPENED') ? `<b>${n('PENDING') + n('REOPENED')}</b>` : ''}</a>`).join('');
  Object.values(charts).forEach(c => c.destroy()); charts = {};
  $('#side').classList.remove('open'); if (!$('#drawer').classList.contains('open') && !$('#modal').classList.contains('open')) $('#ov').classList.remove('open');
  view === 'overview' ? overview() : view === 'staff' ? staffView() : listView();
}
function openLayer(sel) { lastFocus = document.activeElement; $(sel).classList.add('open'); $('#ov').classList.add('open'); }
function closeAll() { ['#drawer', '#modal', '#side', '#ov'].forEach(s => $(s).classList.remove('open')); lastFocus?.focus?.(); }
function count() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-n]').forEach(el => {
    const t = +el.dataset.n; if (calm || !t) { el.textContent = t; return; }
    const s = performance.now(), step = now => { const p = Math.min((now - s) / 600, 1); el.textContent = Math.round(t * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
const kpis = () => `<div class="kg">${ST.map(s => `<button class="kp ${s}" data-go="${s}"><span>${SL[s]}</span><b data-n="${n(s)}">0</b></button>`).join('')}</div>`;

/* ---------- list views (student, staff, admin table) ---------- */
function listView() {
  const adm = me.role === 'ADMIN', stf = me.role === 'STAFF', first = esc(me.name.split(' ')[0]);
  const t = adm ? ['All complaints', `${list.length} in total. Select one to assign staff.`]
    : stf ? ['My tasks', `Assigned to you, ${first}. High priority comes first.`]
    : [`Hello, ${first}`, `Room ${esc(me.roomNo || 'not set')}. Follow every complaint you have raised.`];
  const act = adm || stf ? '' : '<button class="btn-x" data-act="new"><i class="fa-solid fa-plus"></i>New complaint</button>';
  $('#main').innerHTML = head(t[0], t[1], act) + kpis() +
    `<div class="bar"><div class="srch"><i class="fa-solid fa-magnifying-glass"></i><input id="q" class="in" placeholder="Search (press /)" value="${esc(f.q)}"></div><div id="flt" class="chips"></div></div><div id="res"></div>`;
  count(); paint();
}
function paint() {
  $('#flt').innerHTML = [['', 'All', list.length], ...ST.map(s => [s, SL[s], n(s)])].map(([v, l, c]) => `<button class="chip${f.s === v ? ' on' : ''}" data-go="${v}">${l}<b>${c}</b></button>`).join('');
  $$('.kp').forEach(k => k.classList.toggle('sel', k.dataset.go === f.s));
  let l = list.filter(c => (!f.s || c.status === f.s) && (!f.q || `${c.category} ${c.description} ${c.student?.name} ${c.student?.roomNo} ${c.id}`.toLowerCase().includes(f.q)));
  if (me.role === 'STAFF') l = [...l].sort((a, b) => ['RESOLVED', 'CLOSED'].includes(a.status) - ['RESOLVED', 'CLOSED'].includes(b.status) || PR.indexOf(b.priority) - PR.indexOf(a.priority));
  $('#res').innerHTML = !l.length ? empty() : me.role === 'ADMIN' ? table(l) : `<div class="tl">${l.map(card).join('')}</div>`;
}
const empty = () => `<div class="em"><i class="fa-regular fa-folder-open"></i><h3>${list.length ? 'Nothing matches' : 'No complaints yet'}</h3><p class="mu">${list.length ? 'Try another status or search term.' : me.role === 'STUDENT' ? 'Report a problem and follow it here until it is fixed.' : me.role === 'STAFF' ? 'New assignments from the warden will appear here.' : 'Student complaints will appear here.'}</p>${!list.length && me.role === 'STUDENT' ? '<button class="btn-x" data-act="new">Report a problem</button>' : ''}</div>`;
function card(c) {
  const stf = me.role === 'STAFF';
  return `<article class="tc${c.id === newId ? ' flash' : ''}" tabindex="0" data-id="${c.id}">${ic(c.category)}<div class="tb">
    <div class="tt"><b>${esc(c.category)}</b>${tag(c.status)}</div><p>${esc(c.description)}</p>${c.hasImage ? photo(c, 'thumb') : ''}${trk(c.status)}
    <small class="meta"><span>#${c.id}</span><span title="${full(c.createdAt)}">${ago(c.createdAt)}</span>${stf
      ? `<span>${esc(c.student?.name)}, room ${esc(c.student?.roomNo || '-')}</span><span class="pr-${c.priority}">${cap(c.priority)} priority</span>`
      : `<span>${c.assignedTo ? 'Assigned to ' + esc(c.assignedTo.name) : 'Waiting for the warden'}</span>`}</small></div>
    ${stf && c.status === 'ASSIGNED' ? `<button class="btn-x sm" data-act="start" data-id="${c.id}">Start work</button>` : ''}</article>`;
}
const table = l => `<div class="pn tw"><table class="tbl"><thead><tr><th>Complaint</th><th>Student</th><th>Priority</th><th>Status</th><th>Assigned to</th><th>Reported</th></tr></thead><tbody>${l.map(c => `
  <tr tabindex="0" data-id="${c.id}"><td><div class="cl">${ic(c.category)}<div><b>${esc(c.category)}</b><small class="clip">${c.hasImage ? '<i class="fa-regular fa-image" title="Has a photo"></i> ' : ''}${esc(c.description)}</small></div></div></td>
  <td>${esc(c.student?.name)}<small class="mu d">Room ${esc(c.student?.roomNo || '-')}</small></td><td class="pr-${c.priority}">${cap(c.priority)}</td><td>${tag(c.status)}</td>
  <td>${c.assignedTo ? esc(c.assignedTo.name) : '<span class="mu">Not assigned</span>'}</td><td class="mu">${ago(c.createdAt)}</td></tr>`).join('')}</tbody></table></div>`;

/* ---------- admin overview ---------- */
function overview() {
  const pct = list.length ? Math.round(n('CLOSED') / list.length * 100) : 0;
  const wait = list.filter(c => ['PENDING', 'REOPENED'].includes(c.status)).sort((a, b) => dt(a.createdAt) - dt(b.createdAt)).slice(0, 5);
  $('#main').innerHTML = head('Overview', `${list.length} complaints so far, ${pct}% closed.`, '<a class="btn-x" href="#complaints">Manage complaints</a>') + kpis() +
    `<div class="row g-3"><div class="col-lg-5"><div class="pn"><h3>By status</h3><div class="cv"><canvas id="chS"></canvas></div></div></div>
     <div class="col-lg-7"><div class="pn"><h3>By category</h3><div class="cv"><canvas id="chC"></canvas></div></div></div></div>
     <div class="pn mt-3"><h3>Waiting for assignment</h3>${wait.length ? wait.map(c => `<div class="ur" tabindex="0" data-id="${c.id}">${ic(c.category)}<div><b>${esc(c.category)}</b><small class="mu d">${esc(c.student?.name)}, room ${esc(c.student?.roomNo || '-')}</small></div><span class="mu">${ago(c.createdAt)}</span><span class="btn-x sm">Assign</span></div>`).join('') : '<p class="mu mb-0">Every complaint has been assigned.</p>'}</div>`;
  count();
  Chart.defaults.color = css('--mu'); Chart.defaults.font.family = 'DM Sans, sans-serif';
  charts.s = new Chart($('#chS'), { type: 'doughnut', data: { labels: ST.map(s => SL[s]), datasets: [{ data: ST.map(n), backgroundColor: ST.map(s => css('--c-' + s)), borderWidth: 0 }] },
    options: { maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true } } }, onClick: (e, el) => { if (el.length) { f.s = ST[el[0].index]; location.hash = '#complaints'; } } } });
  const bc = {}; list.forEach(c => bc[c.category] = (bc[c.category] || 0) + 1);
  charts.c = new Chart($('#chC'), { type: 'bar', data: { labels: Object.keys(bc), datasets: [{ data: Object.values(bc), backgroundColor: css('--p'), borderRadius: 6 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: css('--ln') } }, x: { grid: { display: false } } } } });
}

/* ---------- detail drawer ---------- */
function assignForm(c) {
  const k = c.assignedTo ? 'Reassign' : 'Assign';
  return `<div class="af2"><h3>${k} staff</h3>${staff.filter(s => s.active !== false && s.specialization === (SPEC[c.category] || 'General Maintenance')).map(s => `<label class="sp"><input type="radio" name="sf" value="${s.id}" ${c.assignedTo?.id === s.id ? 'checked' : ''}><span><b>${esc(s.name)}</b><small class="mu d">${esc(s.specialization || '')}</small></span></label>`).join('') || '<p class="mu">No staff account for this category yet.</p>'}
  <h3 class="mt-3">Priority</h3><div class="seg">${PR.map(p => `<label><input type="radio" name="pr" value="${p}" ${c.priority === p ? 'checked' : ''}>${cap(p)}</label>`).join('')}</div>
  <button class="btn-x" data-act="assign" data-id="${c.id}">${k}</button></div>`;
}
const staffForm = c => `<div class="af2"><h3>Update progress</h3><div class="seg">${[['IN_PROGRESS', 'In progress'], ['RESOLVED', 'Resolved']].map(([v, l]) => `<label><input type="radio" name="ns" value="${v}" ${c.status === v || (v === 'IN_PROGRESS' && c.status === 'ASSIGNED') ? 'checked' : ''}>${l}</label>`).join('')}</div>
  <textarea id="rm" class="in" rows="3" placeholder="What was done? (optional)">${esc(c.remarks || '')}</textarea><button class="btn-x" data-act="update" data-id="${c.id}">Save update</button></div>`;
function openDrawer(id) {
  const c = list.find(x => x.id == id); if (!c) return;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, done = ['RESOLVED', 'CLOSED'].includes(c.status);
  $('#drawer').innerHTML = `<div class="dh"><div class="cl">${ic(c.category)}<div><h2>${esc(c.category)}</h2><small class="mu">Complaint #${c.id}</small></div></div><button class="x" data-act="close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
  <div class="db">${tag(c.status)}<p class="desc">${esc(c.description)}</p>${c.hasImage ? photo(c) : ''}${trk(c.status)}<div class="trk-l">${TR.map(s => `<span class="${s === c.status ? 'cur' : ''}">${SL[s]}</span>`).join('')}</div>
  <dl>${row('Reported', full(c.createdAt))}${row('Last update', full(c.updatedAt))}${row('Student', esc(c.student?.name) + (c.student?.usn ? ', ' + esc(c.student.usn) : ''))}${row('Room', esc(c.student?.roomNo || '-'))}
  ${row('Priority', `<span class="pr-${c.priority}">${cap(c.priority)}</span>`)}${row('Assigned to', c.assignedTo ? esc(c.assignedTo.name) + ', ' + esc(c.assignedTo.specialization || 'staff') : 'Not assigned yet')}${c.remarks ? row('Staff remarks', esc(c.remarks)) : ''}</dl><div id="hist"></div>
  ${me.role === 'ADMIN' && !done ? assignForm(c) : ''}${me.role === 'STAFF' && !done && c.status !== 'REOPENED' ? staffForm(c) : ''}</div>`;
  openLayer('#drawer'); $('#drawer .x').focus();
  api(`/api/complaints/${c.id}/history`).then(h => $('#hist').innerHTML = '<h3>History</h3>' + h.map(x => `<small class="d">${full(x.at)} · ${esc(x.actor)}: ${esc(x.action)}</small>`).join('')).catch(() => {});
}

/* ---------- student: new complaint ---------- */
function openNew() {
  $('#modal').innerHTML = `<div class="mb" role="dialog" aria-modal="true" aria-labelledby="mt"><div class="mh"><h2 id="mt">Report a problem</h2><button class="x" data-act="close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
  <p class="mu">Pick the closest category, then say what is wrong and where. Have more than one problem? Add each one, then submit them together.</p>
  <div id="qd"></div>
  <div class="tiles">${Object.entries(CAT).map(([k, i], j) => `<label class="tile"><input type="radio" name="cat" value="${k}" ${j ? '' : 'checked'}><i class="fa-solid fa-${i}"></i>${k}</label>`).join('')}</div>
  <textarea id="desc" class="in" rows="5" maxlength="1000" placeholder="Example: The tap in the second-floor washroom has been leaking since Monday."></textarea>
  <div class="up" id="up"><input type="file" id="img" accept="image/jpeg,image/png,image/gif,image/webp" hidden>
    <button type="button" class="drop" id="drop" data-act="pick"><i class="fa-regular fa-image"></i><span><b>Add a photo</b> <em>(optional)</em><small class="mu d">JPG, PNG, GIF or WebP, up to 5 MB. Drop it here or click to browse.</small></span></button>
    <div class="pv" id="pv" hidden><img id="pvi" alt="Selected photo preview"><span><b id="pvn"></b><small class="mu d" id="pvs"></small></span><button type="button" class="x" data-act="unpick" aria-label="Remove photo"><i class="fa-solid fa-xmark"></i></button></div></div>
  <div class="mf"><small class="mu" id="cnt">0 / 1000</small><div class="mfb"><button type="button" class="btn-x ghost" data-act="addmore"><i class="fa-solid fa-plus"></i>Add another</button><button class="btn-x" data-act="submit" id="sub">Submit complaint</button></div></div></div>`;
  queue.forEach(q => URL.revokeObjectURL(q.url)); queue = [];
  openLayer('#modal'); $('#desc').oninput = e => { $('#cnt').textContent = e.target.value.length + ' / 1000'; syncSubmit(); }; $('#desc').focus();
  initUpload(); renderQueue();
}
/* ---------- several complaints in one go ---------- */
const MAX_BATCH = 10;
let queue = [];   // complaints added but not submitted yet: { cat, desc, file, url }
function syncSubmit() {
  const b = $('#sub'); if (!b) return;
  const total = queue.length + ($('#desc').value.trim() ? 1 : 0);
  b.textContent = total > 1 ? `Submit ${total} complaints` : 'Submit complaint';
}
function renderQueue() {
  const box = $('#qd'); if (!box) return;
  box.innerHTML = queue.length ? `<div class="qh"><b>Ready to submit (${queue.length})</b><small class="mu">Fill the form below to add more</small></div>
    <ul class="ql">${queue.map((q, i) => `<li>${ic(q.cat)}<span class="qt"><b>${esc(q.cat)}</b><small class="mu d clip">${esc(q.desc)}</small></span>
      ${q.file ? `<img src="${q.url}" alt="Attached photo">` : ''}<button type="button" class="x" data-act="qdel" data-i="${i}" aria-label="Remove this complaint"><i class="fa-solid fa-xmark"></i></button></li>`).join('')}</ul>` : '';
  syncSubmit();
}
function addMore() {
  const d = $('#desc').value.trim(); if (!d) return toast('Describe the problem before adding another', 'err');
  if (queue.length + 1 >= MAX_BATCH) return toast(`You can send up to ${MAX_BATCH} complaints at a time. Submit these first.`, 'err');
  queue.push({ cat: $('input[name=cat]:checked').value, desc: d, file: picked, url: picked ? URL.createObjectURL(picked) : '' });
  picked = null; $('#desc').value = ''; $('#cnt').textContent = '0 / 1000'; clearPhoto(); renderQueue();
  $('#desc').focus(); toast(`Added. ${queue.length} ready, now fill in the next one`);
}
function dropQueued(i) {
  const q = queue.splice(i, 1)[0]; if (q?.url) URL.revokeObjectURL(q.url); renderQueue();
}
/* ---------- photo picker ---------- */
const MAX_IMG = 5 * 1024 * 1024, IMG_OK = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
let picked = null;
function setPhoto(file) {
  if (!file) return;
  if (!IMG_OK.includes(file.type)) return toast('Use a JPG, PNG, GIF or WebP image', 'err');
  if (file.size > MAX_IMG) return toast('Image must be 5 MB or smaller', 'err');
  clearPhoto(); picked = file;
  $('#pvi').src = URL.createObjectURL(file); $('#pvn').textContent = file.name;
  $('#pvs').textContent = file.size < 1048576 ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB';
  $('#pv').hidden = false; $('#drop').hidden = true;
}
function clearPhoto() {
  if (!$('#pvi')) return;
  if ($('#pvi').src.startsWith('blob:')) URL.revokeObjectURL($('#pvi').src);
  picked = null; $('#img').value = ''; $('#pvi').removeAttribute('src'); $('#pv').hidden = true; $('#drop').hidden = false;
}
function initUpload() {
  picked = null;
  const d = $('#drop');
  $('#img').onchange = e => setPhoto(e.target.files[0]);
  ['dragenter', 'dragover'].forEach(t => d.addEventListener(t, e => { e.preventDefault(); d.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => d.addEventListener(t, e => { e.preventDefault(); d.classList.remove('over'); }));
  d.addEventListener('drop', e => setPhoto(e.dataTransfer.files[0]));
}
async function submitNew() {
  const d = $('#desc').value.trim(), items = [...queue];
  if (d) items.push({ cat: $('input[name=cat]:checked').value, desc: d, file: picked, url: '' });
  if (!items.length) return toast('Describe the problem before submitting', 'err');
  const btns = $$('#modal [data-act=submit], #modal [data-act=addmore]'); btns.forEach(b => b.disabled = true);
  const failed = []; let ok = 0, lastId = null, err = '';
  for (const it of items) {
    const fd = new FormData(); fd.append('category', it.cat); fd.append('description', it.desc);
    if (it.file) fd.append('image', it.file, it.file.name);
    try { lastId = (await api('/api/student/complaints', 'POST', fd)).id; ok++; }
    catch (e) { err = e.message; failed.push(it); }
  }
  if (ok) { newId = lastId; f.s = ''; await load().catch(() => {}); }
  if (!failed.length) {
    items.forEach(it => it.url && URL.revokeObjectURL(it.url)); queue = [];
    closeAll(); toast(ok > 1 ? `${ok} complaints submitted` : 'Complaint submitted'); route(); setTimeout(() => newId = null, 2500); return;
  }
  // some failed: keep only those in the list so nothing is sent twice
  queue.forEach(q => { if (!failed.includes(q) && q.url) URL.revokeObjectURL(q.url); });
  failed.forEach(it => { if (!it.url && it.file) it.url = URL.createObjectURL(it.file); });
  queue = failed; $('#desc').value = ''; $('#cnt').textContent = '0 / 1000'; clearPhoto(); renderQueue();
  btns.forEach(b => b.disabled = false);
  if (ok) route();
  toast(ok ? `${ok} submitted, ${failed.length} failed: ${err}` : err, 'err');
}
async function save(u, b, msg, id, reopen) {
  try { await api(u, 'PUT', b); toast(msg); await load(); route(); reopen ? openDrawer(id) : closeAll(); } catch (e) { toast(e.message, 'err'); }
}
function theme() {
  const d = document.documentElement, t = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = t;
  try { localStorage.setItem('hx-theme', t); } catch (e) {}
  $('#thm i').className = 'fa-solid fa-' + (t === 'dark' ? 'sun' : 'moon'); if (view === 'overview') route();
}

/* ---------- photos ---------- */
function photo(c, cls = '') {
  const u = `/api/complaints/${c.id}/image`;
  return `<button type="button" class="ph-wrap ${cls}" data-act="zoom" data-src="${u}"><span>Loading image…</span><img src="${u}" alt="Complaint photo" onload="this.previousElementSibling.remove()" onerror="this.parentNode.textContent='Image unavailable'"></button>`;
}
function zoom(src) {
  const d = document.createElement('dialog'); d.className = 'lb';
  d.innerHTML = `<img src="${src}" alt="Complaint photo, enlarged">`;
  d.onclick = () => d.close(); d.onclose = () => d.remove();
  document.body.append(d); d.showModal();
}
/* ---------- manage staff ---------- */
function staffView() {
  const b = (a, id, l) => `<button class="btn-x sm ghost" data-act="${a}" data-id="${id}">${l}</button>`;
  $('#main').innerHTML = head('Manage Staff', `${staff.length} staff accounts`, '<button class="btn-x" data-act="sform">Add staff</button>') +
    `<div class="pn tw"><table class="tbl"><thead><tr><th>Name</th><th>Login email</th><th>Phone</th><th>Designation</th><th>Status</th><th>Actions</th></tr></thead><tbody>${staff.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone || '-')}</td><td>${esc(x.specialization)}</td><td>${x.active === false ? 'Inactive' : 'Active'}</td><td>${b('sform', x.id, 'Edit')} ${b('stog', x.id, x.active === false ? 'Activate' : 'Deactivate')} ${b('sdel', x.id, 'Delete')}</td></tr>`).join('')}</tbody></table></div>`;
}
function staffForm2(id) {
  const x = staff.find(v => v.id == id) || {};
  const inp = (k, l, t = 'text') => `<label class="d">${l}<input id="s_${k}" type="${t}" class="in" value="${esc(x[k] || '')}" autocomplete="new-password"></label>`;
  $('#modal').innerHTML = `<div class="mb"><div class="mh"><h2>${id ? 'Edit' : 'Add'} staff</h2><button class="x" data-act="close">×</button></div>
    ${inp('name', 'Full name')}${inp('email', 'Email', 'email')}${inp('password', id ? 'New password (blank keeps current)' : 'Password', 'password')}${inp('phone', 'Phone number', 'tel')}
    <label class="d">Category and designation<select id="s_specialization" class="in">${Object.entries(SPEC).map(([c, d]) => `<option value="${d}" ${x.specialization === d ? 'selected' : ''}>${c} – ${d}</option>`).join('')}</select></label>
    <div class="mf"><span></span><button class="btn-x" data-act="ssave" data-id="${id || ''}">Save</button></div></div>`;
  openLayer('#modal');
}
function staffSave(id) {
  const b = Object.fromEntries(['name', 'email', 'password', 'phone', 'specialization'].map(k => [k, $('#s_' + k).value]));
  staffCall('/api/admin/staff' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', b);
}
async function staffCall(u, m, b) {
  try { await api(u, m, b); closeAll(); await load(); route(); toast('Saved'); } catch (e) { toast(e.message, 'err'); }
}

/* ---------- events ---------- */
async function act(a) {
  const k = a.dataset.act, id = a.dataset.id;
  if (k === 'zoom') zoom(a.dataset.src); else if (k === 'sform') staffForm2(id); else if (k === 'ssave') staffSave(id);
  else if (k === 'stog') staffCall(`/api/admin/staff/${id}/active`, 'PUT', { active: staff.find(x => x.id == id).active === false });
  else if (k === 'sdel') { if (a.dataset.sure) staffCall(`/api/admin/staff/${id}`, 'DELETE'); else { a.dataset.sure = 1; a.textContent = 'Confirm delete'; } }
  else if (k === 'new') openNew(); else if (k === 'pick') $('#img').click(); else if (k === 'unpick') clearPhoto(); else if (k === 'close') closeAll(); else if (k === 'submit') submitNew(); else if (k === 'addmore') addMore(); else if (k === 'qdel') dropQueued(+a.dataset.i);
  else if (k === 'theme') theme(); else if (k === 'menu') { $('#side').classList.add('open'); $('#ov').classList.add('open'); }
  else if (k === 'out') { await api('/api/auth/logout', 'POST'); location.href = 'login.html'; }
  else if (k === 'refresh') { try { await load(); route(); toast('Up to date'); } catch (e) { toast(e.message, 'err'); } }
  else if (k === 'start') save(`/api/staff/complaints/${id}/status`, { status: 'IN_PROGRESS', remarks: list.find(c => c.id == id)?.remarks || '' }, 'Work started', id, false);
  else if (k === 'assign') { const s = $('input[name=sf]:checked'); if (!s) return toast('Choose a staff member first', 'err'); save(`/api/admin/complaints/${id}/assign`, { staffId: s.value, priority: $('input[name=pr]:checked').value }, 'Complaint assigned', id, true); }
  else if (k === 'update') save(`/api/staff/complaints/${id}/status`, { status: $('input[name=ns]:checked').value, remarks: $('#rm').value }, 'Status updated', id, true);
}
document.addEventListener('click', e => {
  if (e.target.id === 'modal') return closeAll();
  if (e.target.closest('.nv[href]')) { f.s = ''; f.q = ''; }
  const g = e.target.closest('[data-go]'); if (g) { f.s = g.dataset.go; return view === 'overview' ? (location.hash = '#complaints') : paint(); }
  const a = e.target.closest('[data-act]'); if (a) return act(a);
  const r = e.target.closest('[data-id]'); if (r && !e.target.closest('#drawer')) openDrawer(r.dataset.id);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { f.q = e.target.value.trim().toLowerCase(); paint(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAll();
  else if (e.key === '/' && $('#q') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
  else if (e.key === 'Enter' && e.target.matches('[data-id][tabindex]')) openDrawer(e.target.dataset.id);
});
addEventListener('hashchange', () => me && route());

(async function init() {
  try { me = await api('/api/auth/me'); } catch (e) { return; }
  $('#who').innerHTML = `<span class="av">${esc(me.name[0])}</span><span><b>${esc(me.name)}</b><small>${ROLE[me.role]}</small></span>`;
  $('#thm i').className = 'fa-solid fa-' + (document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  $('#today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#main').innerHTML = '<div class="sk"></div>'.repeat(4);
  try { await load(); } catch (e) { toast(e.message, 'err'); return; }
  route();
})();
