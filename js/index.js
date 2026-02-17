(async()=>{
  await AppState.init();
AppState.applyTheme();
updateCartBadge();
mountNav("home");

})();
