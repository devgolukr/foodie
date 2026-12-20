import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const { url, key, deliveryFee, freeDeliveryAbove } = window.CONFIG;
const supabase = createClient(url, key);

const $ = (id) => document.getElementById(id);
const el = {
  chips: $('chips'), grid: $('grid'), menuSub: $('menu-sub'), loadError: $('load-error'),
  cart: $('cart'), cartBody: $('cart-body'), cartClose: $('cart-close'),
  cartbar: $('cartbar'), cartbarCount: $('cartbar-count'), cartbarTotal: $('cartbar-total'),
  backdrop: $('backdrop'), success: $('success'), successId: $('success-id'),
  successTotal: $('success-total'), successSub: $('success-sub'), successDone: $('success-done')
};

const CATEGORY_ORDER = ['Starters', 'Main', 'Breads', 'Drinks', 'Desserts'];
const STORE_KEY = 'foodie.cart.v1';

let dishes = [];
let activeCat = 'All';
let cart = new Map();   // dishId -> qty
let placing = false;

const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- data ---------------- */

async function loadDishes() {
  if (window.__MOCK_DISHES__) {
    dishes = window.__MOCK_DISHES__;
    return;
  }
  const { data, error } = await supabase
    .from('dishes')
    .select('id, name, description, price, category, emoji')
    .eq('is_available', true);

  if (error) throw error;
  dishes = data || [];
}

function sortedDishes() {
  const rank = (c) => {
    const i = CATEGORY_ORDER.indexOf(c);
    return i === -1 ? 99 : i;
  };
  return [...dishes].sort((a, b) =>
    rank(a.category) - rank(b.category) || a.name.localeCompare(b.name));
}

/* ---------------- cart state ---------------- */

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    cart = new Map(saved);
  } catch { cart = new Map(); }
}

function saveCart() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...cart])); } catch {}
}

function dishById(id) { return dishes.find((d) => d.id === id); }

function cartLines() {
  const lines = [];
  for (const [id, qty] of cart) {
    const dish = dishById(id);
    if (dish && qty > 0) lines.push({ dish, qty, line: dish.price * qty });
  }
  return lines;
}

