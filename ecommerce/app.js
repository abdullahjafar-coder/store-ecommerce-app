// Dukaan demo storefront. Data is stored in this browser's localStorage.
const OrderStatus = Object.freeze({ PLACED: "Placed", CANCELLED: "Cancelled" });

class Product {
  #stock;
  constructor(pid, name, price, stock) { Object.assign(this, { pid, name, price }); this.#stock = stock; }
  get stock() { return this.#stock; }
  reduceStock(qty) { if (qty > this.#stock) throw Error(`${this.name}: stock kam hai`); this.#stock -= qty; }
  addStock(qty) { this.#stock += qty; }
}
class CartItem {
  constructor(product, quantity) { this.product = product; this.quantity = quantity; }
  subtotal() { return this.product.price * this.quantity; }
}
class Cart {
  items = new Map();
  add(product, qty = 1) {
    if (!Number.isInteger(qty) || qty === 0) throw Error("Quantity valid honi chahiye");
    const next = (this.items.get(product.pid)?.quantity || 0) + qty;
    if (next > product.stock) throw Error("Itna stock mojood nahi");
    if (next <= 0) return this.remove(product.pid);
    this.items.set(product.pid, new CartItem(product, next));
  }
  remove(pid) { if (!this.items.has(pid)) throw Error("Product cart mein nahi hai"); this.items.delete(pid); }
  total() { return [...this.items.values()].reduce((s, i) => s + i.subtotal(), 0); }
  clear() { this.items.clear(); }
}
class Payment { pay(amount) { throw Error("Payment method select karein"); } }
class CardPayment extends Payment {
  constructor(card) { super(); if (!/^\d{16}$/.test(card)) throw Error("Demo card number 16 digits ka hona chahiye"); this.last4 = card.slice(-4); }
  pay(amount) { return `${rs(amount)} card ****${this.last4} se`; }
}
class EasyPaisaPayment extends Payment {
  constructor(mobile) { super(); if (!/^03\d{9}$/.test(mobile)) throw Error("EasyPaisa number 03XXXXXXXXX format mein dein"); this.mobile = mobile; }
  pay(amount) { return `${rs(amount)} EasyPaisa ${this.mobile} se`; }
}
class CashOnDelivery extends Payment { pay(amount) { return `${rs(amount)} delivery par cash`; } }
class Order {
  constructor(orderId, items, payment) {
    this.orderId = orderId; this.items = items.map(i => new CartItem(i.product, i.quantity));
    this.total = this.items.reduce((s, i) => s + i.subtotal(), 0);
    this.receipt = payment.pay(this.total); this.status = OrderStatus.PLACED;
    this.createdAt = new Date().toISOString();
  }
  cancel() {
    if (this.status === OrderStatus.CANCELLED) throw Error("Order pehle hi cancel hai");
    this.items.forEach(i => i.product.addStock(i.quantity)); this.status = OrderStatus.CANCELLED;
  }
}
class Customer { constructor() { this.name = ""; this.address = ""; this.cart = new Cart(); this.orders = []; } }
class Store {
  products = new Map();
  addProduct(p) { this.products.set(p.pid, p); }
  getProduct(pid) { const p = this.products.get(pid); if (!p) throw Error("Product nahi mila"); return p; }
  checkout(customer, payment) {
    const items = [...customer.cart.items.values()];
    if (!items.length) throw Error("Cart khali hai");
    items.forEach(i => { if (i.quantity > i.product.stock) throw Error(`${i.product.name}: stock kam hai`); });
    const order = new Order(Math.max(0, ...customer.orders.map(o => o.orderId)) + 1, items, payment);
    items.forEach(i => i.product.reduceStock(i.quantity));
    customer.orders.push(order); customer.cart.clear(); return order;
  }
}

const KEY = "dukaan-v1";
const store = new Store(), customer = new Customer();
const rs = n => "Rs " + Number(n).toLocaleString("en-PK");
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icons = ["💻","🖱️","🎧","⌨️","💾","📱","📷","🔌","🖨️","🎮"];
let toastTimer, searchTerm = "";

function save() {
  const line = i => ({ pid:i.product.pid, qty:i.quantity });
  const data = {
    name:customer.name,address:customer.address,
    products:[...store.products.values()].map(p=>[p.pid,p.name,p.price,p.stock]),
    cart:[...customer.cart.items.values()].map(line),
    orders:customer.orders.map(o=>({orderId:o.orderId,total:o.total,receipt:o.receipt,status:o.status,createdAt:o.createdAt,items:o.items.map(line)}))
  };
  try { localStorage.setItem(KEY,JSON.stringify(data)); } catch(e) { console.warn("Could not save store data",e); }
}
function load() {
  let d; try { d=JSON.parse(localStorage.getItem(KEY)); } catch {}
  const defaults=[[1,"Laptop",85000,5],[2,"Wireless Mouse",1200,20],[3,"Headphones",3500,10],[4,"Mechanical Keyboard",4800,12],[5,"USB Drive 64GB",1500,30]];
  (d?.products || defaults).forEach(p=>store.addProduct(new Product(...p)));
  if(!d) return;
  customer.name=d.name||""; customer.address=d.address||"";
  const item=x=>new CartItem(store.getProduct(x.pid),x.qty);
  (d.cart||[]).forEach(x=>{try{customer.cart.items.set(x.pid,item(x));}catch{}});
  customer.orders=(d.orders||[]).map(o=>({...o,items:(o.items||[]).map(item)}));
}
function toast(msg) {
  const t=document.getElementById("toast"); t.textContent=msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove("show"),2600);
}
function stat(label,value,icon,note) {
  return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
}
function heading(title,desc,eyebrow="STORE OVERVIEW",extra="") {
  return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${desc}</p></div>${extra}</div>`;
}
function orderCard(o) {
  const cancelled=o.status===OrderStatus.CANCELLED;
  return `<article class="order-card"><div class="order-top"><div><strong>Order #${o.orderId}</strong><div class="order-date">${o.createdAt?new Date(o.createdAt).toLocaleString():"Date not available"}</div></div><span class="pill ${cancelled?"red":"green"}">${o.status}</span></div>
  <div class="order-items">${o.items.map(i=>`${esc(i.product.name)} × ${i.quantity}`).join(" · ")}</div>
  <div class="order-bottom"><div><div class="order-total">${rs(o.total)}</div><div class="order-receipt">${esc(o.receipt)}</div></div>${!cancelled?`<button class="btn danger" data-act="cancel" data-id="${o.orderId}">Cancel order</button>`:""}</div></article>`;
}
const screens={
 dashboard(){
  const active=customer.orders.filter(o=>o.status===OrderStatus.PLACED);
  const sold={}; active.forEach(o=>o.items.forEach(i=>sold[i.product.name]=(sold[i.product.name]||0)+i.quantity));
  const units=Object.values(sold).reduce((a,b)=>a+b,0), low=[...store.products.values()].filter(p=>p.stock<=5);
  const sales=active.reduce((s,o)=>s+o.total,0), max=Math.max(1,...Object.values(sold));
  const salesRows=Object.entries(sold).sort((a,b)=>b[1]-a[1]).map(([n,q])=>`<div class="sales-item"><span class="sales-name">${esc(n)}</span><div class="track"><div class="fill" style="width:${q/max*100}%"></div></div><span class="sales-qty">${q}</span></div>`).join("");
  const stockRows=low.map(p=>`<div class="stock-row"><div><strong>${esc(p.name)}</strong><small>${p.stock} units remaining</small></div><span class="pill ${p.stock===0?"red":"amber"}">${p.stock===0?"Out of stock":"Low stock"}</span></div>`).join("");
  return `${heading("Welcome to your store","Here’s what’s happening with your shop today.","YOUR WORKSPACE",`<div class="date-chip">◷ &nbsp; ${new Date().toLocaleDateString("en-PK",{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</div>`)}
   <div class="stats-grid">${stat("Total sales",rs(sales),"↗","From active orders")}${stat("Active orders",active.length,"▤","Orders awaiting fulfilment")}${stat("Units sold",units,"▣","Across active orders")}${stat("Low stock items",low.length,"⚑","Products with 5 or fewer units")}</div>
   <div class="dashboard-grid"><div><section class="panel"><div class="panel-head"><h3>Product performance</h3><span>Units sold · active orders</span></div>${salesRows?`<div class="sales-list">${salesRows}</div>`:`<div class="sales-empty">Your product performance will appear here after your first order.</div>`}</section>
   <section class="panel"><div class="panel-head"><h3>Recent orders</h3><a href="#orders" class="text-link">View all →</a></div><div class="order-list">${customer.orders.slice(-3).reverse().map(orderCard).join("")||`<div class="sales-empty">No orders yet. Add products to your cart and place a demo order.</div>`}</div></section></div>
   <div><section class="panel"><div class="panel-head"><h3>Stock watch</h3><span>${low.length} need attention</span></div><div class="stock-list">${stockRows||`<div class="sales-empty">All products are well stocked.</div>`}</div></section>
   <section class="panel"><div class="panel-head"><h3>Quick actions</h3></div><div class="quick-actions"><a class="btn" href="#products">＋ Browse products</a><a class="btn secondary" href="#orders">View orders</a></div></section></div></div>`;
 },
 products(){
  const products=[...store.products.values()].filter(p=>p.name.toLowerCase().includes(searchTerm.toLowerCase()));
  return `${heading("Products","Manage your catalogue, stock levels and product availability.","CATALOGUE")}<div class="toolbar"><input class="search-input" id="productSearch" placeholder="⌕  Search products..." value="${esc(searchTerm)}"><span class="pill gray">${store.products.size} products</span></div>
  <div class="products-grid">${products.map((p,idx)=>`<article class="product-card"><div class="product-art">${icons[(p.pid-1)%icons.length]}</div><h3>${esc(p.name)}</h3><div class="product-meta">SKU #${String(p.pid).padStart(4,"0")}</div><div class="product-price">${rs(p.price)}</div><div class="product-bottom"><span class="pill ${p.stock<=0?"red":p.stock<=5?"amber":"green"}">${p.stock} in stock</span><div class="product-actions"><button class="btn secondary" data-act="restock" data-id="${p.pid}">+5 stock</button><button class="btn" data-act="add" data-id="${p.pid}" ${p.stock<=0?"disabled":""}>Add +</button></div></div></article>`).join("")||`<div class="empty-state">No matching products found.</div>`}</div>
  <section class="panel form-panel"><h3>＋ Add a new product</h3><form id="newProduct" class="form-grid"><input name="name" placeholder="Product name" maxlength="70" required><input name="price" type="number" min="1" step="1" placeholder="Price (Rs)" required><input name="stock" type="number" min="0" step="1" placeholder="Opening stock" required><button class="btn">Add product</button></form></section>`;
 },
 cart(){
  const items=[...customer.cart.items.values()];
  if(!items.length)return `${heading("Your cart","Review your selected products before placing an order.","SHOPPING CART")}<div class="empty-state"><div class="empty-icon">🛒</div><h3>Your cart is waiting</h3><p>Looks like you haven’t added anything yet.</p><a class="btn" href="#products">Explore products</a></div>`;
  return `${heading("Your cart","Check quantities and complete your demo checkout.","SHOPPING CART")}<div class="cart-layout"><div class="cart-list">${items.map(i=>`<article class="panel cart-line"><div><strong>${esc(i.product.name)}</strong><small>${rs(i.product.price)} each</small></div><div class="qty-control"><button class="btn secondary" data-act="less" data-id="${i.product.pid}">−</button><strong>${i.quantity}</strong><button class="btn secondary" data-act="add" data-id="${i.product.pid}">＋</button></div><div class="line-total"><strong>${rs(i.subtotal())}</strong><button class="btn danger" data-act="remove" data-id="${i.product.pid}">Remove</button></div></article>`).join("")}</div>
  <aside class="panel cart-summary"><h3>Order summary</h3><div class="summary-row"><span>Items (${items.reduce((s,i)=>s+i.quantity,0)})</span><strong>${rs(customer.cart.total())}</strong></div><div class="summary-row"><span>Delivery</span><strong>Free</strong></div><div class="summary-row summary-total"><span>Total</span><strong>${rs(customer.cart.total())}</strong></div>
  <form id="checkout" class="checkout-form"><label>Customer name</label><input name="name" placeholder="Your full name" value="${esc(customer.name)}" required><label>Delivery address</label><input name="address" placeholder="Street, city, area" value="${esc(customer.address)}" required><label>Payment method</label><select name="method"><option value="cod">Cash on delivery</option><option value="easy">EasyPaisa</option><option value="card">Card (demo only)</option></select><div id="paymentNumberWrap" hidden><label id="paymentNumberLabel">Payment number</label><input name="number" id="paymentNumber" placeholder="03XXXXXXXXX" inputmode="numeric"></div><button class="btn" type="submit">Place order · ${rs(customer.cart.total())}</button><small class="product-meta">Demo checkout only — no real payment is processed.</small></form></aside></div>`;
 },
 orders(){
  return `${heading("Orders","Review order history and cancel active demo orders.","ORDER MANAGEMENT")}<div class="toolbar"><span class="pill gray">${customer.orders.length} total orders</span><span class="product-meta">Newest orders appear first</span></div><div class="order-list">${[...customer.orders].reverse().map(orderCard).join("")||`<div class="empty-state"><div class="empty-icon">▤</div><h3>No orders yet</h3><p>Placed orders will show up here.</p><a class="btn" href="#products">Browse products</a></div>`}</div>`;
 }
};
function render(){
 const page=location.hash.slice(1) in screens?location.hash.slice(1):"dashboard";
 document.getElementById("view").innerHTML=screens[page]();
 document.getElementById("count").textContent=[...customer.cart.items.values()].reduce((s,i)=>s+i.quantity,0);
 document.querySelectorAll(".main-nav a").forEach(a=>a.classList.toggle("on",a.dataset.page===page));
 document.getElementById("pageLabel").textContent=({dashboard:"Overview",products:"Products",cart:"Shopping cart",orders:"Orders"})[page];
 const method=document.querySelector('#checkout select[name="method"]');
 if(method) updatePaymentField(method.value);
}
function updatePaymentField(method){
 const wrap=document.getElementById("paymentNumberWrap"); if(!wrap)return;
 wrap.hidden=method==="cod";
 const input=document.getElementById("paymentNumber"),label=document.getElementById("paymentNumberLabel");
 input.required=method!=="cod"; input.value="";
 if(method==="card"){label.textContent="16-digit test card number";input.placeholder="1234567890123456";}
 else{label.textContent="EasyPaisa mobile number";input.placeholder="03XXXXXXXXX";}
}
function run(action){try{const msg=action();save();render();if(msg)toast(msg);}catch(e){toast(e.message||"Something went wrong");}}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");if(!b)return;
 const id=Number(b.dataset.id);
 run(()=>({
  add:()=>{customer.cart.add(store.getProduct(id),1);return "Product added to cart";},
  less:()=>{customer.cart.add(store.getProduct(id),-1);return "Cart updated";},
  remove:()=>{customer.cart.remove(id);return "Product removed";},
  restock:()=>{store.getProduct(id).addStock(5);return "5 units added to stock";},
  cancel:()=>{const o=customer.orders.find(o=>o.orderId===id);if(!o)throw Error("Order not found");o.cancel();return "Order cancelled and stock restored";}
 })[b.dataset.act]());
});
document.addEventListener("submit",e=>{
 if(e.target.id!=="newProduct"&&e.target.id!=="checkout")return;
 e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
 run(()=>{
  if(e.target.id==="newProduct"){
   const name=f.name.trim(),price=Number(f.price),stock=Number(f.stock);
   if(!name||!Number.isInteger(price)||price<=0||!Number.isInteger(stock)||stock<0)throw Error("Please enter valid product details");
   store.addProduct(new Product(Math.max(0,...store.products.keys())+1,name,price,stock));searchTerm="";return "New product added";
  }
  const payment=f.method==="card"?new CardPayment(f.number):f.method==="easy"?new EasyPaisaPayment(f.number):new CashOnDelivery();
  customer.name=f.name.trim();customer.address=f.address.trim();store.checkout(customer,payment);location.hash="orders";return "Order placed successfully";
 });
});
document.addEventListener("change",e=>{
 if(e.target.matches('#checkout select[name="method"]'))updatePaymentField(e.target.value);
});
document.addEventListener("input",e=>{
 if(e.target.id==="productSearch"){const pos=e.target.selectionStart;searchTerm=e.target.value;render();const input=document.getElementById("productSearch");input.focus();input.setSelectionRange(pos,pos);}
});
window.addEventListener("hashchange",render);
load();render();
