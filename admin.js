import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, getDocs, getDoc, addDoc, setDoc, updateDoc, deleteDoc, doc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);

let products = [];
let editId = null;
let newImg = null; // الصورة الجديدة بعد التصغير

function toast(text, isErr) {
  const t = $("toast");
  t.textContent = text;
  t.className = "toast" + (isErr ? " err" : "");
  t.style.display = "block";
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.style.display = "none"), 3200);
}

function fail(e) {
  console.error(e);
  toast(e && e.code === "permission-denied"
    ? "هذا الحساب غير مصرّح له بالتعديل."
    : "حدث خطأ. تأكد من الاتصال وأعد المحاولة.", true);
}

/* ---------- الدخول والخروج ---------- */
onAuthStateChanged(auth, (u) => {
  $("login").hidden = !!u;
  $("panel").hidden = !u;
  $("logout").hidden = !u;
  if (u) { loadProducts(); loadSettings(); }
});

$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  $("loginMsg").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("pass").value);
  } catch (err) {
    $("loginMsg").textContent = "البريد أو كلمة السر غير صحيحة.";
  }
};
$("logout").onclick = () => signOut(auth);

/* ---------- تصغير الصورة قبل الحفظ ---------- */
function resize(file, max = 720, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}

$("pImg").onchange = async () => {
  const f = $("pImg").files[0];
  if (!f) return;
  try {
    newImg = await resize(f);
    $("preview").src = newImg;
    $("preview").style.display = "block";
  } catch (e) { toast("تعذّر قراءة الصورة، جرّب صورة أخرى.", true); }
};

/* ---------- المنتجات ---------- */
async function loadProducts() {
  try {
    const snap = await getDocs(collection(db, "products"));
    products = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.created || 0) - (a.created || 0));
    drawList();
    const cats = [...new Set(products.map((p) => p.cat).concat(["بوكسات", "بوكيهات"]).filter(Boolean))];
    $("cats").innerHTML = "";
    cats.forEach((c) => { const o = document.createElement("option"); o.value = c; $("cats").appendChild(o); });
  } catch (e) { fail(e); }
}

function drawList() {
  const box = $("list");
  box.textContent = "";
  if (!products.length) {
    box.innerHTML = '<p class="empty">لا توجد منتجات بعد. أضف أول منتج من النموذج بالأعلى.</p>';
    return;
  }
  products.forEach((p) => {
    const row = document.createElement("div");
    row.className = "prow" + (p.available === false ? " off" : "");

    const th = document.createElement("div");
    th.className = "thumb";
    if (p.img) { const i = new Image(); i.src = p.img; i.alt = ""; i.className = "thumb"; row.appendChild(i); }
    else { th.textContent = "🎁"; row.appendChild(th); }

    const meta = document.createElement("div");
    meta.className = "meta";
    const b = document.createElement("b");
    b.textContent = p.name;
    const s = document.createElement("small");
    s.textContent = Number(p.price).toLocaleString("en-US") + " جنيه · " + (p.cat || "") + (p.available === false ? " · غير متوفر" : "");
    meta.append(b, s);

    const act = document.createElement("div");
    act.className = "actions";
    const edit = btn("تعديل", "btn small sec", () => startEdit(p));
    const tog = btn(p.available === false ? "إظهار" : "إخفاء", "btn small sec", () => toggle(p));
    const del = btn("حذف", "btn small del", () => remove(p));
    act.append(edit, tog, del);

    row.append(meta, act);
    box.appendChild(row);
  });
}

function btn(text, cls, fn) {
  const b = document.createElement("button");
  b.type = "button"; b.className = cls; b.textContent = text; b.onclick = fn;
  return b;
}

function resetForm() {
  editId = null; newImg = null;
  $("pForm").reset();
  $("pAvail").checked = true;
  $("preview").style.display = "none";
  $("formTitle").textContent = "إضافة منتج جديد";
  $("pCancel").hidden = true;
}
$("pCancel").onclick = resetForm;

function startEdit(p) {
  editId = p.id; newImg = null;
  $("pName").value = p.name || "";
  $("pCat").value = p.cat || "";
  $("pPrice").value = p.price || 0;
  $("pDesc").value = p.desc || "";
  $("pAvail").checked = p.available !== false;
  $("pImg").value = "";
  if (p.img) { $("preview").src = p.img; $("preview").style.display = "block"; } else $("preview").style.display = "none";
  $("formTitle").textContent = "تعديل: " + p.name;
  $("pCancel").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$("pForm").onsubmit = async (e) => {
  e.preventDefault();
  const data = {
    name: $("pName").value.trim(),
    cat: $("pCat").value.trim(),
    price: Number($("pPrice").value),
    desc: $("pDesc").value.trim(),
    available: $("pAvail").checked
  };
  if (newImg) {
    if (newImg.length > 900000) { toast("الصورة كبيرة جدًا، اختر صورة أصغر.", true); return; }
    data.img = newImg;
  }
  $("pSave").disabled = true;
  try {
    if (editId) await updateDoc(doc(db, "products", editId), data);
    else await addDoc(collection(db, "products"), { ...data, created: Date.now() });
    toast(editId ? "تم حفظ التعديل ✓" : "تمت إضافة المنتج ✓");
    resetForm();
    await loadProducts();
  } catch (err) { fail(err); }
  $("pSave").disabled = false;
};

async function toggle(p) {
  try {
    await updateDoc(doc(db, "products", p.id), { available: p.available === false });
    await loadProducts();
  } catch (e) { fail(e); }
}

async function remove(p) {
  if (!confirm("حذف «" + p.name + "» نهائيًا؟")) return;
  try {
    await deleteDoc(doc(db, "products", p.id));
    toast("تم الحذف");
    if (editId === p.id) resetForm();
    await loadProducts();
  } catch (e) { fail(e); }
}

/* ---------- بيانات المتجر ---------- */
async function loadSettings() {
  try {
    const s = await getDoc(doc(db, "settings", "shop"));
    const d = s.exists() ? s.data() : {};
    $("sWa").value = d.whatsapp || "";
    $("sFb").value = d.facebook || "";
    $("sIg").value = d.instagram || "";
    $("sTw").value = d.twitter || "";
  } catch (e) { fail(e); }
}

$("sForm").onsubmit = async (e) => {
  e.preventDefault();
  const wa = $("sWa").value.replace(/\D/g, "").replace(/^0+/, "");
  try {
    await setDoc(doc(db, "settings", "shop"), {
      whatsapp: wa,
      facebook: $("sFb").value.trim(),
      instagram: $("sIg").value.trim(),
      twitter: $("sTw").value.trim()
    });
    $("sWa").value = wa;
    toast("تم حفظ بيانات المتجر ✓");
  } catch (err) { fail(err); }
};
