const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => 'Rs ' + Number(n || 0).toLocaleString();
const A = { token: localStorage.getItem('stoken'), user: JSON.parse(localStorage.getItem('suser') || 'null'), tab: 'orders' };
const TABS = [['orders', 'Orders'], ['pos', 'POS'], ['payments', 'Payments'], ['recipes', 'Recipes'], ['team', 'Staff'], ['tables', 'Tables'], ['reservations', 'Reservations'], ['inventory', 'Inventory'], ['menu', 'Menu'], ['reports', 'Reports']];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', ...(A.token ? { Authorization: 'Bearer ' + A.token } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401) logout(); throw new Error(d.error || 'Request failed'); }
  return d;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
const run = (p) => p.catch((e) => toast(e.message));

function boot() {
  const ok = !!A.token; $('#login').hidden = ok; $('#app').hidden = !ok; if (!ok) return;
  const isAdmin = A.user.role === 'admin';
  $('#who').textContent = `${A.user.name} (${A.user.role})`;
  const tabs = TABS.filter(([k]) => isAdmin || !['reports', 'menu', 'team'].includes(k));
  $('#tabs').innerHTML = tabs.map(([k, l]) => `<button class="tab ${k === A.tab ? 'on' : ''}" data-k="${k}">${l}</button>`).join('');
  document.querySelectorAll('#tabs .tab').forEach((b) => (b.onclick = () => { A.tab = b.dataset.k; boot(); }));
  render();
}
function logout() { A.token = null; localStorage.removeItem('stoken'); localStorage.removeItem('suser'); clearInterval(A.timer); boot(); }
$('#out').onclick = logout;
$('#lf').onsubmit = async (e) => {
  e.preventDefault();
  try { const r = await api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); A.token = r.token; A.user = r.user; localStorage.setItem('stoken', r.token); localStorage.setItem('suser', JSON.stringify(r.user)); boot(); }
  catch (err) { $('#le').textContent = err.message; }
};

function render() {
  clearInterval(A.timer);
  $('#page').innerHTML = '<p>Loading…</p>';
  window[A.tab]();
  if (A.tab === 'orders') A.timer = setInterval(orders, 10000);
}

// ---- Orders ----
const NEXT = { pending: ['preparing', 'Start preparing'], preparing: ['ready', 'Mark ready'], ready: ['served', 'Mark served'], };
async function orders() {
  const list = await api('/orders?scope=open').catch(() => []);
  $('#page').innerHTML = `<div class="head" style="margin-bottom:18px"><h2 style="font-size:40px">Open orders</h2><span style="color:var(--muted)">${list.length} active · refreshes every 10s</span></div>` +
    (list.length ? `<div class="cards">${list.map((o) => `<div class="ocard"><h3><span>#${o.id} ${o.type === 'dine-in' ? 'Table ' + o.table_number : 'Takeaway'}</span><span class="pill ${o.status}">${o.status}</span></h3>
      <div style="color:var(--muted);font-size:14px">${esc(o.customer_name)} · ${new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      <ul>${o.items.map((i) => `<li>${i.qty} × ${esc(i.name)}</li>`).join('')}</ul>${o.notes ? `<div style="font-size:14px">Note: ${esc(o.notes)}</div>` : ''}
      <b>${money(o.total)}</b>${o.pay_choice && !o.pay_method ? `<div>Wants to pay: ${esc(o.pay_choice)}${o.pay_ref ? ' · ID ' + esc(o.pay_ref) : ''}</div>` : ''}<div class="acts">${o.pay_method ? `<span class="pill">paid · ${o.pay_method}</span>` : `<button class="btn sm" data-pay="${o.id}">Take payment</button>`}${NEXT[o.status] ? `<button class="btn sm primary" data-s="${NEXT[o.status][0]}" data-id="${o.id}">${NEXT[o.status][1]}</button>` : ''}<button class="btn sm danger" data-s="cancelled" data-id="${o.id}">Cancel</button></div></div>`).join('')}</div>` : '<div class="empty">No open orders right now.</div>');
  document.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = () => checkout(list.find((o) => o.id === +b.dataset.pay))));
  document.querySelectorAll('[data-s]').forEach((b) => (b.onclick = async () => {
    if (b.dataset.s === 'cancelled' && !confirm('Cancel this order? Ingredients return to stock.')) return;
    await run(api(`/orders/${b.dataset.id}/status`, { method: 'PATCH', body: { status: b.dataset.s } })); orders();
  }));
}

