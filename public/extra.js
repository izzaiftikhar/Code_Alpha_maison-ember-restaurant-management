/* POS, checkout, payments, recipes and staff salaries */
const head = (t, extra = '') => `<div class="head" style="margin-bottom:18px"><h2 style="font-size:40px">${t}</h2>${extra}</div>`;
const table = (cols, rows) => `<div class="twrap"><table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${cols.length}">Nothing here yet.</td></tr>`}</tbody></table></div>`;
const cart = new Map();

async function pos() {
  const [menuList, tableList] = await Promise.all([api('/menu/all'), api('/tables')]);
  const dishes = menuList.filter((m) => m.available);
  $('#page').innerHTML = head('Point of sale') + `<div class="two-col"><div class="cards">${dishes.map((d) => `<button class="box" data-d="${d.id}" style="cursor:pointer;text-align:left"><b>${esc(d.name)}</b><br>${money(d.price)}</button>`).join('')}</div>
    <div class="box" style="align-self:start;position:sticky;top:12px"><h3>Current order</h3><div id="cart"></div>
    <label>Customer</label><input id="cn" value="Walk-in"><label>Table</label><select id="tb"><option value="">Takeaway</option>${tableList.map((t) => `<option value="${t.id}">Table ${t.number}</option>`).join('')}</select>
    <button class="btn primary" id="go" style="width:100%;margin-top:12px">Checkout</button></div></div>`;
  const draw = () => {
    let total = 0;
    $('#cart').innerHTML = [...cart].map(([id, q]) => { const d = dishes.find((x) => x.id === id); if (!d) { cart.delete(id); return ''; } total += q * d.price;
      return `<div class="hbar"><span style="flex:1">${q} × ${esc(d.name)}</span><button class="btn sm" data-less="${id}">−</button><span>${money(q * d.price)}</span></div>`; }).join('') + `<h3>Total ${money(total)}</h3>`;
    document.querySelectorAll('[data-less]').forEach((b) => (b.onclick = () => { const id = +b.dataset.less; cart.get(id) > 1 ? cart.set(id, cart.get(id) - 1) : cart.delete(id); draw(); }));
  };
  document.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { const id = +b.dataset.d; cart.set(id, Math.min(20, (cart.get(id) || 0) + 1)); draw(); }));
  $('#go').onclick = () => run((async () => {
    if (!cart.size) return toast('Add a dish first.');
    $('#go').disabled = true;
    try {
      const table_id = $('#tb').value;
      const o = await api('/orders', { method: 'POST', body: { type: table_id ? 'dine-in' : 'takeaway', table_id: table_id || null, customer_name: $('#cn').value, items: [...cart].map(([menu_item_id, qty]) => ({ menu_item_id, qty })) } });
      cart.clear(); checkout(o);
    } finally { if ($('#go')) $('#go').disabled = false; }
  })());
  draw();
}

function checkout(o) {
  clearInterval(A.timer);
  $('#page').innerHTML = head(`Checkout #${o.id}`) + `<div class="box" style="max-width:460px"><h3>Total ${money(o.total)}</h3>
    <label>Payment method</label><select id="pm"><option value="cash">Cash</option><option value="card">Card</option><option value="scan">Scan (QR)</option></select>
    <div id="pf"></div><button class="btn primary" id="pay" style="width:100%;margin-top:12px">Confirm payment</button>
    <button class="btn" id="later" style="width:100%;margin-top:8px">Pay later</button></div>`;
  const fields = () => {
    const m = $('#pm').value;
    $('#pf').innerHTML = m === 'cash' ? `<label>Cash received</label><input id="rc" type="number" min="${o.total}" value="${o.total}"><p id="ch">Change: ${money(0)}</p>`
      : `${m === 'scan' ? '<img src="/images/pay-qr.png" alt="Add your QR as public/images/pay-qr.png" style="max-width:220px;display:block">' : '<p>Charge the card on your card machine first.</p>'}<label>${m === 'card' ? 'Approval code' : 'Transaction ID'}</label><input id="rf">`;
    if (m === 'cash') $('#rc').oninput = (e) => ($('#ch').textContent = 'Change: ' + money(Math.max(0, e.target.value - o.total)));
  };
  $('#pm').value = o.pay_choice || 'cash';
  $('#pm').onchange = fields; fields();
  if ($('#rf')) $('#rf').value = o.pay_ref || '';
  $('#later').onclick = () => { A.tab = 'orders'; boot(); };
  $('#pay').onclick = () => run((async () => {
    const p = await api('/payments', { method: 'POST', body: { order_id: o.id, method: $('#pm').value, received: $('#rc')?.value, reference: $('#rf')?.value } });
    $('#page').innerHTML = head('Payment received') + `<div class="box" style="max-width:460px"><h3>Maison Ember · Order #${o.id}</h3>${o.items.map((i) => `<div class="hbar"><span style="flex:1">${i.qty} × ${esc(i.name)}</span>${money(i.qty * i.unit_price)}</div>`).join('')}
      <p><b>Total ${money(p.amount)}</b><br>${p.method.toUpperCase()} · received ${money(p.received)} · change ${money(p.change_due)}</p><button class="btn" onclick="window.print()">Print receipt</button> <button class="btn primary" onclick="pos()">New order</button></div>`;
  })());
}

async function payments(date = today()) {
  const list = await api('/payments?date=' + date);
  const sum = (m) => money(list.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0));
  $('#page').innerHTML = head('Payments', `<input type="date" id="pd" value="${date}" style="width:auto">`) +
    `<div class="stats">${['cash', 'card', 'scan'].map((m) => `<div class="stat"><b>${sum(m)}</b><span>${m}</span></div>`).join('')}</div>` +
    table(['Order', 'Method', 'Amount', 'Reference', 'Cashier'], list.map((p) => `<tr><td>#${p.order_id}</td><td>${p.method}</td><td>${money(p.amount)}</td><td>${esc(p.reference || '–')}</td><td>${esc(p.cashier)}</td></tr>`).join(''));
  $('#pd').onchange = (e) => payments(e.target.value);
}

