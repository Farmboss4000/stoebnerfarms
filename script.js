const FALLBACK_PRODUCTS = [
  {
    id: "ground-beef",
    name: "Ground Beef",
    category: "beef",
    price: 6.0,
    unit: "1 lb pack",
    emoji: "🥩",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0175.jpg?v=1668986736",
    description: "All-natural ground beef from our pasture-raised cattle. Hand-packed in 1 lb portions, perfect for burgers, tacos, or chili.",
    soldOut: true,
  },
  {
    id: "ground-pork",
    name: "Ground Pork",
    category: "pork",
    price: 6.0,
    unit: "1 lb pack",
    emoji: "🥓",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0179.jpg?v=1669002123",
    description: "All-natural ground pork from our free-range hogs. Versatile and rich — works in everything from meatballs to stir-fry.",
  },
  {
    id: "ground-pork-sausage",
    name: "Ground Pork Sausage",
    category: "pork",
    price: 6.5,
    unit: "1 lb pack",
    emoji: "🥩",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0181.jpg?v=1669002179",
    description: "Lightly seasoned ground pork sausage. Brown it for breakfast scrambles, biscuits and gravy, or hearty pasta.",
  },
  {
    id: "pork-patties",
    name: "Seasoned Pork Patties",
    category: "pork",
    tag: "Crowd favorite",
    price: 10.0,
    unit: "6-pack",
    emoji: "🍔",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0180.jpg?v=1669002433",
    description: "Pre-formed pork patties, seasoned and ready for the skillet or grill. Six patties per pack.",
  },
  {
    id: "jalapeno-cheddar-brats",
    name: "Jalapeño Cheddar Brats",
    category: "pork",
    tag: "Grill-ready",
    price: 10.0,
    unit: "6-pack",
    emoji: "🌭",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0177.jpg?v=1669001957",
    description: "Pork brats with diced jalapeño and sharp cheddar. A little heat, a little smoke — made for the grill.",
  },
  {
    id: "blueberry-maple-sausages",
    name: "Blueberry Maple Breakfast Sausages",
    category: "pork",
    price: 15.0,
    unit: "12-pack",
    emoji: "🥞",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/files/Screenshot2023-12-16at10.29.34PM.png?v=1702787520",
    description: "Sweet blueberries and real maple syrup folded into our breakfast sausage. Twelve links per pack.",
    soldOut: true,
  },
  {
    id: "farm-fresh-eggs",
    name: "Farm Fresh Eggs",
    category: "eggs",
    price: 4.0,
    unit: "Dozen",
    emoji: "🥚",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0183.jpg?v=1669001506",
    description: "Free-range eggs from our hens, gathered fresh. Bright yolks and rich flavor — the way eggs should taste.",
    soldOut: true,
  },
  {
    id: "honey",
    name: "Stoebner Farms Honey",
    category: "honey",
    tag: "Made on the farm",
    price: 10.0,
    unit: "Jar",
    emoji: "🍯",
    image: "https://cdn.shopify.com/s/files/1/0686/0665/6824/products/IMG_0174.jpg?v=1669001730",
    description: "Pure honey from our farm — floral, golden, and unfiltered. A sweet finish to anything you cook.",
  },
];

const CART_KEY = "stoebner-farms-cart-v1";
const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

let PRODUCTS = FALLBACK_PRODUCTS;
let cart = loadCart();
let activeFilter = "all";

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("year").textContent = new Date().getFullYear();
  await loadProducts();
  renderProducts();
  renderCart();
  bindUI();
});

