function $(sel, root=document){ return root.querySelector(sel); }
function escapeHtml(str){
  return String(str)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');
}
function $$(sel, root=document){ return Array.from(root.querySelectorAll(sel)); }

function updateCartBadge(){
  try{
    const el = document.getElementById('cartCount');
    if(!el) return;
    const state = (typeof AppState !== 'undefined') ? AppState.get() : null;
    const count = state?.cart?.items?.reduce((a,i)=>a+Number(i.qty||1),0) || 0;
    el.textContent = String(count);
    el.style.display = count > 0 ? 'grid' : 'none';
  }catch{}
}

function showToast(msg){
  const t = $("#toast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(()=> t.classList.remove("show"), 2200);
}

function formatTime(ms){
  const d = new Date(ms);
  const hh = d.getHours().toString().padStart(2,"0");
  const mm = d.getMinutes().toString().padStart(2,"0");
  return `${hh}:${mm}`;
}

function statusLabel(s){
  return ({
    "NEW":"Placed",
    "PREPARING":"Preparing",
    "READY":"Ready",
    "DELIVERED":"Delivered",
    "CANCELLED":"Cancelled",
  })[s] || s;
}
