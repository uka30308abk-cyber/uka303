/* uKa303 main.js — メニューの開閉・予約シート・スクロール表示 */
(function () {
  var body = document.body;

  /* ハンバーガーメニュー */
  var burger = document.querySelector('.burger');
  var drawer = document.getElementById('drawer');
  function setDrawer(open) {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', !open);
    body.classList.toggle('is-locked', open);
  }
  if (burger && drawer) {
    burger.addEventListener('click', function () { setDrawer(!drawer.classList.contains('is-open')); });
    drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setDrawer(false); });
  }

  /* 予約シート（「予約」ボタンで電話・予約ページを選べる） */
  var sheet = document.getElementById('reserve-sheet');
  function setSheet(open) {
    if (!sheet) return;
    sheet.classList.toggle('is-open', open);
    sheet.setAttribute('aria-hidden', !open);
    body.classList.toggle('is-locked', open);
    if (open) { var f = sheet.querySelector('a'); if (f) f.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-reserve]');
    if (t && sheet) { e.preventDefault(); if (drawer) setDrawer(false); setSheet(true); return; }
    if (e.target.closest('[data-close]')) setSheet(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { setSheet(false); if (drawer && drawer.classList.contains('is-open')) setDrawer(false); }
  });

  /* スクロールでふわっと表示 */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