async function loadProducts() {
  try {
    const res = await fetch(`products.json?t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("not ok");
    const data = await res.json();
    if (Array.isArray(data?.products)) PRODUCTS = data.products;
  } catch (err) {
    /* fall back to FALLBACK_PRODUCTS already in PRODUCTS */
  }
}

function isSoldOut(product) {
  if (typeof product.quantity === "number") return product.quantity <= 0;
  return !!product.soldOut;
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (err) {
    /* ignore quota issues */
  }
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  const filtered = activeFilter === "all"
    ? PRODUCTS
    : PRODUCTS.filter((p) => p.category === activeFilter);

  grid.innerHTML = filtered.map((p) => {
    const out = isSoldOut(p);
    const lowStock = !out && typeof p.quantity === "number" && p.quantity > 0 && p.quantity <= 5;
    return `
    <article class="product-card">
      <div class="product-image" data-cat="${p.category}">
        ${out ? '<span class="sold-out-banner">Sold out</span>' : (lowStock ? `<span class="low-stock-banner">Only ${p.quantity} left</span>` : "")}
        ${p.image
          ? `<img src="${p.image}" alt="${p.name}" loading="lazy" />`
          : `<span aria-hidden="true">${p.emoji || ""}</span>`}
      </div>
      <div class="product-info">
        ${p.tag ? `<span class="product-tag">${p.tag}</span>` : ""}
        <h3 class="product-name">${p.name}</h3>
        <p class="product-desc">${p.description || ""}</p>
        <div class="product-bottom">
          <div class="product-price">${formatter.format(p.price)}<small>/ ${p.unit}</small></div>
          <button class="add-btn" data-id="${p.id}" ${out ? 'data-out="true" disabled' : ""}>
            ${out ? "Sold out" : "Add to cart"}
          </button>
        </div>
      </div>
    </article>
  `;
  }).join("");

  grid.querySelectorAll(".add-btn:not([data-out='true'])").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.id));
  });
}

function addToCart(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }
  saveCart();
  renderCart();
  bumpCartButton();
  showToast(`Added ${product.name} to cart`);
}

function updateQty(productId, delta) {
  const item = cart.find((i) => i.id === productId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.id !== productId);
  }
  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter((i) => i.id !== productId);
  saveCart();
  renderCart();
}

function clearCart() {
  cart = [];
  saveCart();
  renderCart();
}

function cartSubtotal() {
  return cart.reduce((sum, item) => {
    const product = PRODUCTS.find((p) => p.id === item.id);
    return product ? sum + product.price * item.qty : sum;
  }, 0);
}

function renderCart() {
  const body = document.getElementById("cartBody");
  const footer = document.getElementById("cartFooter");
  const count = cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById("cartCount").textContent = count;

  if (cart.length === 0) {
    body.innerHTML = '<p class="cart-empty">Your cart is empty. Time to fill it with good food.</p>';
    footer.hidden = true;
    return;
  }

  body.innerHTML = cart.map((item) => {
    const product = PRODUCTS.find((p) => p.id === item.id);
    if (!product) return "";
    const lineTotal = product.price * item.qty;
    const thumb = product.image
      ? `<img src="${product.image}" alt="${product.name}" loading="lazy" />`
      : product.emoji;
    return `
      <div class="cart-item">
        <div class="cart-item-image" data-cat="${product.category}" style="background: linear-gradient(135deg, ${imageBg(product.category)});">${thumb}</div>
        <div class="cart-item-info">
          <strong>${product.name}</strong>
          <small>${product.unit} · ${formatter.format(product.price)}</small>
          <div class="qty-control">
            <button data-action="dec" data-id="${product.id}" aria-label="Decrease quantity">−</button>
            <span>${item.qty}</span>
            <button data-action="inc" data-id="${product.id}" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <div class="cart-item-right">
          <strong>${formatter.format(lineTotal)}</strong>
          <button class="remove-btn" data-action="remove" data-id="${product.id}">Remove</button>
        </div>
      </div>
    `;
  }).join("");

  body.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      if (btn.dataset.action === "inc") updateQty(id, 1);
      else if (btn.dataset.action === "dec") updateQty(id, -1);
      else if (btn.dataset.action === "remove") removeFromCart(id);
    });
  });

  footer.hidden = false;
  document.getElementById("cartSubtotal").textContent = formatter.format(cartSubtotal());
}

function imageBg(category) {
  switch (category) {
    case "beef": return "#f5d6c7, #ecbfa9";
    case "pork": return "#f9e1cf, #f3c7a3";
    case "eggs": return "#fdf3cd, #f6e1a3";
    case "honey": return "#fbe2a3, #e7a93b";
    default: return "#eee, #ddd";
  }
}

function bumpCartButton() {
  const btn = document.getElementById("cartButton");
  btn.classList.remove("is-bumping");
  void btn.offsetWidth;
  btn.classList.add("is-bumping");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function openCart() {
  const drawer = document.getElementById("cartDrawer");
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  ensureBackdrop().classList.add("is-visible");
}

function closeCart() {
  const drawer = document.getElementById("cartDrawer");
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  ensureBackdrop().classList.remove("is-visible");
}

function ensureBackdrop() {
  let b = document.querySelector(".cart-backdrop");
  if (!b) {
    b = document.createElement("div");
    b.className = "cart-backdrop";
    b.addEventListener("click", closeCart);
    document.body.appendChild(b);
  }
  return b;
}

function openCheckout() {
  if (cart.length === 0) {
    showToast("Your cart is empty");
    return;
  }
  closeCart();
  const modal = document.getElementById("checkoutModal");
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  renderCheckoutSummary();
}

function closeCheckout() {
  const modal = document.getElementById("checkoutModal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function openVenmoModal(orderId, amount, note) {
  document.getElementById("venmoOrderId").textContent = orderId;
  document.getElementById("venmoAmount").textContent = formatter.format(amount);
  const venmoUrl = `https://venmo.com/stoebnerfarms?txn=pay&amount=${amount.toFixed(2)}&note=${encodeURIComponent(note)}`;
  document.getElementById("venmoPayLink").href = venmoUrl;
  const modal = document.getElementById("venmoModal");
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}

function closeVenmoModal() {
  const modal = document.getElementById("venmoModal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function renderCheckoutSummary() {
  const summary = document.getElementById("checkoutSummary");
  const subtotal = cartSubtotal();
  summary.innerHTML = `
    <div><span>Subtotal (${cart.reduce((s, i) => s + i.qty, 0)} items)</span><span>${formatter.format(subtotal)}</span></div>
    <div><span>Farm pickup</span><span>Free</span></div>
    <div class="total"><span>Total</span><span>${formatter.format(subtotal)}</span></div>
  `;
}

function bindUI() {
  document.getElementById("cartButton").addEventListener("click", openCart);
  document.getElementById("closeCart").addEventListener("click", closeCart);
  document.getElementById("clearCart").addEventListener("click", clearCart);
  document.getElementById("checkoutBtn").addEventListener("click", openCheckout);
  document.getElementById("closeCheckout").addEventListener("click", closeCheckout);
  document.getElementById("modalBackdrop").addEventListener("click", closeCheckout);

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      activeFilter = btn.dataset.filter;
      renderProducts();
    });
  });

  document.getElementById("checkoutForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const total = cartSubtotal();
    const orderId = "SF-" + Math.floor(100000 + Math.random() * 900000);
    const itemCount = cart.reduce((s, i) => s + i.qty, 0);
    const note = `Stoebner Farms order ${orderId} (${itemCount} items)`;
    openVenmoModal(orderId, total, note);
    closeCheckout();
    clearCart();
    form.reset();
  });

  document.getElementById("closeVenmo").addEventListener("click", closeVenmoModal);
  document.getElementById("venmoBackdrop").addEventListener("click", closeVenmoModal);
  document.getElementById("venmoDone").addEventListener("click", closeVenmoModal);

  document.getElementById("contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    document.getElementById("contactStatus").textContent = "Thanks! We'll get back to you within a day or two.";
    form.reset();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCart();
      closeCheckout();
      closeVenmoModal();
    }
  });
}
