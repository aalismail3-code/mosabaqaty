import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getDatabase, ref, get, set, update, onValue } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { firebaseConfig, API_BASE_URL, BUY_ALL_PRICE, FREE_CATEGORY_IDS } from "./firebase-config.js";
import { CATEGORIES } from "./categories.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let currentUser = null;
let entitlements = { allAccess: false, categories: {} };
let cart = loadCart();
let activeAuthMode = "login";
let selectedCategory = null;

const $ = (id) => document.getElementById(id);
const els = {
  grid: $("categoriesGrid"), cartCount: $("cartCount"), totalCategories: $("totalCategories"), totalQuestions: $("totalQuestions"), userPurchases: $("userPurchases"), userName: $("userNameDisplay"), loginBtn: $("loginBtn"), logoutBtn: $("logoutBtn"), cartBtn: $("cartBtn"), buyAllBtn: $("buyAllBtn"), searchInput: $("searchInput"), filterFree: $("filterFree"), filterPaid: $("filterPaid"), filterPurchased: $("filterPurchased"), authModal: $("authModal"), cartModal: $("cartModal"), paywallModal: $("paywallModal"), authForm: $("authForm"), authTitle: $("authTitle"), authNameGroup: $("nameGroup"), authSubmit: $("authSubmit"), authMessage: $("authMessage"), cartItems: $("cartItems"), cartTotal: $("cartTotal"), checkoutBtn: $("checkoutBtn"), paywallBody: $("paywallBody")
};

function toast(message){ const d=document.createElement('div'); d.className='toast'; d.textContent=message; document.body.appendChild(d); setTimeout(()=>d.remove(),2600); }
function safeText(v){ return String(v ?? '').replace(/[<>]/g,''); }
function loadCart(){ try { return JSON.parse(localStorage.getItem('mos_cart')||'[]').map(Number); } catch { return []; } }
function saveCart(){ localStorage.setItem('mos_cart', JSON.stringify(cart)); updateCartCount(); }
function updateCartCount(){ els.cartCount.textContent = cart.length; }
function isFree(cat){ return !cat.premium || FREE_CATEGORY_IDS.includes(Number(cat.id)); }
function isOwned(cat){ return isFree(cat) || entitlements.allAccess || entitlements.categories?.[cat.id] === true; }
function cartHas(id){ return cart.includes(Number(id)); }
function cartTotal(){ return cart.reduce((sum,id)=>{ const c=CATEGORIES.find(x=>Number(x.id)===Number(id)); return sum + (c?.price || 0); },0); }
function purchasedCount(){ return entitlements.allAccess ? CATEGORIES.length : Object.keys(entitlements.categories||{}).filter(k=>entitlements.categories[k]).length + CATEGORIES.filter(isFree).length; }
async function idToken(){ if(!auth.currentUser) throw new Error('يجب تسجيل الدخول أولاً'); return await auth.currentUser.getIdToken(true); }

function openModal(id){ $(id).classList.add('show'); }
function closeModal(id){ $(id).classList.remove('show'); }

function renderStats(){
  els.totalCategories.textContent = CATEGORIES.length;
  els.totalQuestions.textContent = CATEGORIES.reduce((s,c)=>s+(Number(c.questions)||0),0);
  els.userPurchases.textContent = purchasedCount();
  els.userName.textContent = currentUser ? `👤 ${currentUser.displayName || currentUser.email}` : '👤 ضيف';
  els.loginBtn.classList.toggle('hidden', !!currentUser);
  els.logoutBtn.classList.toggle('hidden', !currentUser);
  updateCartCount();
}

