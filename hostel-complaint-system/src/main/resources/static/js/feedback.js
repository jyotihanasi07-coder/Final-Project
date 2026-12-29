// Satisfaction feedback (student) and feedback dashboard (warden)
const ASK = 'Your complaint has been marked as resolved. Are you satisfied with the work completed?';
const WHY = ['Work quality', 'Staff behaviour', 'Time taken', 'Problem not completely solved', 'Other'];
NAV.ADMIN.push(['feedback', 'star', 'Feedback']);
const basePaint = paint, baseDrawer = openDrawer, baseList = listView;
paint = () => {
  if (!$('#res')) return;
  basePaint();
  const due = me.role === 'STUDENT' ? list.filter(c => c.status === 'RESOLVED') : [];
  $('#res').insertAdjacentHTML('afterbegin', due.map(c => `<div class="pn mb-3" role="status"><b>#${c.id} ${esc(c.category)}</b><p>${ASK}</p><button class="btn-x sm" data-id="${c.id}">Give feedback</button></div>`).join(''));
};
listView = () => view === 'feedback' ? showFeedback() : baseList();
openDrawer = id => {
  baseDrawer(id);
  const c = list.find(x => x.id == id);
  if (!c || me.role !== 'STUDENT' || c.status !== 'RESOLVED') return;
  $('#drawer .db').insertAdjacentHTML('afterbegin', `<form id="fb" class="pn mb-3" data-cid="${c.id}"><p><b>${ASK}</b></p>
    <label class="d"><input type="radio" name="satisfied" value="true" required> Yes, I am satisfied</label>
    <label class="d"><input type="radio" name="satisfied" value="false"> No, I am not satisfied (reopens the complaint)</label>
    <div data-if="true" hidden><label class="l">Rating</label><select name="rating" class="in"><option value="">Choose stars</option>${[5, 4, 3, 2, 1].map(v => `<option value="${v}">${'★'.repeat(v)} (${v})</option>`).join('')}</select></div>
    <label class="l">About</label><select name="category" class="in"><option value="">Choose a category</option>${WHY.map(w => `<option>${w}</option>`).join('')}</select>
    <label class="l">Comments</label><textarea name="comment" class="in" rows="3" maxlength="1000"></textarea>
    <div data-if="false" hidden><label class="l">Photo (optional)</label><input type="file" name="image" accept="image/*" class="in"></div>
    <button class="btn-x mt-3">Submit feedback</button></form>`);
};
document.addEventListener('change', e => {
  if (e.target.name !== 'satisfied') return;
  const form = e.target.form, yes = e.target.value === 'true';
  form.querySelectorAll('[data-if]').forEach(d => d.hidden = d.dataset.if !== String(yes));
  form.rating.required = yes;
  form.category.required = form.comment.required = !yes;
  if (yes) form.image.value = '';
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fb') return;
  e.preventDefault();
  const form = e.target, btn = form.querySelector('button'), data = new FormData(form);
  if (!form.image.files.length) data.delete('image');
  if (!data.get('rating')) data.delete('rating');
  btn.disabled = true;
  try {
    await api(`/api/student/complaints/${form.dataset.cid}/feedback`, 'POST', data);
    closeAll(); await load(); route(); toast('Feedback submitted');
  } catch (err) { btn.disabled = false; toast(err.message, 'err'); }
});
async function showFeedback() {
  $('#main').innerHTML = '<div class="sk"></div>';
  try {
    const s = await api('/api/admin/feedback');
    if (view !== 'feedback') return;
    const stat = (l, v) => `<div class="col-6 col-lg"><div class="pn"><small class="mu">${l}</small><h2>${v}</h2></div></div>`;
    const open = list.filter(c => c.status === 'REOPENED');
    $('#main').innerHTML = head('Feedback', 'What students say about completed work.') +
      `<div class="row g-3 mb-3">${stat('Total feedback', s.total)}${stat('Satisfied', s.satisfied)}${stat('Unsatisfied', s.unsatisfied)}${stat('Average rating', s.average == null ? '-' : s.average.toFixed(1) + ' / 5')}${stat('Satisfaction', s.percent == null ? '-' : s.percent + '%')}</div>` +
      (s.total ? `<div class="split mb-3" role="img" aria-label="${s.percent}% satisfied"><span style="width:${s.percent}%"></span></div>` : '') +
      `<div class="pn mb-3"><h3>Needs attention</h3>${open.length ? open.map(c => `<button class="btn-x ghost sm me-2" data-id="${c.id}">#${c.id} ${esc(c.category)}</button>`).join('') : '<p class="mu">No reopened complaints.</p>'}</div>
      <div class="pn"><h3>Comments</h3>${s.items.length ? s.items.map(f => `<div class="mb-3"><b>#${f.complaint.id} ${esc(f.complaint.category)}</b>, ${esc(f.complaint.student?.name)}: ${f.satisfied ? '★'.repeat(f.rating) : 'Not satisfied'}<small class="d mu">${esc(f.category || '')} ${full(f.createdAt)}</small>${esc(f.comment)} ${f.hasImage ? `<a href="/api/admin/feedback/${f.id}/image" target="_blank">View photo</a>` : ''}</div>`).join('') : '<p class="mu">No feedback yet.</p>'}</div>`;
  } catch (err) { toast(err.message, 'err'); }
}
