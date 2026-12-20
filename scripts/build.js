/**
 * uKa303 サイト生成スクリプト
 * ------------------------------------------------------------
 * data/ の JSON と src/ のページを組み合わせて、公開用のサイトを public/ に作ります。
 * Vercel では公開のたびに自動で実行されます（vercel.json の buildCommand）。
 * 手元で確認するとき：  node scripts/build.js
 *
 * ※ ふだんの更新でこのファイルを触る必要はありません。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'public');
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const site = readJSON('site.json');
const menu = readJSON('menu.json');
const news = readJSON('news.json');
const column = readJSON('column.json');
const faq = readJSON('faq.json');
const shop = readJSON('shop.json');

const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
news.items.sort(byDate);
column.items.sort(byDate);

const BASE = site.domain.replace(/\/$/, '');
// 表示用の店名「uKa303」（読み方は店舗情報の「読み方」と検索エンジン向けの情報に入ります）
const DISPLAY_NAME = site.name;
// CSS・JSを更新したとき、ブラウザに古いものが残らないようにする目印
const crypto = require('crypto');
const ver = (f) => crypto.createHash('md5').update(fs.readFileSync(path.join(SRC, f))).digest('hex').slice(0, 8);
const CSS_V = ver('css/style.css'), JS_V = ver('js/main.js');

/* ---------- 小さな道具 ---------- */
const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
const yen = (p) => (typeof p === 'number' ? `¥${p.toLocaleString('ja-JP')}` : esc(p));
const dateDot = (d) => d.replace(/-/g, '.');
const ARROW = '<svg class="ic-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const BOTTLE = '<svg class="logo-bottle" viewBox="0 0 12 40" aria-hidden="true"><path d="M4.2 0h3.6v2.6h-.4v7.2c0 1.6 3.6 3 3.6 7.2V38a2 2 0 0 1-2 2H2.9a2 2 0 0 1-2-2V17c0-4.2 3.6-5.6 3.6-7.2V2.6h-.3z" fill="currentColor"/></svg>';
// ロゴ画像は src/img/logo-white.png（白）。同じ名前で上書きすれば差し替えられます。
const logo = (root) => `<a class="logo" href="${root}"><img src="${root}assets/img/logo-white.png" alt="${esc(DISPLAY_NAME)}" width="101" height="34"></a>`;

/* ---------- ページ一覧（メニュー・フッター・サイトマップ共通） ---------- */
const NAV = [
  ['', 'ホーム'], ['kodawari/', 'こだわり'], ['menu/', 'メニュー'], ['shop/', 'オンラインショップ'],
  ['faq/', 'よくあるご質問'], ['news/', 'お知らせ'], ['column/', 'コラム'],
  ['lunch/', 'ランチ'], ['dinner/', 'ディナー'], ['wine/', 'ワイン'], ['anniversary/', '記念日・デート'],
  ['recruit/', '採用情報'], ['access/', '店舗情報・アクセス'], ['contact/', 'お問い合わせ'],
  ['privacy/', 'プライバシーポリシー'], ['sitemap/', 'サイトマップ'],
];
// メニューとフッターに出さないページ（ページ自体とサイトマップには残ります）
const NAV_HIDDEN = ['lunch/', 'dinner/', 'wine/', 'anniversary/'];
const navList = (root, cls) => `<ul class="${cls}">${NAV.filter(([href]) => !NAV_HIDDEN.includes(href)).map(([href, label]) =>
  `<li><a href="${root}${href}">${label}${ARROW}</a></li>`).join('')}</ul>`;

/* ---------- 部品（{{include:名前}} で呼び出し） ---------- */
const img = (root, file, alt, cls = '') =>
  file ? `<img src="${root}assets/img/${esc(file)}" alt="${esc(alt)}" loading="lazy" decoding="async"${cls ? ` class="${cls}"` : ''}>` : '';

const newsRows = (root, items) => `<ul class="list-news">${items.map((n) => `
  <li><a href="${root}news/${n.id}/"><time datetime="${n.date}">${dateDot(n.date)}</time><span class="t">${esc(n.title)}</span>${ARROW}</a></li>`).join('')}</ul>`;

const columnRows = (root, items) => `<ul class="list-column">${items.map((c) => `
  <li><a href="${root}column/${c.id}/"><time datetime="${c.date}">${dateDot(c.date)}</time><span class="t">${esc(c.title)}</span></a></li>`).join('')}</ul>`;

