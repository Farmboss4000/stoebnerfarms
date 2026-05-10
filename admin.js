const REPO_OWNER = "Farmboss4000";
const REPO_NAME = "stoebnerfarms";
const PRODUCTS_PATH = "products.json";
const TOKEN_KEY = "stoebner-farms-admin-token-v1";
const DRAFT_KEY = "stoebner-farms-admin-draft-v1";

const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

let products = [];
let currentSha = null;
let publishedHash = "";
let isDirty = false;

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  const token = getToken();
  if (token) {
    showProducts();
    loadFromGitHub();
  } else {
    showSetup();
  }
});

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function setToken(token) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
}

function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

function showSetup() {
  document.getElementById("setupCard").hidden = false;
  document.getElementById("productsCard").hidden = true;
  setStatus("not-connected", "Not connected");
}

function showProducts() {
  document.getElementById("setupCard").hidden = true;
  document.getElementById("productsCard").hidden = false;
}

function setStatus(state, text) {
  document.getElementById("statusDot").dataset.state = state;
  document.getElementById("statusText").textContent = text;
}

function bindEvents() {
  document.getElementById("tokenForm").addEventListener("submit", handleTokenSubmit);
  document.getElementById("addProductBtn").addEventListener("click", () => openEditModal(null));
  document.getElementById("publishBtn").addEventListener("click", publishProducts);
  document.getElementById("reloadBtn").addEventListener("click", () => {
    if (isDirty && !confirm("You have unpublished changes. Discard and reload from live site?")) return;
    loadFromGitHub();
  });
  document.getElementById("signOutBtn").addEventListener("click", () => {
    if (!confirm("Sign out and clear the saved token from this browser?")) return;
    clearToken();
    showSetup();
    showToast("Signed out");
  });
  document.getElementById("editForm").addEventListener("submit", handleEditSubmit);
  document.getElementById("cancelEdit").addEventListener("click", closeEditModal);
  document.getElementById("closeEdit").addEventListener("click", closeEditModal);
  document.getElementById("editBackdrop").addEventListener("click", closeEditModal);
  document.getElementById("deleteBtn").addEventListener("click", handleDelete);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeEditModal(); });
}

async function handleTokenSubmit(e) {
  e.preventDefault();
  const token = document.getElementById("tokenInput").value.trim();
  if (!token) return;
  const hint = document.getElementById("tokenHint");
  hint.textContent = "Verifying token…";
  hint.className = "form-hint";
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    setToken(token);
    hint.textContent = "Token saved.";
    hint.className = "form-hint success";
    showProducts();
    await loadFromGitHub();
  } catch (err) {
    hint.textContent = `Couldn't verify token: ${err.message}. Make sure it has 'repo' scope and you can access this repo.`;
    hint.className = "form-hint error";
  }
}

async function loadFromGitHub() {
  setStatus("loading", "Loading…");
  const token = getToken();
  if (!token) { showSetup(); return; }
  try {
    const res = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${PRODUCTS_PATH}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }
    );
    if (res.status === 404) {
      products = [];
      currentSha = null;
      publishedHash = hashProducts(products);
      isDirty = false;
      renderProducts();
      setStatus("connected", "Connected · no products.json yet");
      return;
    }
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    const data = await res.json();
    const decoded = b64decode(data.content);
    const parsed = JSON.parse(decoded);
    products = Array.isArray(parsed?.products) ? parsed.products : [];
    currentSha = data.sha;
    publishedHash = hashProducts(products);
    isDirty = false;
    renderProducts();
    setStatus("connected", `Connected · ${products.length} products`);
  } catch (err) {
    setStatus("error", "Connection error");
    showToast(`Couldn't load: ${err.message}`);
  }
}

function renderProducts() {
  const list = document.getElementById("productList");
  const meta = document.getElementById("productsMeta");
  meta.textContent = isDirty
    ? `${products.length} products · unpublished changes`
    : `${products.length} products · in sync with live site`;
  document.getElementById("publishBtn").disabled = !isDirty;

  if (products.length === 0) {
    list.innerHTML = `<p class="muted center">No products yet. Click "Add product" to create one.</p>`;
    return;
  }

  list.innerHTML = products.map((p, i) => {
    const out = (typeof p.quantity === "number" ? p.quantity <= 0 : !!p.soldOut);
    return `
      <div class="product-row ${out ? "is-out" : ""}" data-idx="${i}">
        <div class="product-row-thumb">
          ${p.image ? `<img src="${escapeAttr(p.image)}" alt="" />` : '<span class="thumb-placeholder">📦</span>'}
        </div>
        <div class="product-row-main">
          <strong>${escapeHtml(p.name || "Untitled")}</strong>
          <span class="product-row-meta">
            <span class="cat-pill">${escapeHtml(p.category || "—")}</span>
            <span>${formatter.format(p.price || 0)} / ${escapeHtml(p.unit || "")}</span>
            <span class="qty ${out ? "qty-out" : ""}">${out ? "Sold out" : `${p.quantity ?? "—"} in stock`}</span>
          </span>
        </div>
        <div class="product-row-actions">
          <button class="btn-icon" data-action="quick-out" title="${out ? "Mark in stock" : "Mark sold out"}">${out ? "🔄" : "✕"}</button>
          <button class="btn btn-ghost btn-sm" data-action="edit">Edit</button>
        </div>
      </div>
    `;
  }).join("");

  list.querySelectorAll("[data-action]").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = parseInt(el.closest(".product-row").dataset.idx, 10);
      const action = el.dataset.action;
      if (action === "edit") openEditModal(idx);
      else if (action === "quick-out") toggleSoldOut(idx);
    });
  });
}

