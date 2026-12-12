import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const CURRENCY = "جنيه";
const fmt = (n) => Number(n).toLocaleString("en-US");

let PRODUCTS = [], SHOP = {}, cart = {}, activeCat = "الكل";
try { cart = JSON.parse(localStorage.getItem("tulip_cart")) || {}; } catch (e) { cart = {}; }
const save = () => { try { localStorage.setItem("tulip_cart", JSON.stringify(cart)); } catch (e) {} };
const find = (id) => PRODUCTS.find((p) => p.id === id);

/* ---------- تحميل البيانات من قاعدة البيانات ---------- */
async function load() {
  $("grid").innerHTML = '<p class="empty">جارٍ تحميل المنتجات…</p>';
  try {
    const db = getFirestore(initializeApp(firebaseConfig));
    const [snap, s] = await Promise.all([
      getDocs(collection(db, "products")),
      getDoc(doc(db, "settings", "shop"))
    ]);
    PRODUCTS = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.available !== false)
      .sort((a, b) => (b.created || 0) - (a.created || 0));
    SHOP = s.exists() ? s.data() : {};
  } catch (e) {
    console.error(e);
    $("grid").innerHTML = '<p class="empty">تعذّر تحميل المنتجات. تأكد من الاتصال بالإنترنت وأعد المحاولة.</p>';
    return;
  }
  setLink("lnkWa", SHOP.whatsapp ? "https://wa.me/" + SHOP.whatsapp : "");
  setLink("lnkFb", SHOP.facebook);
  setLink("lnkIg", SHOP.instagram);
  setLink("lnkTw", SHOP.twitter);
  drawChips();
  drawProducts();
  drawCart();
}

function setLink(id, href) {
  const a = $(id);
  if (href && /^https?:\/\//i.test(href)) { a.href = href; a.hidden = false; }
}

/* ---------- التصنيفات والمنتجات ---------- */
function drawChips() {
  const box = $("chips");
  box.textContent = "";
  const cats = ["الكل"].concat(PRODUCTS.map((p) => p.cat).filter((c, i, a) => c && a.indexOf(c) === i));
  if (cats.length < 3) return;
  cats.forEach((c) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = c;
    b.setAttribute("aria-pressed", c === activeCat);
    b.onclick = () => {
      activeCat = c;
      [...box.children].forEach((x) => x.setAttribute("aria-pressed", x === b));
      drawProducts();
    };
    box.appendChild(b);
  });
}

function drawProducts() {
  const grid = $("grid");
  grid.textContent = "";
  const list = PRODUCTS.filter((p) => activeCat === "الكل" || p.cat === activeCat);
  if (!list.length) {
    grid.innerHTML = '<p class="empty">لا توجد منتجات حاليًا. تابعنا قريبًا.</p>';
    return;
  }
  list.forEach((p) => {
    const card = document.createElement("article");
    card.className = "card";

    const pic = document.createElement("div");
    pic.className = "pic";
    if (p.img) {
      const img = new Image();
      img.alt = p.name;
      img.loading = "lazy";
      img.src = p.img;
      img.onerror = () => { pic.textContent = "🎁"; };
      pic.appendChild(img);
    } else pic.textContent = "🎁";

    const info = document.createElement("div");
    info.className = "info";
    const h = document.createElement("h3");
    h.textContent = p.name;
    const d = document.createElement("p");
    d.textContent = p.desc || "";
    const pr = document.createElement("div");
    pr.className = "price";
    pr.textContent = fmt(p.price) + " " + CURRENCY;
    const add = document.createElement("button");
    add.className = "add";
    add.textContent = "أضف إلى السلة";
    add.onclick = () => {
      changeQty(p.id, 1);
      add.textContent = "تمت الإضافة ✓";
      setTimeout(() => (add.textContent = "أضف إلى السلة"), 1100);
    };
    info.append(h, d, pr, add);
    card.append(pic, info);
    grid.appendChild(card);
  });
}

/* ---------- السلة ---------- */
function changeQty(id, delta) {
  const q = (cart[id] || 0) + delta;
  if (q <= 0) delete cart[id]; else cart[id] = q;
  save();
  drawCart();
}

function drawCart() {
  const box = $("items");
  box.textContent = "";
  let total = 0, count = 0;
  const ids = Object.keys(cart).filter((id) => find(id));

  ids.forEach((id) => {
    const p = find(id), q = cart[id];
    total += p.price * q; count += q;
    const row = document.createElement("div");
    row.className = "row";
    const left = document.createElement("div");
    const nm = document.createElement("b");
    nm.textContent = p.name;
    const sm = document.createElement("small");
    sm.textContent = fmt(p.price * q) + " " + CURRENCY;
    left.append(nm, sm);
    const qty = document.createElement("div");
    qty.className = "qty";
    const minus = document.createElement("button");
    minus.textContent = "−"; minus.setAttribute("aria-label", "إنقاص");
    minus.onclick = () => changeQty(id, -1);
    const n = document.createElement("span");
    n.textContent = q;
    const plus = document.createElement("button");
    plus.textContent = "+"; plus.setAttribute("aria-label", "زيادة");
    plus.onclick = () => changeQty(id, 1);
    qty.append(minus, n, plus);
    row.append(left, qty);
    box.appendChild(row);
  });

  if (!ids.length) {
    const e = document.createElement("p");
    e.className = "empty";
    e.textContent = "السلة فارغة. أضف منتجًا لتبدأ طلبك.";
    box.appendChild(e);
  }
  $("count").textContent = count;
  $("total").textContent = fmt(total) + " " + CURRENCY;
  $("checkout").style.display = ids.length ? "flex" : "none";
}

function openCart(open) {
  $("drawer").hidden = !open;
  $("overlay").hidden = !open;
  if (open) $("closeCart").focus(); else $("openCart").focus();
}
$("openCart").onclick = () => openCart(true);
$("closeCart").onclick = () => openCart(false);
$("overlay").onclick = () => openCart(false);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("drawer").hidden) openCart(false); });

/* ---------- إرسال الطلب عبر واتساب ---------- */
$("send").onclick = () => {
  const name = $("cName").value.trim();
  const city = $("cCity").value.trim();
  const note = $("cNote").value.trim();
  const msg = $("msg");
  msg.textContent = "";
  if (!SHOP.whatsapp) { msg.textContent = "رقم استقبال الطلبات لم يُضبط بعد."; return; }
  if (!name || !city) { msg.textContent = "اكتب اسمك ومدينتك قبل إرسال الطلب."; return; }

  let total = 0;
  const lines = Object.keys(cart).filter((id) => find(id)).map((id) => {
    const p = find(id), q = cart[id];
    total += p.price * q;
    return "- " + p.name + " × " + q + " = " + fmt(p.price * q);
  });
  if (!lines.length) { msg.textContent = "السلة فارغة."; return; }

  const text = [
    "طلب جديد من متجر تواليب جفت",
    "الاسم: " + name,
    "المدينة/الولاية: " + city,
    "",
    ...lines,
    "",
    "الإجمالي: " + fmt(total) + " " + CURRENCY
  ].concat(note ? ["ملاحظات: " + note] : []).join("\n");

  window.open("https://wa.me/" + SHOP.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
};

load();