const columnCards = (root, items) => `<ul class="cards-column">${items.map((c) => `
  <li><a href="${root}column/${c.id}/">
  <div class="body"><time datetime="${c.date}">${dateDot(c.date)}</time><p class="t">${esc(c.title)}</p>
  <p class="tags">${(c.tags || []).map((t) => `<span>#${esc(t)}</span>`).join('')}</p></div></a></li>`).join('')}</ul>`;

const faqItems = (items) => `<div class="faq">${items.map((f) => `
  <details class="faq-item"><summary><span class="q">Q</span><span class="qt">${esc(f.q)}</span><span class="pm" aria-hidden="true"></span></summary>
  <div class="faq-a"><span class="a">A</span><p>${nl2br(f.a)}</p></div></details>`).join('')}</div>`;

const faqAll = () => {
  const cats = [...new Set(faq.items.map((f) => f.category))];
  return cats.map((c) => `<h2 class="h-line">${esc(c)}</h2>${faqItems(faq.items.filter((f) => f.category === c))}`).join('');
};

const menuItem = (root, m) => {
  if (m.heading) return `<li class="menu-sub">${esc(m.heading)}</li>`;
  const price = Array.isArray(m.prices)
    ? m.prices.map(([label, p]) => `<span class="mi-p"><small>${esc(label)}</small>${yen(p)}</span>`).join('')
    : (m.price === '' || m.price === undefined ? '' : m.price === 0 && m.note ? '' : yen(m.price));
  return `<li class="menu-item${m.image ? ' has-img' : ''}">
  ${m.image ? `<div class="mi-img">${img(root, m.image, m.name)}</div>` : ''}
  <div class="mi-body">${m.badge ? `<span class="mi-badge">${esc(m.badge)}</span>` : ''}<div class="mi-head${Array.isArray(m.prices) ? ' multi' : ''}"><h3>${esc(m.name)}</h3>
  <p class="mi-price">${price}${m.note ? `<small>${esc(m.note)}</small>` : ''}</p></div>
  ${m.desc ? `<p class="mi-desc">${esc(m.desc)}</p>` : ''}</div></li>`;
};

const menuCategory = (root, id, withHead = true) => {
  const c = menu.categories.find((x) => x.id === id);
  if (!c) return '';
  return `<section class="menu-cat" id="${c.id}">${withHead ? `<h2 class="h-line">${esc(c.title)}<small>${esc(c.subtitle)}</small></h2>` : ''}
  <ul class="menu-list">${c.items.map((m) => menuItem(root, m)).join('')}</ul>
  ${c.note ? `<p class="note">※ ${esc(c.note)}</p>` : ''}</section>`;
};
const menuAll = (root) => `<nav class="menu-tabs" aria-label="メニューの種類">${menu.categories.map((c) =>
  `<a href="#${c.id}">${esc(c.title.replace(/（.*）/, '').replace(/・.*/, ''))}</a>`).join('')}</nav>${menu.categories.map((c) => menuCategory(root, c.id)).join('')}
  <p class="note">※ 価格は税込です。仕入れにより内容が変わる場合がございます。</p>`;

const hoursList = () => `<dl class="hours">${site.hours.map((h) =>
  `<div><dt>${esc(h.label)}</dt><dd>${esc(h.time)}<small>（${esc(h.lo)}）</small></dd></div>`).join('')}</dl>`;

const fullAddress = () => `〒${site.postalCode} ${site.prefecture}${site.city}${site.street}`;
const storeTable = () => `<table class="tbl"><tbody>
  <tr><th>店名</th><td>${esc(DISPLAY_NAME)}</td></tr>
  ${site.nameHiragana ? `<tr><th>読み方</th><td>${esc(site.nameHiragana)}（${esc(site.nameKana)}）</td></tr>` : ''}
  <tr><th>住所</th><td>${esc(fullAddress())}</td></tr>
  <tr><th>アクセス</th><td>${esc(site.access)}</td></tr>
  <tr><th>電話番号</th><td><a href="tel:${site.tel.replace(/-/g, '')}">${esc(site.tel)}</a></td></tr>
  <tr><th>営業時間</th><td>${site.hours.map((h) => `${esc(h.label)} ${esc(h.time)}（${esc(h.lo)}）`).join('<br>')}</td></tr>
  <tr><th>定休日</th><td>${esc(site.holiday)}</td></tr>
  <tr><th>席数</th><td>${esc(site.seats)}<br>${esc(site.charter)}</td></tr>
  <tr><th>禁煙・喫煙</th><td>${esc(site.smoking)}</td></tr>
  <tr><th>お子様連れ</th><td>${esc(site.kids)}</td></tr>
  <tr><th>お支払い</th><td>${esc(site.payment)}</td></tr>
  <tr><th>チャージ</th><td>${esc(site.charge)}</td></tr>
  <tr><th>駐車場</th><td>${esc(site.parking)}</td></tr>
</tbody></table>`;

