(async()=>{
  await AppState.init();
  AppState.applyTheme();
  updateCartBadge();

  function render(){
    const state = AppState.get();
    const q = AppState.parseQuery();
    const hotelId = q.hotel || state.cart.hotelId;
    const table = q.table || state.cart.table || "01";
    const hotel = AppState.getHotel(hotelId);

    if(document.getElementById('hotelName')) document.getElementById('hotelName').textContent = hotel.name || "Hotel";
    if(document.getElementById('tableBadge')) document.getElementById('tableBadge').textContent = `Table ${table}`;
    if(document.getElementById('addrBadge')) document.getElementById('addrBadge').textContent = hotel.address ? `📍 ${hotel.address}` : "";

    const cover = document.getElementById('cover');
    const hero = hotel.hero || "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1800&q=80";
    if(cover) cover.style.backgroundImage = `url('${hero}')`;

    const link = `menu.html?hotel=${encodeURIComponent(hotel.id)}&table=${encodeURIComponent(table)}`;
    const startBtn = document.getElementById('startBtn');
    const openMenuBtn = document.getElementById('openMenuBtn');
    if(startBtn) startBtn.href = link;
    if(openMenuBtn) openMenuBtn.href = link;

    // Highlights (optional)
    const highlights = document.getElementById('highlights');
    if(highlights){
      const best = (hotel.menu||[]).filter(m => m.best).slice(0,4);
      highlights.innerHTML = best.map(it=>`
        <a class="card white" href="${link}" style="overflow:hidden; text-decoration:none">
          <div style="height:130px; background:url('${it.img}') center/cover"></div>
          <div style="padding:12px">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px">
              <div style="font-weight:800">${escapeHtml(it.name)}</div>
              <div class="badge" style="background:rgba(0,0,0,.04); color:#111; border-color:rgba(0,0,0,.10)">${AppState.currency(it.price)}</div>
            </div>
            <div style="color:#475467; font-size:13px; margin-top:6px; line-height:1.4">Chef recommended bestseller — fresh & tasty.</div>
          </div>
        </a>
      `).join("");
    }
  }

  render();
  window.addEventListener("qrhub:state", render);
})();
