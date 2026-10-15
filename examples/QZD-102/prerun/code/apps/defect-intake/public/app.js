// Defect Intake UI. Plain ES module, no framework: the server API is the source of truth.

const $ = (sel) => document.querySelector(sel);
const SEVERITY_LABEL = { S1: 'S1 Critical', S2: 'S2 Major', S3: 'S3 Minor', S4: 'S4 Cosmetic' };
const STATUS_LABEL = { NEW: 'New', TRIAGED: 'Triaged', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed', REJECTED: 'Rejected' };
const ACTION_LABEL = { TRIAGED: 'Triage', IN_PROGRESS: 'Start', RESOLVED: 'Resolve', CLOSED: 'Close', REJECTED: 'Reject' };

let meta = null;

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.error?.message || 'Request failed'), { details: body.error?.details });
  return body.data;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) node.append(c);
  return node;
}

function ageText(iso) {
  const hours = (Date.now() - Date.parse(iso)) / 36e5;
  if (hours < 1) return 'just now';
  if (hours < 48) return `${Math.round(hours)}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

// Extra badges for a defect. Feature work (for example SLA flags) adds to this list.
function badgesFor(d) {
  const out = [];
  if (d.sla && d.sla.breached) out.push(el('span', { class: 'chip badge-breach', title: 'Response SLA breached' }, `⚠ SLA breached · ${d.sla.hoursOverdue}h over`));
  else if (d.sla && d.sla.dueSoon) out.push(el('span', { class: 'chip badge-soon', title: 'Response due within the hour' }, '⏱ Due soon'));
  return out;
}

function renderDefect(d) {
  const next = meta.transitions[d.status] || [];
  return el('li', { class: `defect${d.sla && d.sla.breached ? ' breached' : ''}`, 'data-id': d.id },
    el('div', {},
      el('div', { class: 'title' }, d.title),
      el('div', { class: 'meta' },
        el('span', {}, d.id),
        el('span', { class: `chip sev-${d.severity}` }, SEVERITY_LABEL[d.severity]),
        el('span', { class: 'chip status' }, STATUS_LABEL[d.status]),
        el('span', {}, d.component),
        el('span', {}, `${d.reporter} · ${ageText(d.createdAt)}`),
        el('span', { class: 'badges' }, badgesFor(d)),
      ),
    ),
    el('div', { class: 'actions' },
      next.map((s) => el('button', { type: 'button', onclick: () => move(d.id, s), 'aria-label': `${ACTION_LABEL[s]} ${d.id}` }, ACTION_LABEL[s])),
    ),
  );
}

async function loadList() {
  const params = new URLSearchParams([...new FormData($('#filters'))].filter(([, v]) => v));
  const defects = await api(`/api/defects?${params}`);
  $('#defects').replaceChildren(...defects.map(renderDefect));
  $('#empty').hidden = defects.length > 0;
}

async function loadSummary() {
  const s = await api('/api/summary');
  $('#t-open').textContent = s.open;
  $('#t-critical').textContent = s.critical;
  $('#t-untriaged').textContent = s.untriaged;
  const max = Math.max(1, ...Object.values(s.byComponent));
  $('#t-components').replaceChildren(...Object.entries(s.byComponent).map(([c, n]) =>
    el('div', { class: 'bar' }, el('span', {}, c), el('span', { class: 'track' }, el('span', { class: 'fill', style: `width:${(n / max) * 100}%` })), el('span', {}, String(n)))));
}

async function move(id, status) {
  try {
    await api(`/api/defects/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await refresh();
  } catch (err) {
    alert(err.message);
  }
}

async function refresh() {
  await Promise.all([loadList(), loadSummary()]);
}

function fillSelect(select, values, labels = {}) {
  for (const v of values) select.append(el('option', { value: v }, labels[v] || v));
}

async function init() {
  meta = await api('/api/meta');
  const f = $('#filters');
  fillSelect(f.status, meta.statuses, STATUS_LABEL);
  fillSelect(f.severity, meta.severities, SEVERITY_LABEL);
  fillSelect(f.component, meta.components);
  f.addEventListener('change', loadList);

  const form = $('#log');
  fillSelect(form.component, meta.components);
  fillSelect(form.severity, meta.severities, SEVERITY_LABEL);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#form-msg');
    try {
      const d = await api('/api/defects', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      msg.className = 'msg ok';
      msg.textContent = `${d.id} logged.`;
      form.reset();
      await refresh();
    } catch (err) {
      msg.className = 'msg err';
      msg.textContent = err.details ? err.details.join('; ') : err.message;
    }
  });

  await refresh();
}

init();