const mapEmbed = () => `<div class="map"><iframe title="${esc(site.name)}の地図" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
  src="https://maps.google.com/maps?q=${encodeURIComponent(site.prefecture + site.city + site.street.replace(/ .*$/, ''))}&z=17&output=embed"></iframe></div>
  ${site.googleMapUrl ? `<p class="center map-btn"><a class="btn btn-main" href="${esc(site.googleMapUrl)}" target="_blank" rel="noopener">Googleマップで見る${ARROW}</a></p>` : ''}`;

const reserveBox = () => `<div class="reserve-box">
  <a class="btn btn-tel" href="tel:${site.tel.replace(/-/g, '')}"><span class="lbl">お電話で予約</span><span class="num">${esc(site.tel)}</span></a>
  <a class="btn btn-web" href="${esc(site.reserveUrl)}" target="_blank" rel="noopener">${esc(site.reserveLabel)}${ARROW}</a>
  <p class="note">受付時間：営業時間内（${esc(site.holiday)}定休）</p></div>`;

const shopItems = (root) => `<ul class="cards">${shop.items.map((s) => `<li class="card">
  <div class="card-img">${img(root, s.image, s.name)}${s.status ? `<span class="badge">${esc(s.status)}</span>` : ''}</div>
  <div class="card-body"><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p>${s.price !== '' ? `<p class="price">${yen(s.price)}</p>` : ''}</div></li>`).join('')}</ul>
  ${shop.takeoutNote ? `<p class="note">※ ${esc(shop.takeoutNote)}</p>` : ''}
  ${shop.shopUrl ? `<p class="center"><a class="btn btn-main" href="${esc(shop.shopUrl)}" target="_blank" rel="noopener">${esc(shop.shopButtonLabel)}${ARROW}</a></p>` : ''}`;

const contactForm = () => site.formEndpoint ? `<form class="form" action="${esc(site.formEndpoint)}" method="POST">
  <label>お名前<span class="req">必須</span><input type="text" name="name" required autocomplete="name"></label>
  <label>メールアドレス<span class="req">必須</span><input type="email" name="email" required autocomplete="email"></label>
  <label>電話番号<input type="tel" name="tel" autocomplete="tel"></label>
  <label>お問い合わせの種類<select name="type"><option>ご予約・貸切について</option><option>お料理・アレルギーについて</option><option>採用について</option><option>取材・その他</option></select></label>
  <label>お問い合わせ内容<span class="req">必須</span><textarea name="message" rows="6" required></textarea></label>
  <label class="check"><input type="checkbox" required> <span><a href="../privacy/">プライバシーポリシー</a>に同意する</span></label>
  <button class="btn btn-main" type="submit">送信する${ARROW}</button></form>`
  : `<div class="notice"><p>メールでのお問い合わせは受け付けておりません。<br>お問い合わせは、お電話${site.instagram ? 'またはInstagramのDM' : ''}にてお願いいたします。</p>
  <a class="btn btn-tel" href="tel:${site.tel.replace(/-/g, '')}"><span class="lbl">お電話でのお問い合わせ</span><span class="num">${esc(site.tel)}</span></a>
  ${site.instagram ? `<a class="btn btn-web" href="${esc(site.instagram)}" target="_blank" rel="noopener">InstagramのDMでお問い合わせ${ARROW}</a>` : ''}</div>`;

const columnByTag = (root, tag) => {
  const list = column.items.filter((c) => (c.tags || []).includes(tag)).slice(0, 3);
  return list.length ? columnCards(root, list) : '';
};

