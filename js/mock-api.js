
/* mock-api.js — LocalStorage-only backend for QR Order Hub demo
   Intercepts fetch("/api/...") calls and serves responses from localStorage.
   Works on static hosting / FileZilla and even file:// (no server).
*/
(function(){
  const NATIVE_FETCH = window.fetch ? window.fetch.bind(window) : null;

  const DB_KEY = "qrhub_demo_db_v1";
  const SESSION_KEY = "qrhub_demo_session_v1";

  const now = ()=> Date.now();
  const uid = ()=> "ord_" + Math.random().toString(36).slice(2,10) + "_" + Math.random().toString(36).slice(2,6);

  function jsonResponse(obj, status=200){
    return Promise.resolve(new Response(JSON.stringify(obj), {
      status,
      headers: {"Content-Type":"application/json"}
    }));
  }

  function readDB(){
    try{
      const raw = localStorage.getItem(DB_KEY);
      if(raw) return JSON.parse(raw);
    }catch(e){}
    return null;
  }

  function writeDB(db){
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function seedDB(){
    const db = readDB();
    if(db) return db;

    const baseHotels = [
      {
        id:"hotel-a",
        slug:"hotel-a",
        name:"Udupi Grand",
        active:true,
        theme:{ accent:"#7a1431" },
        logo:"assets/logo.svg",
        hero:"assets/hero-bg.jpg",
        tables:["01","02","03","04","05","06"],
        categories:["Breakfast","Lunch","Dinner","Beverages"],
        items:[
          {id:"a1", cat:"Breakfast", name:"Masala Dosa", price:60, veg:true, best:true, spicy:false, prep:12, img:""},
          {id:"a2", cat:"Breakfast", name:"Idli (2 pcs)", price:40, veg:true, best:false, spicy:false, prep:8, img:""},
          {id:"a3", cat:"Lunch", name:"Veg Meals", price:120, veg:true, best:true, spicy:true, prep:15, img:""},
          {id:"a4", cat:"Dinner", name:"Chapati (4) + Curry", price:90, veg:true, best:false, spicy:true, prep:14, img:""},
          {id:"a5", cat:"Beverages", name:"Filter Coffee", price:25, veg:true, best:true, spicy:false, prep:5, img:""}
        ]
      },
      {
        id:"hotel-b",
        slug:"hotel-b",
        name:"Spice Junction",
        active:true,
        theme:{ accent:"#7a1431" },
        logo:"assets/logo.svg",
        hero:"assets/hero-bg.jpg",
        tables:["01","02","03","04"],
        categories:["Starters","Main Course","Beverages"],
        items:[
          {id:"b1", cat:"Starters", name:"Gobi Manchurian", price:110, veg:true, best:true, spicy:true, prep:12, img:""},
          {id:"b2", cat:"Main Course", name:"Paneer Butter Masala", price:160, veg:true, best:false, spicy:false, prep:18, img:""},
          {id:"b3", cat:"Main Course", name:"Jeera Rice", price:90, veg:true, best:false, spicy:false, prep:10, img:""},
          {id:"b4", cat:"Beverages", name:"Lime Soda", price:35, veg:true, best:true, spicy:false, prep:4, img:""}
        ]
      }
    ];

    const db0 = {
      version:1,
      createdAt: now(),
      hotels: baseHotels,
      users: [
        { role:"PLATFORM_ADMIN", email:"platform@qrhub.com", password:"platform123" },
        { role:"HOTEL_ADMIN", hotelSlug:"hotel-a", email:"admin@hotel-a.com", password:"admin123" },
        { role:"HOTEL_ADMIN", hotelSlug:"hotel-b", email:"admin@hotel-b.com", password:"admin123" },
        { role:"KITCHEN", hotelSlug:"hotel-a", email:"kitchen@hotel-a.com", password:"kitchen123" },
        { role:"KITCHEN", hotelSlug:"hotel-b", email:"kitchen@hotel-b.com", password:"kitchen123" }
      ],
      orders: [],
      feedback: []
    };
    writeDB(db0);
    return db0;
  }

  function getSession(){
    try{ return JSON.parse(localStorage.getItem(SESSION_KEY)||"null"); }catch(e){ return null; }
  }
  function setSession(sess){
    localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  }
  function clearSession(){
    localStorage.removeItem(SESSION_KEY);
  }

  function mustAuth(roles){
    const s = getSession();
    if(!s) return { ok:false, status:401, error:"Not logged in" };
    if(roles && roles.length && !roles.includes(s.role)) return { ok:false, status:403, error:"Forbidden" };
    return { ok:true, session:s };
  }

  function parseUrl(input){
    const u = new URL(input, location.origin);
    return u;
  }

  async function readBody(req){
    try{
      const text = await req.text();
      if(!text) return null;
      return JSON.parse(text);
    }catch(e){ return null; }
  }

  // broadcast helper for pages that listen via storage / custom events
  function emit(eventName, detail){
    try{ window.dispatchEvent(new CustomEvent(eventName, { detail })); }catch(e){}
    try{ localStorage.setItem("__qrhub_ping", String(now())); }catch(e){}
  }

  async function handleApi(req){
    const db = seedDB();
    const u = parseUrl(req.url);
    const path = u.pathname;
    const method = (req.method||"GET").toUpperCase();

    // ----- PUBLIC -----
    if(path === "/api/public/hotels" && method === "GET"){
      const hotels = db.hotels.filter(h=>h.active).map(h=>({ id:h.id, slug:h.slug, name:h.name, hero:h.hero, logo:h.logo, theme:h.theme }));
      return jsonResponse({ hotels });
    }

    if(path === "/api/public/qr" && method === "GET"){
      const slug = u.searchParams.get("hotel") || "hotel-a";
      const table = (u.searchParams.get("table") || "01").padStart(2,"0");
      const token = u.searchParams.get("t") || "DEMO";
      const url = `menu.html?hotel=${encodeURIComponent(slug)}&table=${encodeURIComponent(table)}&t=${encodeURIComponent(token)}`;
      return jsonResponse({ ok:true, url });
    }

    if(path === "/api/public/context" && method === "GET"){
      const slug = u.searchParams.get("hotel") || "hotel-a";
      const table = (u.searchParams.get("table") || "01").padStart(2,"0");
      const token = u.searchParams.get("t") || "DEMO";
      const hotel = db.hotels.find(h=>h.slug===slug) || db.hotels[0];
      if(!hotel) return jsonResponse({ error:"Hotel not found" }, 404);
      return jsonResponse({
        hotel: { slug: hotel.slug, name: hotel.name, hero: hotel.hero, logo: hotel.logo, theme: hotel.theme },
        table,
        token,
        menu: hotel.items
      });
    }

    if(path === "/api/public/orders" && method === "POST"){
      const body = await readBody(req) || {};
      const hotelSlug = body.hotel || body.hotelSlug || body.hotelId || "hotel-a";
      const table = String(body.table || "01").padStart(2,"0");
      const token = body.t || body.token || "";
      const items = Array.isArray(body.items) ? body.items : [];
      const hotel = db.hotels.find(h=>h.slug===hotelSlug) || db.hotels[0];
      if(!hotel) return jsonResponse({ error:"Hotel not found" }, 404);

      // compute totals
      const enriched = items.map(it=>{
        const mid = it.id || it.itemId;
        const m = hotel.items.find(x=>String(x.id)===String(mid));
        const qty = Math.max(1, Number(it.qty||1));
        const price = m ? Number(m.price||0) : Number(it.price||0);
        return {
          id: mid,
          name: m?.name || it.name || "Item",
          price,
          qty,
          lineTotal: price*qty
        };
      });
      const subtotal = enriched.reduce((a,i)=>a+i.lineTotal,0);
      const tax = Math.round(subtotal*0.05); // 5% demo
      const total = subtotal + tax;

      const order = {
        orderId: uid(),
        hotelId: hotel.id,
        hotelSlug: hotel.slug,
        hotelName: hotel.name,
        table,
        status: "NEW",
        etaMinutes: 15,
        subtotal,
        total,
        createdAt: new Date().toLocaleString(),
        items: enriched.map(i=>({ name:i.name, price:i.price, qty:i.qty })),
      };
      db.orders.unshift(order);
      writeDB(db);
      emit("qrhub:order", { orderId: order.orderId });
      emit("qrhub:kitchen", { hotelSlug: hotel.slug });
      return jsonResponse({ order });
    }

    // GET /api/public/orders/:id
    if(path.startsWith("/api/public/orders/") && method === "GET"){
      const orderId = decodeURIComponent(path.split("/").pop()||"");
      const order = db.orders.find(o=>o.orderId===orderId);
      if(!order) return jsonResponse({ error:"Order not found" }, 404);
      return jsonResponse({ order });
    }

    if(path === "/api/public/feedback" && method === "POST"){
      const body = await readBody(req) || {};
      db.feedback.unshift({ ...body, at: now() });
      writeDB(db);
      return jsonResponse({ ok:true });
    }

    // ----- AUTH -----
    if(path === "/api/auth/login" && method === "POST"){
      const body = await readBody(req) || {};
      const email = String(body.email||"").toLowerCase().trim();
      const password = String(body.password||"");
      const hotel = body.hotel || body.hotelSlug || body.hotelId || "";
      const user = db.users.find(u=>u.email===email && u.password===password && (u.role!=="HOTEL_ADMIN" && u.role!=="KITCHEN" ? true : (u.hotelSlug===hotel)));
      if(!user) return jsonResponse({ error:"Invalid credentials" }, 401);
      setSession({ role:user.role, email:user.email, hotelSlug:user.hotelSlug || hotel || null, at: now() });
      return jsonResponse({ ok:true, role:user.role, hotelSlug:user.hotelSlug || null });
    }

    if(path === "/api/platform/login" && method === "POST"){
      const body = await readBody(req) || {};
      const email = String(body.email||"").toLowerCase().trim();
      const password = String(body.password||"");
      const user = db.users.find(u=>u.role==="PLATFORM_ADMIN" && u.email===email && u.password===password);
      if(!user) return jsonResponse({ error:"Invalid credentials" }, 401);
      setSession({ role:user.role, email:user.email, hotelSlug:null, at: now() });
      return jsonResponse({ ok:true });
    }

    // ----- HOTEL ADMIN / KITCHEN -----
    if(path === "/api/hotel/me" && method === "GET"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      if(!hotel) return jsonResponse({ error:"Hotel not found" }, 404);
      return jsonResponse({ hotel:{ slug:hotel.slug, name:hotel.name, theme:hotel.theme, hero:hotel.hero, logo:hotel.logo } });
    }

    if(path === "/api/hotel/tables" && method === "GET"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      return jsonResponse({ tables: hotel?.tables || [] });
    }

    if(path === "/api/hotel/categories" && method === "GET"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      return jsonResponse({ categories: hotel?.categories || [] });
    }

    if(path === "/api/hotel/items" && method === "GET"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      return jsonResponse({ items: hotel?.items || [] });
    }

    if(path === "/api/hotel/orders" && method === "GET"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotelSlug = auth.session.hotelSlug;
      const orders = db.orders.filter(o=>o.hotelSlug===hotelSlug);
      return jsonResponse({ orders });
    }

    // update status
    if(path.startsWith("/api/hotel/orders/") && path.endsWith("/status") && method === "POST"){
      const auth = mustAuth(["HOTEL_ADMIN","KITCHEN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const parts = path.split("/");
      const orderId = decodeURIComponent(parts[4]||"");
      const body = await readBody(req) || {};
      const status = String(body.status||"").toUpperCase();
      const order = db.orders.find(o=>o.orderId===orderId && o.hotelSlug===auth.session.hotelSlug);
      if(!order) return jsonResponse({ error:"Order not found" }, 404);
      if(!["NEW","PREPARING","READY","DELIVERED","COMPLETED","CANCELLED"].includes(status)) return jsonResponse({ error:"Invalid status" }, 400);
      order.status = (status==="COMPLETED") ? "DELIVERED" : status;
      order.updatedAt = now();
      order.timeline = order.timeline || [];
      order.timeline.push({ at: now(), status });
      writeDB(db);
      emit("qrhub:track", { orderId: order.orderId, status: order.status });
      emit("qrhub:kitchen", { hotelSlug: order.hotelSlug });
      return jsonResponse({ ok:true, order });
    }

    // profile update (name/theme/hero/logo)
    if(path === "/api/hotel/profile" && method === "POST"){
      const auth = mustAuth(["HOTEL_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const body = await readBody(req) || {};
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      if(!hotel) return jsonResponse({ error:"Hotel not found" }, 404);
      if(body.name) hotel.name = String(body.name);
      if(body.theme && body.theme.accent) hotel.theme = { ...hotel.theme, accent: String(body.theme.accent) };
      if(body.hero) hotel.hero = String(body.hero);
      if(body.logo) hotel.logo = String(body.logo);
      writeDB(db);
      return jsonResponse({ ok:true, hotel });
    }

    // tables/categories/items mutations (basic)
    if(path === "/api/hotel/tables" && method === "POST"){
      const auth = mustAuth(["HOTEL_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const body = await readBody(req) || {};
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      hotel.tables = Array.isArray(body.tables) ? body.tables.map(t=>String(t).padStart(2,"0")) : hotel.tables;
      writeDB(db);
      return jsonResponse({ ok:true, tables: hotel.tables });
    }

    if(path === "/api/hotel/categories" && method === "POST"){
      const auth = mustAuth(["HOTEL_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const body = await readBody(req) || {};
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      hotel.categories = Array.isArray(body.categories) ? body.categories.map(String) : hotel.categories;
      writeDB(db);
      return jsonResponse({ ok:true, categories: hotel.categories });
    }

    if(path === "/api/hotel/items" && method === "POST"){
      const auth = mustAuth(["HOTEL_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const body = await readBody(req) || {};
      const hotel = db.hotels.find(h=>h.slug===auth.session.hotelSlug);
      const item = body.item || body;
      if(!item) return jsonResponse({ error:"Missing item" }, 400);
      const id = item.id || ("i_"+Math.random().toString(36).slice(2,8));
      const existing = hotel.items.find(x=>String(x.id)===String(id));
      const normalized = {
        id,
        cat: item.cat || item.category || hotel.categories[0] || "General",
        name: item.name || "Item",
        price: Number(item.price||0),
        veg: !!item.veg,
        best: !!item.best,
        spicy: !!item.spicy,
        prep: Number(item.prep||10),
        img: item.img || ""
      };
      if(existing){
        Object.assign(existing, normalized);
      }else{
        hotel.items.unshift(normalized);
      }
      writeDB(db);
      return jsonResponse({ ok:true, items: hotel.items });
    }

    // ----- PLATFORM -----
    if(path === "/api/platform/summary" && method === "GET"){
      const auth = mustAuth(["PLATFORM_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotels = db.hotels;
      const orders = db.orders;
      return jsonResponse({
        hotels: { total: hotels.length, active: hotels.filter(h=>h.active).length },
        orders: { total: orders.length, new: orders.filter(o=>o.status==="NEW").length }
      });
    }

    if(path === "/api/platform/hotels" && method === "GET"){
      const auth = mustAuth(["PLATFORM_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      return jsonResponse({ hotels: db.hotels.map(h=>({ slug:h.slug, name:h.name, active:h.active })) });
    }

    if(path.startsWith("/api/platform/hotels/") && path.endsWith("/active") && method === "POST"){
      const auth = mustAuth(["PLATFORM_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const slug = decodeURIComponent(path.split("/")[4]||"");
      const body = await readBody(req) || {};
      const hotel = db.hotels.find(h=>h.slug===slug);
      if(!hotel) return jsonResponse({ error:"Hotel not found" }, 404);
      hotel.active = !!body.active;
      writeDB(db);
      return jsonResponse({ ok:true, hotel });
    }

    if(path === "/api/platform/orders" && method === "GET"){
      const auth = mustAuth(["PLATFORM_ADMIN"]);
      if(!auth.ok) return jsonResponse({ error:auth.error }, auth.status);
      const hotel = u.searchParams.get("hotel");
      const status = u.searchParams.get("status");
      let orders = db.orders.slice();
      if(hotel) orders = orders.filter(o=>o.hotelSlug===hotel);
      if(status) orders = orders.filter(o=>o.status===status);
      return jsonResponse({ orders });
    }

    // fallback
    return null;
  }

  // install fetch interceptor
  window.fetch = function(input, init){
    const req = new Request(input, init);
    const u = new URL(req.url, location.origin);
    if(u.pathname.startsWith("/api/")){
      return handleApi(req).then(res => res || jsonResponse({ error:"Not found" }, 404));
    }
    return NATIVE_FETCH ? NATIVE_FETCH(input, init) : Promise.reject(new Error("fetch not available"));
  };

  // helper: allow resetting demo quickly
  window.QRHUB_DEMO = {
    reset(){
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem("qrhub_cart_v3");
      localStorage.removeItem("qrhub_last_order_v3");
      localStorage.removeItem("__qrhub_ping");
      // re-seed
      seedDB();
      location.reload();
    }
  };

  // seed once
  seedDB();
})();