async function recipes() {
  const list = await api('/recipes'), admin = A.user.role === 'admin';
  $('#page').innerHTML = head('Recipes') + `<div class="cards">${list.map((d) => `<div class="box"><h3>${esc(d.name)}</h3><small>${esc(d.category)} · ${d.prep_minutes} min</small>
    <ul>${d.ingredients.map((i) => `<li>${i.qty} ${esc(i.unit)} ${esc(i.name)}</li>`).join('') || '<li>No ingredients yet (add them in Menu)</li>'}</ul>
    ${admin ? `<textarea rows="4" data-m="${d.id}" placeholder="Cooking steps">${esc(d.method)}</textarea><button class="btn sm primary" data-save="${d.id}">Save steps</button>` : `<p style="white-space:pre-line">${esc(d.method || 'Steps not added yet.')}</p>`}</div>`).join('')}</div>`;
  document.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => run(api('/recipes/' + b.dataset.save, { method: 'PUT', body: { method: $(`[data-m="${b.dataset.save}"]`).value } }).then(() => toast('Recipe saved')))));
}

async function team(month = today().slice(0, 7), edit) {
  const list = await api('/team?month=' + month), e = list.find((s) => s.id === edit) || {};
  $('#page').innerHTML = head('Staff & salaries', `<input type="month" id="mo" value="${month}" style="width:auto">`) +
    `<form id="sf" class="box inline" style="flex-wrap:wrap;gap:10px;margin-bottom:18px"><input name="name" placeholder="Name" value="${esc(e.name)}" required><input name="role" placeholder="Role (chef, waiter…)" value="${esc(e.role)}" required><input name="phone" placeholder="Phone" value="${esc(e.phone)}"><input name="salary" type="number" min="0" placeholder="Monthly salary" value="${e.salary ?? ''}" required><input name="skills" placeholder="Skills" value="${esc(e.skills)}" style="flex-basis:100%"><button class="btn primary">${e.id ? 'Save changes' : 'Add staff'}</button></form>` +
    `<div class="team-grid">${list.map((s) => `<article class="glass${s.active ? '' : ' off'}">
      <div class="avatar">${esc(s.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</div>
      <h3>${esc(s.name)}</h3><span class="pill">${esc(s.role)}${s.active ? '' : ' · inactive'}</span>
      <div class="skills">${String(s.skills || '').split(',').filter((k) => k.trim()).map((k) => `<span>${esc(k.trim())}</span>`).join('')}</div>
      <p><b>${money(s.salary)}</b> / month${s.phone ? '<br>' + esc(s.phone) : ''}</p>
      <div class="pay">${s.paid_net != null ? `<b>✓ Paid ${money(s.paid_net)}</b>` : s.active ? `<input type="number" min="0" placeholder="Bonus" data-b="${s.id}"><input type="number" min="0" placeholder="Deduct" data-x="${s.id}"><button class="btn sm primary" data-pay="${s.id}">Mark paid</button>` : ''}</div>
      <div class="more"><button class="btn sm" data-e="${s.id}">Edit</button><button class="btn sm" data-t="${s.id}">${s.active ? 'Deactivate' : 'Reactivate'}</button></div></article>`).join('') || '<p>No staff yet.</p>'}</div>`;
  const send = (path, method, body) => run(api(path, { method, body }).then(() => team(month)));
  const on = (attr, fn) => document.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = () => fn(+b.dataset[attr])));
  $('#mo').onchange = (ev) => team(ev.target.value);
  $('#sf').onsubmit = (ev) => { ev.preventDefault(); send('/team' + (e.id ? '/' + e.id : ''), e.id ? 'PUT' : 'POST', { ...Object.fromEntries(new FormData(ev.target)), active: e.active }); };
  on('e', (id) => team(month, id));
  on('t', (id) => { const s = list.find((x) => x.id === id); send('/team/' + id, 'PUT', { ...s, active: !s.active }); });
  on('pay', (id) => { if (confirm('Record this salary as paid?')) send(`/team/${id}/salary`, 'POST', { month, bonus: $(`[data-b="${id}"]`).value, deduction: $(`[data-x="${id}"]`).value }); });
}