function renderCategories(filter='all'){
  const q = (els.searchInput.value || '').trim().toLowerCase();
  const list = CATEGORIES.filter(cat => {
    const matches = !q || `${cat.title} ${cat.route}`.toLowerCase().includes(q);
    if(!matches) return false;
    if(filter==='free') return isFree(cat);
    if(filter==='paid') return !isFree(cat);
    if(filter==='purchased') return isOwned(cat);
    return true;
  });
  els.grid.innerHTML = list.map(cat => {
    const owned = isOwned(cat); const free = isFree(cat); const inCart = cartHas(cat.id);
    return `<article class="card ${owned?'':'locked'}" style="border-top:4px solid ${cat.borderColor || '#6366f1'}" data-id="${cat.id}">
      <div class="num">${cat.id}</div>${owned ? '' : '<div class="lock">🔒 مدفوع</div>'}
      <div class="card-img" style="background-image:url('${cat.image}')"></div>
      <div class="card-body"><h3>${safeText(cat.title)}</h3><p class="desc">${safeText(cat.desc || 'فئة مسابقات تفاعلية')}</p>
        <div class="card-meta"><span class="pill">${cat.questions||0} سؤال</span><span class="pill price">${free?'مجاني':cat.price+' ريال'}</span></div>
        <div class="card-actions">
          <button class="btn ${owned?'btn-green':'btn-primary'}" data-action="open" data-id="${cat.id}">${owned?'ابدأ اللعب':'عرض'}</button>
          ${owned ? '' : `<button class="btn btn-gold" data-action="cart" data-id="${cat.id}">${inCart?'✓ بالسلة':'أضف للسلة'}</button>`}
        </div></div></article>`;
  }).join('');
}

async function loadEntitlements(uid){
  entitlements = { allAccess: false, categories: {} };
  if(!uid) return;
  const snap = await get(ref(db, `entitlements/${uid}`));
  if(snap.exists()) entitlements = { allAccess:false, categories:{}, ...snap.val() };
}

function addToCart(id){
  const cat = CATEGORIES.find(c=>Number(c.id)===Number(id));
  if(!cat) return;
  if(isOwned(cat)) return toast('الفئة مفتوحة عندك بالفعل');
  if(!cartHas(id)) cart.push(Number(id));
  saveCart(); renderCategories(); toast('تمت الإضافة للسلة');
}

function renderCart(){
  const items = cart.map(id=>CATEGORIES.find(c=>Number(c.id)===Number(id))).filter(Boolean);
  if(!items.length){ els.cartItems.innerHTML='<p style="color:#cbd5e1">السلة فاضية.</p>'; els.cartTotal.textContent='الإجمالي: 0 ريال'; return; }
  els.cartItems.innerHTML = items.map(c=>`<div class="cart-item"><div><b>${safeText(c.title)}</b><br><small>${c.questions||0} سؤال</small></div><div><b>${c.price} ريال</b> <button class="btn btn-red" data-remove="${c.id}">حذف</button></div></div>`).join('');
  els.cartTotal.textContent = `الإجمالي: ${cartTotal()} ريال`;
}

function showPaywall(cat){
  selectedCategory = cat;
  els.paywallBody.innerHTML = `<div class="paywall-box"><div class="paywall-icon">🔒</div><h3 class="paywall-title">${safeText(cat.title)}</h3><p style="color:#cbd5e1;margin-bottom:14px">هذه الفئة مدفوعة. لا تنفتح إلا بعد دفع ناجح وتأكيد من السيرفر.</p><div class="notice">السعر: ${cat.price} ريال — عدد الأسئلة: ${cat.questions||0}</div><div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-gold" id="paywallAdd">أضف للسلة</button><button class="btn btn-primary" id="paywallCheckout">اشتر الآن</button></div></div>`;
  openModal('paywallModal');
  $('paywallAdd').onclick=()=>{ addToCart(cat.id); closeModal('paywallModal'); };
  $('paywallCheckout').onclick=()=>{ if(!cartHas(cat.id)) addToCart(cat.id); closeModal('paywallModal'); startCheckout(); };
}

function openCategory(id){
  const cat = CATEGORIES.find(c=>Number(c.id)===Number(id));
  if(!cat) return;
  if(!currentUser && !isFree(cat)){ toast('سجل دخولك أولاً للشراء'); openModal('authModal'); return; }
  if(isOwned(cat)) { window.location.href = cat.route; return; }
  showPaywall(cat);
}