const sitemapList = (root) => `<ul class="sitemap">${NAV.map(([href, label]) => {
  let sub = '';
  if (href === 'news/') sub = `<ul>${news.items.map((n) => `<li><a href="${root}news/${n.id}/">${esc(n.title)}</a></li>`).join('')}</ul>`;
  if (href === 'column/') sub = `<ul>${column.items.map((c) => `<li><a href="${root}column/${c.id}/">${esc(c.title)}</a></li>`).join('')}</ul>`;
  return `<li><a href="${root}${href}">${label}</a>${sub}</li>`;
}).join('')}</ul>`;

const INCLUDES = {
  'news-latest': (r) => newsRows(r, news.items.slice(0, 4)),
  'news-list': (r) => newsRows(r, news.items),
  'column-latest': (r) => columnRows(r, column.items.slice(0, 5)),
  'column-list': (r) => columnCards(r, column.items),
  'faq-top': () => faqItems(faq.items.filter((f) => f.top).slice(0, 4)),
  'faq-all': () => faqAll(),
  'menu-all': (r) => menuAll(r),
  'hours': () => hoursList(),
  'store-table': () => storeTable(),
  'map': () => mapEmbed(),
  'reserve': () => reserveBox(),
  'shop-items': (r) => shopItems(r),
  'contact-form': () => contactForm(),
  'sitemap': (r) => sitemapList(r),
};