function toggleSoldOut(idx) {
  const p = products[idx];
  if (!p) return;
  if (typeof p.quantity === "number" && p.quantity > 0) {
    p._lastQuantity = p.quantity;
    p.quantity = 0;
  } else {
    p.quantity = p._lastQuantity || 1;
    delete p._lastQuantity;
  }
  delete p.soldOut;
  markDirty();
  renderProducts();
}

function openEditModal(idx) {
  const modal = document.getElementById("editModal");
  const form = document.getElementById("editForm");
  const title = document.getElementById("editTitle");
  const deleteBtn = document.getElementById("deleteBtn");
  form.reset();

  if (idx === null || idx === undefined) {
    title.textContent = "Add product";
    form.elements["id"].value = "";
    form.elements["category"].value = "beef";
    form.elements["quantity"].value = "0";
    deleteBtn.hidden = true;
    deleteBtn.dataset.idx = "";
  } else {
    const p = products[idx];
    title.textContent = "Edit product";
    form.elements["id"].value = p.id || "";
    form.elements["name"].value = p.name || "";
    form.elements["category"].value = p.category || "beef";
    form.elements["price"].value = p.price ?? "";
    form.elements["quantity"].value = (typeof p.quantity === "number") ? p.quantity : (p.soldOut ? 0 : 0);
    form.elements["unit"].value = p.unit || "";
    form.elements["description"].value = p.description || "";
    form.elements["image"].value = p.image || "";
    form.elements["tag"].value = p.tag || "";
    deleteBtn.hidden = false;
    deleteBtn.dataset.idx = String(idx);
  }
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  setTimeout(() => form.elements["name"].focus(), 50);
}

function closeEditModal() {
  const modal = document.getElementById("editModal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function handleEditSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const data = Object.fromEntries(new FormData(form));
  const existingId = data.id;
  const updated = {
    id: existingId || slugify(data.name),
    name: data.name.trim(),
    category: data.category,
    price: parseFloat(data.price) || 0,
    quantity: parseInt(data.quantity, 10) || 0,
    unit: data.unit.trim(),
  };
  if (data.description?.trim()) updated.description = data.description.trim();
  if (data.image?.trim()) updated.image = data.image.trim();
  if (data.tag?.trim()) updated.tag = data.tag.trim();

  const idx = products.findIndex((p) => p.id === updated.id);
  if (idx >= 0) {
    const existing = products[idx];
    products[idx] = { ...existing, ...updated };
    delete products[idx].soldOut;
    delete products[idx]._lastQuantity;
  } else {
    while (products.find((p) => p.id === updated.id)) {
      updated.id = updated.id + "-" + Math.floor(Math.random() * 1000);
    }
    products.push(updated);
  }
  markDirty();
  renderProducts();
  closeEditModal();
  showToast(idx >= 0 ? "Product updated" : "Product added");
}

function handleDelete(e) {
  const idxStr = e.currentTarget.dataset.idx;
  if (idxStr === "") return;
  const idx = parseInt(idxStr, 10);
  const p = products[idx];
  if (!p) return;
  if (!confirm(`Delete "${p.name}"? This can't be undone after publishing.`)) return;
  products.splice(idx, 1);
  markDirty();
  renderProducts();
  closeEditModal();
  showToast("Product deleted");
}

function markDirty() {
  isDirty = hashProducts(products) !== publishedHash;
}

async function publishProducts() {
  const token = getToken();
  if (!token) { showSetup(); return; }
  const btn = document.getElementById("publishBtn");
  btn.disabled = true;
  btn.textContent = "Publishing…";
  setStatus("loading", "Publishing…");

  const cleaned = products.map(stripInternal);
  const payload = JSON.stringify({ products: cleaned }, null, 2) + "\n";
  const contentB64 = b64encode(payload);

  try {
    const body = {
      message: `Update products via admin (${cleaned.length} items)`,
      content: contentB64,
      branch: "main",
    };
    if (currentSha) body.sha = currentSha;

    const res = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${PRODUCTS_PATH}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    currentSha = data.content?.sha || currentSha;
    publishedHash = hashProducts(products);
    isDirty = false;
    setStatus("connected", `Published · ${cleaned.length} products`);
    renderProducts();
    showToast("Published! Live site rebuilds in ~1 min.");
  } catch (err) {
    setStatus("error", "Publish failed");
    showToast(`Publish failed: ${err.message}`);
  } finally {
    btn.textContent = "Publish to live site";
    btn.disabled = !isDirty;
  }
}

function stripInternal(p) {
  const clean = { ...p };
  delete clean._lastQuantity;
  return clean;
}

function hashProducts(arr) {
  return JSON.stringify(arr.map(stripInternal));
}

function slugify(str) {
  return (str || "")
    .toString()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "product";
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function escapeAttr(str) { return escapeHtml(str); }

function b64encode(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function b64decode(str) {
  return decodeURIComponent(escape(atob(str.replace(/\s/g, ""))));
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("is-visible"), 3000);
}

window.addEventListener("beforeunload", (e) => {
  if (isDirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