async function startCheckout(buyAll=false){
  try{
    if(!currentUser){ openModal('authModal'); return toast('سجل دخولك أولاً'); }
    const token = await idToken();
    const payload = buyAll ? { type:'all' } : { type:'categories', categoryIds: cart };
    if(!buyAll && cart.length===0) return toast('السلة فاضية');
    const res = await fetch(`${API_BASE_URL}/api/create-invoice`, { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':`Bearer ${token}` }, body: JSON.stringify(payload) });
    const data = await res.json();
    if(!res.ok) throw new Error(data.message || 'تعذر إنشاء رابط الدفع');
    window.location.href = data.url;
  }catch(e){ toast(e.message || 'صار خطأ في الدفع'); }
}

els.grid.addEventListener('click', e=>{ const btn=e.target.closest('button'); if(!btn) return; const id=btn.dataset.id; if(btn.dataset.action==='cart') addToCart(id); if(btn.dataset.action==='open') openCategory(id); });
els.cartItems.addEventListener('click', e=>{ const b=e.target.closest('[data-remove]'); if(!b) return; cart = cart.filter(x=>x!==Number(b.dataset.remove)); saveCart(); renderCart(); renderCategories(); });
document.querySelectorAll('[data-modal]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.modal)));
els.loginBtn.onclick=()=>openModal('authModal'); els.cartBtn.onclick=()=>{ renderCart(); openModal('cartModal'); };
els.checkoutBtn.onclick=()=>startCheckout(false); els.buyAllBtn.onclick=()=>startCheckout(true);
els.logoutBtn.onclick=async()=>{ await signOut(auth); cart=[]; saveCart(); toast('تم تسجيل الخروج'); };
els.searchInput.oninput=()=>renderCategories();
els.filterFree.onclick=()=>renderCategories('free'); els.filterPaid.onclick=()=>renderCategories('paid'); els.filterPurchased.onclick=()=>renderCategories('purchased');
$('filterAll').onclick=()=>renderCategories('all');
$('forgotPasswordBtn').onclick=async(e)=>{ e.preventDefault(); const email=$('authEmail').value.trim(); if(!email) return toast('اكتب الإيميل أولاً'); await sendPasswordResetEmail(auth,email); toast('تم إرسال رابط استعادة كلمة المرور'); };
$('tabLogin').onclick=()=>{ activeAuthMode='login'; els.authTitle.textContent='تسجيل الدخول'; els.authNameGroup.classList.add('hidden'); els.authSubmit.textContent='تسجيل الدخول'; };
$('tabRegister').onclick=()=>{ activeAuthMode='register'; els.authTitle.textContent='حساب جديد'; els.authNameGroup.classList.remove('hidden'); els.authSubmit.textContent='إنشاء الحساب'; };
els.authForm.onsubmit=async(e)=>{ e.preventDefault(); els.authMessage.textContent=''; const email=$('authEmail').value.trim(); const pass=$('authPassword').value; try{ if(activeAuthMode==='register'){ const cred=await createUserWithEmailAndPassword(auth,email,pass); const name=$('authName').value.trim() || email; await updateProfile(cred.user,{displayName:name}); await set(ref(db,`profiles/${cred.user.uid}`),{name,email,createdAt:Date.now()}); } else { await signInWithEmailAndPassword(auth,email,pass); } closeModal('authModal'); toast('تم الدخول بنجاح'); }catch(err){ els.authMessage.textContent = err.message; }};

onAuthStateChanged(auth, async user=>{ currentUser=user; await loadEntitlements(user?.uid); if(user){ onValue(ref(db,`entitlements/${user.uid}`), snap=>{ entitlements={allAccess:false,categories:{},...(snap.val()||{})}; cart = cart.filter(id=>!isOwned(CATEGORIES.find(c=>c.id===id))); saveCart(); renderStats(); renderCategories(); }); } renderStats(); renderCategories(); });

renderStats(); renderCategories();
