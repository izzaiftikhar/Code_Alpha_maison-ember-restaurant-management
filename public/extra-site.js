/* Public POS screen and recipe pop-up. Shares the cart and checkout in site.js */
function drawPos() {
  const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  const dishes = [...S.menu].sort((a, b) => rank(a.category) - rank(b.category) || a.category.localeCompare(b.category));
  $('#posGrid').innerHTML = dishes.map((m) => `<button class="pos-item" data-p="${m.id}" ${m.in_stock ? '' : 'disabled'}><img src="${esc(m.image)}" alt="" loading="lazy"><b>${esc(m.name)}</b><span>${m.in_stock ? money(m.price) : 'Sold out'}</span></button>`).join('');
  const lines = S.menu.filter((m) => S.cart[m.id]);
  $('#posBill').innerHTML = '<h3>Your bill</h3>' + (lines.map((m) => `<div class="pos-line"><span>${esc(m.name)}</span><b>${money(S.cart[m.id] * m.price)}</b><div><button data-less="${m.id}" aria-label="Fewer">−</button>${S.cart[m.id]}<button data-p="${m.id}" aria-label="More">+</button></div></div>`).join('') || '<p>Tap a dish to add it.</p>') +
    `<h3 style="margin:12px 0">Total ${money(lines.reduce((s, m) => s + S.cart[m.id] * m.price, 0))}</h3><button class="btn primary" id="posGo" style="width:100%" ${lines.length ? '' : 'disabled'}>Checkout</button>`;
  document.querySelectorAll('#pos [data-p]').forEach((b) => (b.onclick = () => add(+b.dataset.p)));
  document.querySelectorAll('[data-less]').forEach((b) => (b.onclick = () => { const id = b.dataset.less; if (--S.cart[id] <= 0) delete S.cart[id]; saveCart(); }));
  $('#posGo').onclick = openCart;
}
addEventListener('cart', drawPos);
api('/menu').then((m) => { S.menu = m; drawPos(); });

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-recipe]');
  if (!b) return;
  try {
    const d = (await api('/public-recipes')).find((x) => x.id === +b.dataset.recipe);
    if (!d) return toast('No recipe for this dish yet.');
    clearInterval(S.poll);
    $('#panel').innerHTML = `<button class="close" id="x" aria-label="Close">×</button><h2>${esc(d.name)}</h2><p>${d.prep_minutes} min</p>
      <h3>Ingredients</h3>${d.ingredients.length ? `<ul>${d.ingredients.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<p>Coming soon.</p>'}
      <h3>Method</h3><p style="white-space:pre-line">${esc(d.method || 'Steps coming soon.')}</p>`;
    $('#drawer').hidden = false;
    $('#x').onclick = closeCart;
  } catch (err) { toast(err.message); }
});