function totals() {
  const lines = cartLines();
  const subtotal = lines.reduce((s, l) => s + l.line, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const fee = subtotal === 0 || subtotal >= freeDeliveryAbove ? 0 : deliveryFee;
  return { lines, subtotal, count, fee, total: subtotal + fee };
}

function add(id, delta) {
  const next = (cart.get(id) || 0) + delta;
  if (next <= 0) cart.delete(id);
  else cart.set(id, next);
  saveCart();
  renderGrid();
  renderCart();
}

/* ---------------- render ---------------- */

function renderChips() {
  const cats = ['All', ...CATEGORY_ORDER.filter((c) => dishes.some((d) => d.category === c))];
  el.chips.innerHTML = cats.map((c) =>
    `<button class="chip${c === activeCat ? ' is-active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
  ).join('');
}

function renderGrid() {
  const list = sortedDishes().filter((d) => activeCat === 'All' || d.category === activeCat);

  if (!list.length) {
    el.grid.innerHTML = '<p class="cart-empty">Is category me abhi kuch nahi hai.</p>';
    return;
  }

  el.grid.innerHTML = list.map((d) => {
    const qty = cart.get(d.id) || 0;
    const control = qty > 0
      ? `<div class="stepper">
           <button data-dec="${d.id}" aria-label="${esc(d.name)} kam karo">−</button>
           <span>${qty}</span>
           <button data-inc="${d.id}" aria-label="${esc(d.name)} aur add karo">+</button>
         </div>`
      : `<button class="btn-add" data-inc="${d.id}">Add +</button>`;

    return `<article class="dish">
      <div class="tile" aria-hidden="true">${esc(d.emoji || '🍽️')}</div>
      <div class="dish-body">
        <h3>${esc(d.name)}</h3>
        <p>${esc(d.description || '')}</p>
      </div>
      <div class="dish-foot">
        <span class="price">${rupee(d.price)}</span>
        ${control}
      </div>
    </article>`;
  }).join('');
}

function renderCart() {
  const { lines, subtotal, count, fee, total } = totals();

  if (!lines.length) {
    el.cartBody.innerHTML = `<div class="cart-empty"><span>🛒</span>Cart khali hai.<br>Menu se kuch add karo.</div>`;
  } else {
    const items = lines.map(({ dish, qty, line }) => `
      <div class="cart-item">
        <span class="ci-emoji" aria-hidden="true">${esc(dish.emoji || '🍽️')}</span>
        <div class="ci-main">
          <div class="ci-name">${esc(dish.name)}</div>
          <div class="ci-price">${rupee(dish.price)} × ${qty}</div>
        </div>
        <div class="ci-right">
          <div class="stepper">
            <button data-dec="${dish.id}" aria-label="${esc(dish.name)} kam karo">−</button>
            <span>${qty}</span>
            <button data-inc="${dish.id}" aria-label="${esc(dish.name)} aur add karo">+</button>
          </div>
          <button class="ci-remove" data-remove="${dish.id}">hatao</button>
        </div>
      </div>`).join('');

    const away = freeDeliveryAbove - subtotal;
    const hint = fee > 0
      ? `<div class="free-hint">${rupee(away)} aur add karo, delivery free ho jayegi</div>`
      : `<div class="free-hint">Delivery free ✓</div>`;

    el.cartBody.innerHTML = `
      ${items}
      <div class="summary">
        <div class="sum-row"><span>Subtotal</span><span>${rupee(subtotal)}</span></div>
        <div class="sum-row"><span>Delivery</span><span>${fee === 0 ? 'Free' : rupee(fee)}</span></div>
        ${hint}
        <div class="sum-row is-total"><span>Total</span><span>${rupee(total)}</span></div>
      </div>
      <form class="checkout" id="checkout" novalidate>
        <h3>Delivery details</h3>
        <input class="field" name="name" placeholder="Aapka naam" autocomplete="name" required>
        <input class="field" name="phone" placeholder="10 digit mobile number" inputmode="numeric" maxlength="10" autocomplete="tel" required>
        <textarea class="field" name="address" placeholder="Poora address — flat, building, landmark" required></textarea>
        <p class="form-error" id="form-error" hidden></p>
        <button class="btn-primary" type="submit" id="place-btn">Order place karo · ${rupee(total)}</button>
      </form>`;
  }

  // mobile bar
  el.cartbar.hidden = count === 0;
  el.cartbarCount.textContent = `${count} item${count === 1 ? '' : 's'}`;
  el.cartbarTotal.textContent = rupee(total);
}

/* ---------------- order ---------------- */

async function placeOrder(form) {
  const errBox = $('form-error');
  const btn = $('place-btn');
  const show = (msg) => { errBox.textContent = msg; errBox.hidden = false; };

  errBox.hidden = true;

  const name = form.name.value.trim();
  const phone = form.phone.value.replace(/\D/g, '');
  const address = form.address.value.trim();

  if (name.length < 2) return show('Naam likhiye.');
  if (phone.length !== 10) return show('10 digit ka mobile number daaliye.');
  if (address.length < 10) return show('Poora address likhiye (kam se kam 10 characters).');

  const { lines, total } = totals();
  if (!lines.length) return show('Cart khali hai.');

  placing = true;
  btn.disabled = true;
  btn.textContent = 'Order ja raha hai…';

  const orderId = crypto.randomUUID();

  try {
    const { error: orderErr } = await supabase.from('orders').insert({
      id: orderId, customer_name: name, phone, address, total
    });
    if (orderErr) throw orderErr;

    const rows = lines.map(({ dish, qty }) => ({
      order_id: orderId, dish_id: dish.id, name: dish.name, price: dish.price, qty
    }));
    const { error: itemsErr } = await supabase.from('order_items').insert(rows);
    if (itemsErr) throw itemsErr;

    cart.clear();
    saveCart();
    renderGrid();
    renderCart();

    el.successId.textContent = orderId.slice(0, 8).toUpperCase();
    el.successTotal.textContent = rupee(total);
    el.successSub.textContent = `${name}, khana 30–40 min me pahunch jayega.`;
    el.success.hidden = false;
    closeSheet();
  } catch (err) {
    show('Order nahi gaya: ' + (err.message || 'network error') + '. Dobara try kariye.');
    btn.disabled = false;
    btn.textContent = `Order place karo · ${rupee(total)}`;
  } finally {
    placing = false;
  }
}

/* ---------------- sheet (mobile) ---------------- */

function openSheet() {
  el.cart.classList.add('is-open');
  el.backdrop.classList.add('is-open');
}

function closeSheet() {
  el.cart.classList.remove('is-open');
  el.backdrop.classList.remove('is-open');
}

/* ---------------- events ---------------- */

el.chips.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cat]');
  if (!btn) return;
  activeCat = btn.dataset.cat;
  renderChips();
  renderGrid();
});

el.grid.addEventListener('click', (e) => {
  const inc = e.target.closest('[data-inc]');
  const dec = e.target.closest('[data-dec]');
  if (inc) add(inc.dataset.inc, 1);
  if (dec) add(dec.dataset.dec, -1);
});

el.cartBody.addEventListener('click', (e) => {
  const inc = e.target.closest('[data-inc]');
  const dec = e.target.closest('[data-dec]');
  const rem = e.target.closest('[data-remove]');
  if (inc) add(inc.dataset.inc, 1);
  if (dec) add(dec.dataset.dec, -1);
  if (rem) { cart.delete(rem.dataset.remove); saveCart(); renderGrid(); renderCart(); }
});

el.cartBody.addEventListener('submit', (e) => {
  if (e.target.id !== 'checkout') return;
  e.preventDefault();
  if (!placing) placeOrder(e.target);
});

el.cartbar.addEventListener('click', openSheet);
el.cartClose.addEventListener('click', closeSheet);
el.backdrop.addEventListener('click', closeSheet);

el.successDone.addEventListener('click', () => {
  el.success.hidden = true;
  activeCat = 'All';
  renderChips();
  renderGrid();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
});

/* ---------------- boot ---------------- */

(async function boot() {
  loadCart();
  try {
    await loadDishes();
    el.menuSub.textContent = `${dishes.length} dishes · fresh bana ke bhejte hain`;
    renderChips();
    renderGrid();
  } catch (err) {
    el.grid.innerHTML = '';
    el.menuSub.textContent = '';
    el.loadError.hidden = false;
    el.loadError.textContent = 'Menu load nahi hua: ' + (err.message || 'connection error') + '. Page refresh kariye.';
  }
  renderCart();
})();