/* ---------- 構造化データ（JSON-LD） ---------- */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const restaurantLD = () => ({
  '@context': 'https://schema.org',
  '@type': 'Restaurant',
  '@id': `${BASE}/#restaurant`,
  name: site.name,
  alternateName: site.searchNames || [],
  description: site.concept,
  url: `${BASE}/`,
  telephone: site.tel,
  image: [`${BASE}/assets/img/exterior.jpg`, `${BASE}/assets/img/counter-wide.jpg`, `${BASE}/assets/img/dish-ayu.jpg`],
  address: {
    '@type': 'PostalAddress', postalCode: site.postalCode, addressRegion: site.prefecture,
    addressLocality: site.city, streetAddress: site.street, addressCountry: 'JP',
  },
  ...(site.latitude && site.longitude ? { geo: { '@type': 'GeoCoordinates', latitude: site.latitude, longitude: site.longitude } } : {}),
  openingHoursSpecification: site.hours.map((h) => {
    const [opens, closes] = h.time.split(/[–-]/).map((s) => s.trim());
    return { '@type': 'OpeningHoursSpecification', dayOfWeek: DAYS, opens, closes };
  }),
  servesCuisine: site.servesCuisine,
  priceRange: site.priceRange,
  acceptsReservations: site.reserveUrl || 'True',
  menu: `${BASE}/menu/`,
  ...(site.googleMapUrl ? { hasMap: site.googleMapUrl } : {}),
  sameAs: [site.googleMapUrl, site.instagram].filter(Boolean),
});
const breadcrumbLD = (crumbs) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${BASE}/${p}` })),
});
const ldScript = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

/* ---------- ページの外枠 ---------- */
function layout({ urlPath, title, description, body, ogImage, crumbs, extraLD = [], bodyClass = '' }) {
  const depth = urlPath.split('/').filter(Boolean).length;
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const fullTitle = urlPath === '' ? title : `${title}｜${DISPLAY_NAME}`;
  const canonical = `${BASE}/${urlPath}`;
  const og = `${BASE}/assets/img/${ogImage || 'counter-wide.jpg'}`;
  const crumbHtml = crumbs && crumbs.length > 1 ? `<nav class="crumbs" aria-label="パンくずリスト"><ol>${crumbs.map(([n, p], i) =>
    i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${root}${p}">${esc(n)}</a></li>`).join('')}</ol></nav>` : '';
  const websiteLD = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${BASE}/#website`, name: site.name, alternateName: site.searchNames || [], url: `${BASE}/` };
  const lds = [restaurantLD(), ...(urlPath === '' ? [websiteLD] : []), ...(crumbs && crumbs.length > 1 ? [breadcrumbLD(crumbs)] : []), ...extraLD];

  body = body.replace(/\{\{root\}\}/g, root);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${urlPath === '' ? 'website' : 'article'}">
<meta property="og:site_name" content="${esc(DISPLAY_NAME)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#212B43">
<link rel="icon" href="${root}assets/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,500&family=Noto+Sans+JP:wght@400;500&family=Shippori+Mincho:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/css/style.css?v=${CSS_V}">
${lds.map(ldScript).join('\n')}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">本文へスキップ</a>
<header class="site-header">
  ${logo(root)}
  <button class="burger" type="button" aria-label="メニューを開く" aria-expanded="false" aria-controls="drawer"><span></span><span></span><span></span></button>
</header>

<div class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer-inner">
    <p class="drawer-title">MENU</p>
    ${navList(root, 'nav-grid')}
    <div class="drawer-info">${hoursList()}<p>定休日：${esc(site.holiday)}</p><p><a href="tel:${site.tel.replace(/-/g, '')}">TEL ${esc(site.tel)}</a></p></div>
  </div>
</div>

<main id="main">
${crumbHtml}
${body}
</main>

<footer class="site-footer">
  <div class="foot-cta">
    <a class="foot-btn" href="${root}contact/#reserve" data-reserve><span class="en">Reservation</span><span class="ja">予約する</span>${ARROW}</a>
    <a class="foot-btn" href="${root}contact/"><span class="en">Contact</span><span class="ja">お問い合わせ</span>${ARROW}</a>
  </div>
  <nav aria-label="フッターメニュー">${navList(root, 'nav-grid')}</nav>
  <div class="foot-brand">
    ${logo(root)}
    <p class="foot-addr">${esc(DISPLAY_NAME)}｜名古屋・東別院 フレンチの技法で仕立てる定食とワインのお店<br>${esc(fullAddress())}<br>TEL ${esc(site.tel)}／${esc(site.holiday)}定休</p>
    <p class="copy"><small>&copy; ${esc(site.copyrightYear)} ${esc(site.name)}</small></p>
  </div>
</footer>

<nav class="fixed-cta" aria-label="予約・お問い合わせ">
  <a href="${root}contact/#reserve" data-reserve class="fc-reserve"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.5"/></svg>予約</a>
  <a href="${root}contact/" class="fc-contact"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>お問い合わせ</a>
</nav>

<div class="sheet" id="reserve-sheet" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
  <div class="sheet-bg" data-close></div>
  <div class="sheet-panel">
    <button class="sheet-close" type="button" data-close aria-label="閉じる"></button>
    <p class="sheet-title" id="sheet-title">ご予約</p>
    ${reserveBox()}
  </div>
</div>

<script src="${root}assets/js/main.js?v=${JS_V}" defer></script>
</body>
</html>
`;
}

/* ---------- ページの読み込み ---------- */
function parsePage(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^\s*<!--([\s\S]*?)-->/);
  const meta = {};
  if (m) m[1].split('\n').forEach((line) => {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  });
  return { meta, body: m ? raw.slice(m[0].length) : raw };
}

function fill(body, root) {
  return body
    .replace(/\{\{include:([\w-]+)(?::([^}]+))?\}\}/g, (_, name, arg) => {
      if (name === 'menu') return menuCategory(root, arg, false);
      if (name === 'column-tag') return columnByTag(root, arg);
      if (!INCLUDES[name]) throw new Error(`不明な部品: ${name}`);
      return INCLUDES[name](root);
    })
    .replace(/\{\{site\.(\w+)\}\}/g, (_, k) => nl2br(site[k] ?? ''))
    .replace(/\{\{shop\.(\w+)\}\}/g, (_, k) => nl2br(shop[k] ?? ''))
    .replace(/\{\{tel-link\}\}/g, `tel:${site.tel.replace(/-/g, '')}`)
    .replace(/\{\{address\}\}/g, esc(fullAddress()));
}

function write(urlPath, html) {
  const dir = path.join(OUT, urlPath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) {
    const s = path.join(from, f), d = path.join(to, f);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

/* ---------- 生成 ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(SRC, 'img'), path.join(OUT, 'assets/img'));
copyDir(path.join(SRC, 'css'), path.join(OUT, 'assets/css'));
copyDir(path.join(SRC, 'js'), path.join(OUT, 'assets/js'));

const urls = [];
const pagesDir = path.join(SRC, 'pages');
for (const f of fs.readdirSync(pagesDir).filter((x) => x.endsWith('.html'))) {
  const slug = f.replace(/\.html$/, '');
  const urlPath = slug === 'index' ? '' : `${slug}/`;
  const { meta, body } = parsePage(path.join(pagesDir, f));
  const depth = urlPath ? 1 : 0;
  const root = depth ? '../' : './';
  const crumbs = urlPath ? [['ホーム', ''], [meta.name || meta.title, urlPath]] : null;
  const extraLD = [];
  if (slug === 'faq') extraLD.push({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.items.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
  });
  write(urlPath, layout({
    urlPath, title: meta.title, description: meta.description, ogImage: meta.image,
    body: fill(body, root), crumbs, extraLD, bodyClass: `page-${slug}`,
  }));
  if (slug !== '404') urls.push(urlPath);
}

/* お知らせ詳細 */
news.items.forEach((n, i) => {
  const urlPath = `news/${n.id}/`;
  const prev = news.items[i + 1], next = news.items[i - 1];
  const body = `<article class="article">
  <header class="article-head"><time datetime="${n.date}">${dateDot(n.date)}</time><h1>${esc(n.title)}</h1></header>
  ${n.image ? `<figure class="article-img">${img('{{root}}', n.image, n.title)}</figure>` : ''}
  <div class="article-body">${n.body.map((p) => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('')}</div>
  <nav class="pager">${prev ? `<a class="prev" href="{{root}}news/${prev.id}/">前の記事</a>` : '<span></span>'}
  <a class="to-list" href="{{root}}news/">一覧へ</a>${next ? `<a class="next" href="{{root}}news/${next.id}/">次の記事</a>` : '<span></span>'}</nav>
</article>`;
  write(urlPath, layout({
    urlPath, title: n.title, description: n.description || n.body[0], ogImage: n.image, body,
    crumbs: [['ホーム', ''], ['お知らせ', 'news/'], [n.title, urlPath]], bodyClass: 'page-news-detail',
  }));
  urls.push(urlPath);
});

/* コラム詳細 */
column.items.forEach((c) => {
  const urlPath = `column/${c.id}/`;
  let related = (c.related || []).map((id) => column.items.find((x) => x.id === id)).filter(Boolean);
  if (!related.length) related = column.items.filter((x) => x.id !== c.id && (x.tags || []).some((t) => (c.tags || []).includes(t)));
  if (!related.length) related = column.items.filter((x) => x.id !== c.id);
  related = related.slice(0, 3);
  const body = `<article class="article">
  <header class="article-head"><time datetime="${c.date}">${dateDot(c.date)}</time><h1>${esc(c.title)}</h1>
  <p class="tags">${(c.tags || []).map((t) => `<span>#${esc(t)}</span>`).join('')}</p></header>
  <div class="article-body">${c.body.map((p) => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`).join('')}</div>
  <aside class="article-cta">
    <p class="h">uKa303でお待ちしております</p>
    <p>フレンチの技法を使った定食とワインの、大人の隠れ家ダイニング。<br>地下鉄名城線「東別院」駅から徒歩1分です。</p>
    ${reserveBox()}
  </aside>
  <section class="related"><h2 class="h-line">関連記事</h2>${columnCards('{{root}}', related)}</section>
  <p class="center"><a class="btn btn-ghost" href="{{root}}column/">コラム一覧へ${ARROW}</a></p>
</article>`;
  write(urlPath, layout({
    urlPath, title: c.title, description: c.description, ogImage: c.image, body,
    crumbs: [['ホーム', ''], ['コラム', 'column/'], [c.title, urlPath]], bodyClass: 'page-column-detail',
    extraLD: [{
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: c.title, description: c.description,
      datePublished: c.date, image: c.image ? `${BASE}/assets/img/${c.image}` : undefined,
      author: { '@type': 'Organization', name: site.name }, publisher: { '@type': 'Organization', name: site.name },
      mainEntityOfPage: `${BASE}/${urlPath}`,
    }],
  }));
  urls.push(urlPath);
});

/* 404 ページ（Vercel が自動で使います） */
const p404 = path.join(OUT, '404', 'index.html');
if (fs.existsSync(p404)) {
  fs.writeFileSync(path.join(OUT, '404.html'), fs.readFileSync(p404, 'utf8').replace(/(href|src)="\.\.\//g, '$1="/'));
  fs.rmSync(path.join(OUT, '404'), { recursive: true });
}

/* sitemap.xml / robots.txt */
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${BASE}/${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);

console.log(`✔ ${urls.length} ページを public/ に作成しました`);
