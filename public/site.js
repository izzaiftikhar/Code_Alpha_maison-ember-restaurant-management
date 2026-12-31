const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => 'Rs ' + Number(n).toLocaleString();
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'Request failed');
  return d;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }
addEventListener('scroll', () => $('#nav').classList.toggle('solid', scrollY > 60));

// ---------- Menu ----------
const S = { menu: [], cat: null, cart: JSON.parse(localStorage.getItem('cart') || '{}'), type: 'dine-in', tables: [] };
const ORDER = ['Starters', 'Mains', 'Desserts', 'Drinks'];
async function loadMenu() {
  S.menu = await api('/menu');
  const cats = ORDER.filter((c) => S.menu.some((m) => m.category === c)).concat([...new Set(S.menu.map((m) => m.category))].filter((c) => !ORDER.includes(c)));
  S.cat = S.cat || cats[0];
  $('#tabs').innerHTML = cats.map((c) => `<button class="tab ${c === S.cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => { S.cat = b.dataset.c; loadMenu(); }));
  $('#menuGrid').innerHTML = S.menu.filter((m) => m.category === S.cat).map((m) => `
    <article class="dish ${m.in_stock ? '' : 'out'}"><div class="pic" style="background-image:url('${esc(m.image)}')">${m.in_stock ? (m.servings_left <= 5 ? `<span class="badge">Only ${m.servings_left} left</span>` : '') : '<span class="badge">Sold out</span>'}</div>
    <div class="row"><h3>${esc(m.name)}</h3><span class="price">${money(m.price)}</span></div><p>${esc(m.description)}</p>
    <div class="foot"><span>${m.prep_minutes} min</span><span class="acts2"><button class="btn sm" data-recipe="${m.id}">Recipe</button><button class="btn sm primary" data-add="${m.id}" ${m.in_stock ? '' : 'disabled'}>Add to order</button></span></div></article>`).join('');
  document.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => add(+b.dataset.add)));
  count();
}
const saveCart = () => { localStorage.setItem('cart', JSON.stringify(S.cart)); count(); dispatchEvent(new Event('cart')); };
const count = () => ($('#cartCount').textContent = Object.values(S.cart).reduce((a, b) => a + b, 0));
function add(id) {
  const m = S.menu.find((x) => x.id === id); const next = (S.cart[id] || 0) + 1;
  if (m && next > m.servings_left) return toast('That is all we have of ' + m.name + ' right now.');
  S.cart[id] = next; saveCart(); toast(m.name + ' added');
}

// ---------- Cart / order ----------
async function openCart() {
  S.tables = await api('/tables').catch(() => []);
  S.menu = await api('/menu').catch(() => S.menu);
  $('#drawer').hidden = false; renderCart();
}
function closeCart() { $('#drawer').hidden = true; clearInterval(S.poll); }
$('#cartBtn').onclick = openCart;
$('#drawer').addEventListener('mousedown', (e) => { if (e.target.id === 'drawer') closeCart(); });
addEventListener('keydown', (e) => e.key === 'Escape' && closeCart());

function renderCart() {
  const lines = Object.entries(S.cart).map(([id, q]) => ({ m: S.menu.find((x) => x.id == id), q })).filter((l) => l.m);
  const total = lines.reduce((s, l) => s + l.q * l.m.price, 0);
  $('#panel').innerHTML = `<button class="close" id="x" aria-label="Close">×</button><h2>Your order</h2>
  ${lines.length ? lines.map((l) => `<div class="line"><div class="n"><b>${esc(l.m.name)}</b><div class="small" style="color:var(--muted)">${money(l.m.price)}</div></div>
    <div class="qty"><button data-d="-1" data-id="${l.m.id}" aria-label="Fewer">−</button><span>${l.q}</span><button data-d="1" data-id="${l.m.id}" aria-label="More">+</button></div></div>`).join('') + `
    <div class="seg"><button data-t="dine-in" class="${S.type === 'dine-in' ? 'on' : ''}">Dine in</button><button data-t="takeaway" class="${S.type === 'takeaway' ? 'on' : ''}">Takeaway</button></div>
    <form id="oForm">${S.type === 'dine-in' ? `<label>Your table</label><select name="table_id" required><option value="">Choose a table</option>${S.tables.map((t) => `<option value="${t.id}">Table ${t.number} (${t.capacity} seats)</option>`).join('')}</select>` : ''}
    <label>Name for the order</label><input name="customer_name" required>
    <label>Notes for the kitchen</label><textarea name="notes" placeholder="Allergies, no onions…"></textarea>
    <label>Payment</label><select name="pay_choice" id="payChoice"><option value="cash">Cash</option><option value="card">Card</option><option value="scan">Scan (QR)</option></select>
    <p id="payHelp" class="small">Pay cash at the table or counter.</p>
    <div id="scanBox" hidden><img src="/images/pay-qr.png" alt="Ask our staff for the payment QR" style="max-width:200px;display:block"><label>Transaction ID (if already paid)</label><input name="pay_ref"></div>
    <div class="total"><span>Total</span><span>${money(total)}</span></div><div class="err" id="oErr"></div>
    <button class="btn primary" style="width:100%">Checkout</button></form>` : '<p style="color:var(--muted)">Your order is empty. Add dishes from the menu.</p>'}`;
  $('#x').onclick = closeCart;
  document.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.id, d = +b.dataset.d, m = S.menu.find((x) => x.id == id), n = (S.cart[id] || 0) + d;
    if (n > m.servings_left) return toast('That is all we have right now.');
    n <= 0 ? delete S.cart[id] : (S.cart[id] = n); saveCart(); renderCart();
  }));
  document.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { S.type = b.dataset.t; renderCart(); }));
  const f = $('#oForm');
  if (f) $('#payChoice').onchange = (e) => {
    $('#scanBox').hidden = e.target.value !== 'scan';
    $('#payHelp').textContent = { cash: 'Pay cash at the table or counter.', card: 'Our staff will bring the card machine.', scan: 'Scan the code, then enter your transaction ID.' }[e.target.value];
  };
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(f));
    try {
      const o = await api('/orders', { method: 'POST', body: { type: S.type, table_id: fd.table_id ? +fd.table_id : undefined, customer_name: fd.customer_name, notes: fd.notes, pay_choice: fd.pay_choice, pay_ref: fd.pay_choice === 'scan' ? fd.pay_ref : '',
        items: Object.entries(S.cart).map(([id, qty]) => ({ menu_item_id: +id, qty })) } });
      S.cart = {}; saveCart(); track(o.id); loadMenu();
    } catch (err) { $('#oErr').textContent = err.message; }
  };
}
const STAGES = ['pending', 'preparing', 'ready', 'served', 'paid'];
const LABEL = { pending: 'Order received', preparing: 'Being prepared', ready: 'Ready', served: 'Served', paid: 'Paid, thank you', cancelled: 'Cancelled' };
async function track(id) {
  const draw = async () => {
    const o = await api('/orders/' + id); const at = STAGES.indexOf(o.status);
    $('#panel').innerHTML = `<button class="close" id="x" aria-label="Close">×</button><h2>Order #${o.id}</h2>
      <p><b>${LABEL[o.status]}</b>${o.type === 'dine-in' ? ` · Table ${o.table_number}` : ' · Takeaway'}</p>
      <div class="steps">${STAGES.map((_, i) => `<i class="${o.status !== 'cancelled' && i <= at ? 'on' : ''}"></i>`).join('')}</div>
      ${o.items.map((i) => `<div class="line"><div class="n">${i.qty} × ${esc(i.name)}</div><div>${money(i.qty * i.unit_price)}</div></div>`).join('')}
      <div class="total"><span>Total</span><span>${money(o.total)}</span></div>
      <p class="small" style="color:var(--muted)">This page updates automatically. ${o.status === 'cancelled' ? 'This order was cancelled.' : o.pay_method || o.status === 'paid' ? `<b>Your payment is received. ${o.type === 'dine-in' ? 'Thank you for dining with us.' : 'Thank you for choosing us.'}</b>` : 'Thank you! Our staff will confirm your payment (' + esc(o.pay_choice || 'at the counter') + ').'}</p>`;
    $('#x').onclick = closeCart; if (['paid', 'cancelled'].includes(o.status)) clearInterval(S.poll);
  };
  await draw(); clearInterval(S.poll); S.poll = setInterval(draw, 8000);
}

// ---------- Reservations ----------
const sel = $('#resForm [name=time]');
for (let h = 12; h <= 22; h++) ['00', '30'].forEach((m) => { if (h === 22 && m === '30') return; const t = `${String(h).padStart(2, '0')}:${m}`; sel.insertAdjacentHTML('beforeend', `<option value="${t}" ${t === '20:00' ? 'selected' : ''}>${t}</option>`); });
const dateEl = $('#resForm [name=date]'); const d0 = new Date(); dateEl.min = dateEl.value = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
// ---------- Table hold while the form is being filled ----------
let hold = '', holdTimer = null, holding = Promise.resolve(), started = false;
function holdTable() {
  holding = holding.then(async () => {
    const f = Object.fromEntries(new FormData($('#resForm'))); const a = $('#avail');
    clearInterval(holdTimer);
    try {
      const r = await api('/reservations/hold', { method: 'POST', body: { date: f.date, time: f.time, party_size: f.party_size, previous: hold } });
      hold = r.token;
      const end = Date.now() + r.seconds * 1000;
      const tick = () => {
        const s = Math.max(0, Math.round((end - Date.now()) / 1000));
        a.className = 'avail ' + (s ? 'good' : 'bad');
        a.textContent = s ? `We're holding a table for you: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Your hold has expired. Tap your name or phone to hold again.';
        if (!s) { clearInterval(holdTimer); started = false; }
      };
      tick(); holdTimer = setInterval(tick, 1000);
    } catch (e) { hold = ''; started = false; a.className = 'avail bad'; a.textContent = e.message; }
  });
}
['customer_name', 'phone'].forEach((n) => $(`#resForm [name=${n}]`).addEventListener('focus', () => { if (!started) { started = true; holdTable(); } }));

