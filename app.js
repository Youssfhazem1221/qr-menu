(() => {
  const params = new URLSearchParams(location.search);
  const slug = (params.get("r") || "demo").toLowerCase().replace(/[^a-z0-9-]/g, "") || "demo";
  const tableParam = (params.get("table") || "").replace(/[^0-9]/g, "");
  const CART_KEY = `qrmenu-cart-${slug}`;

  const $ = (s) => document.querySelector(s);
  const state = { menu: null, items: new Map(), cart: {}, query: "" };

  const money = (n) => `${Number(n).toLocaleString("en-US")} ${state.menu?.currency || "ج.م"}`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  init();

  async function init() {
    try {
      const res = await fetch(`menus/${slug}.json`, { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      state.menu = await res.json();
    } catch {
      document.body.innerHTML = `<div class="error-page"><h1>المنيو ده مش موجود</h1><p>اتأكد من اللينك.</p></div>`;
      return;
    }
    state.menu.categories.forEach((c) => c.items.forEach((i) => state.items.set(i.id, i)));
    loadCart();
    renderHeader();
    renderTabs();
    renderMenu();
    renderCart();
    bind();
    if (tableParam) setType("dinein");
  }

  /* ---------- storage ---------- */
  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      for (const [id, q] of Object.entries(saved)) if (state.items.has(id) && q > 0) state.cart[id] = q;
    } catch { /* storage unavailable */ }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch { /* ignore */ }
  }

  /* ---------- render ---------- */
  function renderHeader() {
    const m = state.menu;
    document.title = `${m.name} | المنيو`;
    document.documentElement.style.setProperty("--accent", m.accent || "#C2410C");
    $("#logo").textContent = m.logo || "🍽️";
    $("#name").textContent = m.name;
    $("#tagline").textContent = m.tagline || "";
    const chips = [m.hours && `🕒 ${m.hours}`, m.area && `📍 ${m.area}`, tableParam && `🪑 ترابيزة ${tableParam}`].filter(Boolean);
    $("#chips").innerHTML = chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("");
    $("#demoBanner").hidden = !m.demo;
    const pb = m.poweredBy || {};
    $("#foot").innerHTML = pb.url
      ? `منيو رقمي — <a href="${esc(pb.url)}" target="_blank" rel="noopener">${esc(pb.label || "اعمل منيو زي ده لمطعمك")}</a>`
      : `منيو رقمي — اطلب في ثواني على واتساب`;
  }

  function renderTabs() {
    $("#tabs").innerHTML = state.menu.categories
      .map((c, i) => `<button class="tab${i === 0 ? " active" : ""}" data-cat="${esc(c.id)}">${esc(c.name)}</button>`)
      .join("");
  }

  function itemControl(id) {
    const q = state.cart[id] || 0;
    if (!q) return `<button class="add" data-add="${esc(id)}">+ أضف</button>`;
    return `<span class="stepper"><button data-inc="${esc(id)}" aria-label="زوّد">+</button><span>${q}</span><button data-dec="${esc(id)}" aria-label="قلّل">−</button></span>`;
  }

  function renderMenu() {
    const q = state.query.trim();
    let shown = 0;
    $("#menu").innerHTML = state.menu.categories.map((c) => {
      const items = c.items.filter((i) => !q || `${i.name} ${i.en || ""} ${i.desc || ""}`.toLowerCase().includes(q.toLowerCase()));
      shown += items.length;
      if (!items.length) return "";
      return `<section class="section" id="cat-${esc(c.id)}" data-cat="${esc(c.id)}">
        <h2>${esc(c.name)}</h2>
        ${items.map((i) => `
          <article class="item">
            <div class="thumb" aria-hidden="true">${esc(i.emoji || "🍽️")}</div>
            <div class="item-body">
              <div class="item-top"><h3>${esc(i.name)}</h3>${i.tag ? `<span class="tag">${esc(i.tag)}</span>` : ""}</div>
              ${i.en ? `<div class="en">${esc(i.en)}</div>` : ""}
              ${i.desc ? `<p class="desc">${esc(i.desc)}</p>` : ""}
              <div class="item-foot"><span class="price">${money(i.price)}</span><span data-ctl="${esc(i.id)}">${itemControl(i.id)}</span></div>
            </div>
          </article>`).join("")}
      </section>`;
    }).join("");
    $("#empty").hidden = shown > 0;
    observeSections();
  }

  function refreshControl(id) {
    const el = document.querySelector(`[data-ctl="${CSS.escape(id)}"]`);
    if (el) el.innerHTML = itemControl(id);
  }

  function totals() {
    const sub = Object.entries(state.cart).reduce((s, [id, q]) => s + state.items.get(id).price * q, 0);
    const type = currentType();
    const fee = type === "delivery" && sub > 0 ? Number(state.menu.deliveryFee || 0) : 0;
    return { sub, fee, grand: sub + fee, count: Object.values(state.cart).reduce((a, b) => a + b, 0) };
  }

  function renderCart() {
    const t = totals();
    $("#cartBar").hidden = t.count === 0;
    $("#cartCount").textContent = t.count;
    $("#cartTotal").textContent = money(t.sub);
    $("#lines").innerHTML = Object.entries(state.cart).map(([id, q]) => {
      const i = state.items.get(id);
      return `<li class="line"><span class="ln-name">${esc(i.name)}</span>
        <span class="stepper"><button type="button" data-inc="${esc(id)}" aria-label="زوّد">+</button><span>${q}</span><button type="button" data-dec="${esc(id)}" aria-label="قلّل">−</button></span>
        <span class="ln-price">${money(i.price * q)}</span></li>`;
    }).join("");
    $("#subTotal").textContent = money(t.sub);
    $("#feeRow").hidden = t.fee === 0;
    $("#fee").textContent = money(t.fee);
    $("#grand").textContent = money(t.grand);
  }

  /* ---------- cart ops ---------- */
  function change(id, delta) {
    const q = Math.max(0, (state.cart[id] || 0) + delta);
    if (q) state.cart[id] = q; else delete state.cart[id];
    saveCart();
    refreshControl(id);
    renderCart();
    if (!Object.keys(state.cart).length && $("#sheet").open) $("#sheet").close();
  }

  /* ---------- order type ---------- */
  function currentType() {
    return document.querySelector('input[name="type"]:checked')?.value || "delivery";
  }
  function setType(type) {
    const r = document.querySelector(`input[name="type"][value="${type}"]`);
    if (r) r.checked = true;
    syncFields();
  }
  function syncFields() {
    const type = currentType();
    document.querySelector('[data-for="address"]').hidden = type !== "delivery";
    document.querySelector('[data-for="table"]').hidden = type !== "dinein";
    document.querySelector('[data-for="phone"]').hidden = type === "dinein";
    const tableInput = $("#orderForm").elements.namedItem("table");
    if (tableParam && !tableInput.value) tableInput.value = tableParam;
    renderCart();
  }

  /* ---------- send ---------- */
  function send() {
    const fe = $("#orderForm").elements;
    const val = (n) => fe.namedItem(n).value.trim();
    const type = currentType();
    const need = { delivery: ["name", "phone", "address"], pickup: ["name", "phone"], dinein: ["table"] }[type];
    document.querySelectorAll(".f").forEach((el) => el.classList.remove("invalid"));
    const missing = need.filter((n) => !val(n));
    if (missing.length) {
      missing.forEach((n) => fe.namedItem(n).closest(".f").classList.add("invalid"));
      $("#formError").textContent = "كمّل البيانات المطلوبة الأول";
      $("#formError").hidden = false;
      fe.namedItem(missing[0]).focus();
      return;
    }
    $("#formError").hidden = true;

    const t = totals();
    const typeLabel = { delivery: "دليفري 🛵", pickup: "تيك أواي 🛍️", dinein: "في المطعم 🍽️" }[type];
    const lines = Object.entries(state.cart).map(([id, q]) => {
      const i = state.items.get(id);
      return `• ${q}× ${i.name} — ${money(i.price * q)}`;
    });
    const msg = [
      `طلب جديد من المنيو 🧾`,
      `*${state.menu.name}*`,
      ``,
      ...lines,
      ``,
      `الحساب: ${money(t.sub)}`,
      t.fee ? `التوصيل: ${money(t.fee)}` : null,
      `*الإجمالي: ${money(t.grand)}*`,
      ``,
      `النوع: ${typeLabel}`,
      type === "dinein" ? `الترابيزة: ${val("table")}` : null,
      val("name") ? `الاسم: ${val("name")}` : null,
      type !== "dinein" ? `الموبايل: ${val("phone")}` : null,
      type === "delivery" ? `العنوان: ${val("address")}` : null,
      val("notes") ? `ملاحظات: ${val("notes")}` : null,
    ].filter((l) => l !== null).join("\n");

    const number = String(state.menu.whatsapp || "").replace(/[^0-9]/g, "");
    const url = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener");
  }

  /* ---------- events ---------- */
  function bind() {
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-add],[data-inc],[data-dec],[data-cat].tab");
      if (!b) return;
      if (b.dataset.add) change(b.dataset.add, 1);
      else if (b.dataset.inc) change(b.dataset.inc, 1);
      else if (b.dataset.dec) change(b.dataset.dec, -1);
      else if (b.dataset.cat) document.getElementById(`cat-${b.dataset.cat}`)?.scrollIntoView({ behavior: "smooth" });
    });
    $("#search").addEventListener("input", (e) => { state.query = e.target.value; renderMenu(); });
    $("#cartBar").addEventListener("click", () => { syncFields(); $("#sheet").showModal(); });
    $("#closeSheet").addEventListener("click", () => $("#sheet").close());
    $("#sheet").addEventListener("click", (e) => { if (e.target === $("#sheet")) $("#sheet").close(); });
    $("#types").addEventListener("change", syncFields);
    $("#send").addEventListener("click", send);
  }

  let observer;
  function observeSections() {
    observer?.disconnect();
    observer = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!top) return;
      const id = top.target.dataset.cat;
      document.querySelectorAll(".tab").forEach((t) => {
        const on = t.dataset.cat === id;
        t.classList.toggle("active", on);
        if (on) t.scrollIntoView({ inline: "center", block: "nearest" });
      });
    }, { rootMargin: "-130px 0px -60% 0px" });
    document.querySelectorAll(".section").forEach((s) => observer.observe(s));
  }
})();
