/* AppState (Static-friendly + works with server APIs)
   - Cart stores item snapshots so UI works without re-fetching every time
*/
const AppState = (() => {
  const CART_KEY = "qrhub_cart_v3";
  const LAST_ORDER_KEY = "qrhub_last_order_v3";

  let ctx = null; // loaded from /api/public/context
  let cart = { hotelSlug:null, table:"01", token:"", items:[] };

  function parseQuery(){
    const p = new URLSearchParams(location.search);
    const out = {};
    for (const [k,v] of p.entries()) out[k]=v;
    return out;
  }

  function normalizeMenuItem(i){
    return {
      id: i.id,
      cat: i.cat,
      name: i.name,
      price: Number(i.price||0),
      veg: !!i.veg,
      best: !!(i.best || i.bestseller),
      spicy: !!i.spicy,
      prep: Number(i.prep||10),
      img: i.img || ""
    };
  }

  async function init(){
    try{
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "null");
      if (saved && Array.isArray(saved.items)) cart = saved;
    }catch{}

    const q = parseQuery();
    if (q.hotel) cart.hotelSlug = q.hotel;
    if (q.table) cart.table = String(q.table).padStart(2,"0");
    if (q.t) cart.token = q.t;

    // Static demo default token
    if (cart.hotelSlug && cart.table && !cart.token) cart.token = "DEMO";

    // Fetch context if token present
    if (cart.hotelSlug && cart.table && cart.token){
      const res = await fetch(`/api/public/context?hotel=${encodeURIComponent(cart.hotelSlug)}&table=${encodeURIComponent(cart.table)}&t=${encodeURIComponent(cart.token)}`);
      if (res.ok) ctx = await res.json();
    }
    save();
  }

  function save(){
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent("qrhub:state"));
  }

  function set(next){ cart = { ...cart, ...next }; save(); }

  function get(){
    return {
      theme: { accent: ctx?.hotel?.theme?.accent || "#7a1431" },
      cart: { hotelId: cart.hotelSlug || "hotel-a", table: cart.table, token: cart.token, items: cart.items },
      hotels: ctx ? [{ id: ctx.hotel.slug, name: ctx.hotel.name, hero: ctx.hotel.hero, menu: (ctx.menu||[]).map(normalizeMenuItem) }] : [],
      lastOrderId: localStorage.getItem(LAST_ORDER_KEY)
    };
  }

  function applyTheme(){
    const accent = ctx?.hotel?.theme?.accent || "#7a1431";
    document.documentElement.style.setProperty("--accent", accent);
  }

  function getHotel(hotelSlug){
    if (ctx && ctx.hotel.slug === hotelSlug){
      return {
        id: ctx.hotel.slug,
        name: ctx.hotel.name,
        hero: ctx.hotel.hero,
        phone: ctx.hotel.phone,
        address: ctx.hotel.address,
        menu: (ctx.menu||[]).map(normalizeMenuItem)
      };
    }
    return { id: hotelSlug, name: hotelSlug, menu: [] };
  }

  function currency(n){ return `₹${Number(n||0).toFixed(2)}`; }

  function computeCartTotals(cartObj){
    const subtotal = (cartObj.items||[]).reduce((s,it)=> s + (Number(it.price||0) * Number(it.qty||1)), 0);
    const tax = 0;
    const discount = 0;
    const total = subtotal + tax - discount;
    return { subtotal, tax, discount, total };
  }

  /*
    addToCart(item, deltaQty, notes?, addons?)
    - item can be a menu item object OR an existing cart line
  */
  function addToCart(item, deltaQty=1, notes="", addons=[]){
    const id = item?.id;
    if(!id) return;

    // match by id + notes + addons so customized versions stay separate
    const keyNotes = String(notes||"");
    const keyAddons = Array.isArray(addons) ? addons.join("|") : "";

    let line = cart.items.find(x => x.id===id && String(x.notes||"")===keyNotes && (Array.isArray(x.addons)?x.addons.join("|"):"")===keyAddons);

    if(!line){
      if(deltaQty <= 0) return;
      line = {
        id,
        name: item.name || "Item",
        price: Number(item.price||0),
        img: item.img || item.image || "",
        qty: 0,
        notes: keyNotes,
        addons: Array.isArray(addons) ? addons : []
      };
      cart.items.push(line);
    }

    line.qty = Math.max(0, Math.min(99, Number(line.qty||0) + Number(deltaQty||0)));

    if(line.qty === 0){
      cart.items = cart.items.filter(x => x !== line);
    }

    save();
  }

  function clearCart(){ cart.items=[]; save(); }

  async function createOrder(paymentMethod="UPI"){
    const payload = {
      hotelSlug: cart.hotelSlug,
      tableNumber: cart.table,
      token: cart.token,
      items: cart.items.map(i=>({ id:i.id, qty:i.qty }))
    };
    const res = await fetch("/api/public/orders", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify(payload)
    });
    if(!res.ok) throw new Error(await res.text());
    const data = await res.json();
    localStorage.setItem(LAST_ORDER_KEY, data.order.orderId);
    clearCart();
    return data.order;
  }

  async function getOrder(orderId){
    const res = await fetch(`/api/public/orders/${encodeURIComponent(orderId)}`);
    if(!res.ok) return null;
    const data = await res.json();
    return data.order;
  }

  return {
    init, parseQuery, applyTheme,
    get, set, save,
    getHotel, currency,
    computeCartTotals,
    addToCart, clearCart,
    createOrder, getOrder
  };
})();

// Legacy no-ops (old UI)
window.mountNav = window.mountNav || function(){ };
AppState.ensureContextFromQuery = AppState.ensureContextFromQuery || function(){ };