// ---- Tables ----
async function tables() {
  const list = await api('/tables');
  $('#page').innerHTML = `<h2 style="font-size:40px;margin-bottom:6px">Floor</h2><p style="color:var(--muted);margin:0 0 18px">Tables occupy automatically when an order is placed and free up when the bill is paid. Tap a table to override.</p>
  <div class="tgrid">${list.map((t) => `<div class="tbl ${t.status}" data-id="${t.id}" data-st="${t.status}"><b>${t.number}</b>${t.capacity} seats<br><span class="pill ${t.status === 'occupied' ? 'cancelled' : ''}">${t.status}</span></div>`).join('')}</div>`;
  document.querySelectorAll('.tbl').forEach((el) => (el.onclick = async () => { await run(api('/tables/' + el.dataset.id, { method: 'PATCH', body: { status: el.dataset.st === 'free' ? 'occupied' : 'free' } })); tables(); }));
}

// ---- Reservations ----
async function reservations(date) {
  const list = await api('/reservations' + (date ? '?date=' + date : ''));
  $('#page').innerHTML = `<div class="head" style="margin-bottom:18px"><h2 style="font-size:40px">Reservations</h2><div class="inline"><input type="date" id="rd" value="${date || ''}" style="width:auto"><button class="btn sm" id="rall">Upcoming</button></div></div>` +
    (list.length ? `<div class="twrap"><table><thead><tr><th>When</th><th>Guest</th><th>Party</th><th>Table</th><th>Code</th><th>Status</th><th></th></tr></thead><tbody>${list.map((r) => `<tr><td>${r.date} ${r.time}</td><td><b>${esc(r.customer_name)}</b><div style="color:var(--muted);font-size:13px">${esc(r.phone)}${r.notes ? ' · ' + esc(r.notes) : ''}</div></td><td>${r.party_size}</td><td>T${r.table_number}</td><td>${r.code}</td>
    <td><span class="pill ${r.status}">${r.status.replace('_', ' ')}</span></td><td><div class="acts" style="padding:0">${r.status === 'booked' ? `<button class="btn sm primary" data-r="seated" data-id="${r.id}">Seat</button><button class="btn sm" data-r="no_show" data-id="${r.id}">No-show</button><button class="btn sm danger" data-r="cancelled" data-id="${r.id}">Cancel</button>` : r.status === 'seated' ? `<button class="btn sm primary" data-r="completed" data-id="${r.id}">Complete</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No reservations for this view.</div>');
  $('#rd').onchange = (e) => reservations(e.target.value); $('#rall').onclick = () => reservations();
  document.querySelectorAll('[data-r]').forEach((b) => (b.onclick = async () => { await run(api(`/reservations/${b.dataset.id}/status`, { method: 'PATCH', body: { status: b.dataset.r } })); reservations(date); }));
}

// ---- Inventory ----

async function inventory() {
  const list = await api('/inventory');

  $('#page').innerHTML = `
    <div class="head" style="margin-bottom:18px">
      <h2 style="font-size:40px">Inventory</h2>
      <span style="color:var(--muted)">Manage ingredients and stock levels.</span>
    </div>

    <div class="box" style="margin-bottom:18px">
      <h3>Add new ingredient</h3>
      <form id="ingredientForm" class="inline" style="flex-wrap:wrap;gap:10px">
        <input name="name" placeholder="Ingredient name" required>
        <input name="unit" placeholder="Unit (kg, L, pcs)" required>
        <input name="stock" type="number" min="0" step="any" value="0" placeholder="Starting stock">
        <input name="reorder_level" type="number" min="0" step="any" value="0" placeholder="Reorder level">
        <button class="btn primary" type="submit">Add ingredient</button>
      </form>
    </div>

    <div class="twrap">
      <table>
        <thead>
          <tr>
            <th>Ingredient</th>
            <th>In stock</th>
            <th>Reorder at</th>
            <th>Status</th>
            <th>Restock</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((i) => `
            <tr>
              <td><b>${esc(i.name)}</b></td>
              <td>${i.stock} ${esc(i.unit)}</td>
              <td>${i.reorder_level} ${esc(i.unit)}</td>
              <td>
                ${i.out
                  ? '<span class="pill out">out of stock</span>'
                  : i.low
                    ? '<span class="pill low">low</span>'
                    : '<span class="pill">ok</span>'}
              </td>
              <td>
                <div class="inline">
                  <input type="number" min="0" step="any" placeholder="+ qty" data-q="${i.id}">
                  <button class="btn sm primary" data-add="${i.id}">Add</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  $('#ingredientForm').onsubmit = async (e) => {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const name = String(form.get('name') || '').trim();
    const unit = String(form.get('unit') || '').trim();
    const stock = Number(form.get('stock'));
    const reorder_level = Number(form.get('reorder_level'));

    if (!name || !unit || !Number.isFinite(stock) || stock < 0 ||
        !Number.isFinite(reorder_level) || reorder_level < 0) {
      return toast('Enter valid ingredient details.');
    }

    await run(api('/inventory', {
      method: 'POST',
      body: { name, unit, stock, reorder_level }
    }));

    toast('Ingredient added');
    inventory();
  };

  document.querySelectorAll('[data-add]').forEach((b) => {
    b.onclick = async () => {
      const v = $(`[data-q="${b.dataset.add}"]`).value;

      if (!(Number(v) > 0)) {
        return toast('Enter a quantity above zero.');
      }

      await run(api('/inventory/' + b.dataset.add, {
        method: 'PATCH',
        body: { restock: Number(v) }
      }));

      toast('Stock updated');
      inventory();
    };
  });
}


// ---- Menu (manager) ----
async function menu() {
  const list = await api('/menu/all');
  $('#page').innerHTML = `<h2 style="font-size:40px;margin-bottom:18px">Menu</h2><div class="twrap"><table><thead><tr><th>Dish</th><th>Category</th><th>Price</th><th>Can make</th><th>Visible</th></tr></thead><tbody>${list.map((m) => `<tr><td><b>${esc(m.name)}</b></td><td>${esc(m.category)}</td><td>${money(m.price)}</td><td>${m.servings_left >= 999 ? '–' : m.servings_left}</td>
  <td><button class="btn sm ${m.available ? '' : 'danger'}" data-v="${m.id}" data-a="${m.available ? 1 : 0}">${m.available ? 'Shown · hide' : 'Hidden · show'}</button></td></tr>`).join('')}</tbody></table></div>`;
  document.querySelectorAll('[data-v]').forEach((b) => (b.onclick = async () => { await run(api('/menu/' + b.dataset.v, { method: 'PUT', body: { available: b.dataset.a !== '1' } })); menu(); }));
}

// ---- Reports (manager) ----
async function reports(date = today()) {
  const [d, alerts] = await Promise.all([api('/reports/daily?date=' + date), api('/reports/stock-alerts')]);
  const max = Math.max(1, ...d.by_hour.map((h) => h.revenue));
  $('#page').innerHTML = `<div class="head" style="margin-bottom:18px"><h2 style="font-size:40px">Daily report</h2><input type="date" id="rdate" value="${date}" style="width:auto"></div>
  <div class="stats"><div class="stat"><b>${money(d.revenue)}</b><span>Sales (excl. cancelled)</span></div><div class="stat"><b>${d.orders}</b><span>Orders</span></div><div class="stat"><b>${money(d.average_order)}</b><span>Average order</span></div><div class="stat"><b>${money(d.collected)}</b><span>Payments collected</span></div></div>
  <div class="two-col"><div class="box"><h3>Top dishes</h3>${d.top_items.length ? d.top_items.map((t) => `<div class="hbar"><span style="flex:1">${esc(t.name)}</span><b>${t.qty}</b><span style="color:var(--muted);width:90px;text-align:right">${money(t.revenue)}</span></div>`).join('') : '<span style="color:var(--muted)">No sales on this day.</span>'}</div>
  <div class="box"><h3>Sales by hour</h3>${d.by_hour.length ? d.by_hour.map((h) => `<div class="hbar"><span style="width:44px">${h.hour}:00</span><i style="width:${Math.round(h.revenue / max * 100)}%"></i><span>${money(h.revenue)}</span></div>`).join('') : '<span style="color:var(--muted)">No sales on this day.</span>'}</div></div>
  <div class="box" style="margin-top:16px"><h3>Stock alerts</h3>${alerts.length ? alerts.map((a) => `<div class="hbar"><span style="flex:1"><b>${esc(a.name)}</b></span><span>${a.stock} ${a.unit} left</span><span class="pill ${a.out ? 'out' : 'low'}">${a.out ? 'out' : 'low'}</span></div>`).join('') : '<span style="color:var(--muted)">All ingredients are above their reorder level.</span>'}</div>`;
  $('#rdate').onchange = (e) => reports(e.target.value);
}

boot();