async function checkAvail() {
  if (started) return holdTable();
  const f = Object.fromEntries(new FormData($('#resForm'))); const a = $('#avail');
  if (!f.date || !f.time || !(+f.party_size > 0)) return;
  try { const r = await api(`/tables/availability?date=${f.date}&time=${f.time}&party=${f.party_size}&hold=${hold}`);
    a.className = 'avail ' + (r.available ? 'good' : 'bad'); a.textContent = r.available ? `${r.tables.length} table(s) available at ${f.time}` : 'No table free at this time. Try another slot.'; } catch (e) { a.textContent = ''; }
}
['date', 'time', 'party_size'].forEach((n) => $(`#resForm [name=${n}]`).addEventListener('change', checkAvail)); checkAvail();
$('#resForm').onsubmit = async (e) => {
  e.preventDefault(); $('#resErr').textContent = '';
  const form = e.target; await holding;
  try {
    const r = await api('/reservations', { method: 'POST', body: { ...Object.fromEntries(new FormData(form)), hold } });
    clearInterval(holdTimer); hold = ''; started = false;
    $('#resDone').innerHTML = `<div class="confirm"><b>You're booked, ${esc(r.customer_name)}.</b><br>Table ${r.table_number} for ${r.party_size} on ${esc(r.date)} at ${esc(r.time)}.<br>Confirmation code: <b class="code">${esc(r.code)}</b><br><span class="small">Keep this code to cancel your booking.</span></div>`;
    checkAvail();
  } catch (err) { $('#resErr').textContent = err.message; }
};
$('#cancelRes').onclick = async () => {
  try { await api('/reservations/cancel', { method: 'POST', body: { code: $('#cancelCode').value } }); toast('Reservation cancelled'); $('#resDone').innerHTML = ''; checkAvail(); }
  catch (e) { toast(e.message); }
};

loadMenu();
