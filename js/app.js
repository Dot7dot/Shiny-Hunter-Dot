import { DEX } from './dex.js';
import { genLabel } from './games.js';
import * as S from './store.js';
import { $, $$, esc, pad, fmt, layer, closeAllLayers, closeTopLayer, hasLayer, toast, confirmBox, promptNumber } from './ui.js';

// ───────── 基本資料 ─────────
const GENS = [
  { n: 1, region: '關都', from: 1, to: 151 },
  { n: 2, region: '城都', from: 152, to: 251 },
  { n: 3, region: '豐緣', from: 252, to: 386 },
  { n: 4, region: '神奧', from: 387, to: 493 },
  { n: 5, region: '合眾', from: 494, to: 649 },
  { n: 6, region: '卡洛斯', from: 650, to: 721 },
  { n: 7, region: '阿羅拉', from: 722, to: 809 },
  { n: 8, region: '伽勒爾', from: 810, to: 905 },
  { n: 9, region: '帕底亞', from: 906, to: 1025 },
];
const GEN_ZH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SPRITE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
const sprite = (id) => `${SPRITE}${id}.png`;
const shinySprite = (id) => `${SPRITE}shiny/${id}.png`;
const artwork = (id) => `${SPRITE}other/official-artwork/shiny/${id}.png`;
const nameOf = (id) => DEX[id - 1][0];
const dateStr = (t) => (t ? new Date(t).toLocaleDateString('zh-TW', { year: 'numeric', month: 'numeric', day: 'numeric' }) : '—');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = () => navigator.vibrate?.(8);

// 圖片載入失敗時隱藏圖片（旁邊的編號文字還在）
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);

S.load();
const game = () => S.getGame(S.currentGameId());

// ───────── 首頁：格子 ─────────
let builtFor = '';
function buildGrid() {
  const g = game();
  builtFor = g.id;
  const gens = GENS.filter((x) => x.from <= g.maxDex);
  $('#genNav').innerHTML = gens.map((x) => `<button class="chip" data-gen="${x.n}">${GEN_ZH[x.n]}<small> ${x.region}</small></button>`).join('')
    + '<button class="chip sep" id="activeOnly" aria-pressed="false">只看進行中</button>';
  $('#grid').innerHTML = gens.map((x) => {
    const to = Math.min(x.to, g.maxDex);
    let tiles = '';
    for (let id = x.from; id <= to; id++) {
      tiles += `<a class="tile" href="#/hunt/${g.id}/${id}" data-id="${id}">
        <img src="${sprite(id)}" alt="" loading="lazy" decoding="async" width="76" height="76">
        <span class="no">#${pad(id)}</span><span class="nm">${esc(nameOf(id))}</span></a>`;
    }
    return `<section class="gen" id="gen${x.n}" data-gen="${x.n}">
      <h2 class="gen-head">第${GEN_ZH[x.n]}世代 <small>${x.region} · #${pad(x.from)}–#${pad(to)}</small></h2>
      <div class="tiles">${tiles}</div></section>`;
  }).join('');
  activeOnly = false;
  refreshTiles();
  applyFilter();
}
function renderGameBtn() {
  $('#gameBtn').innerHTML = `目前版本：<b>${esc(game().zh)}</b> ▾`;
}
// 依目前版本的紀錄更新每個格子的次數與 ✨
function refreshTiles() {
  const by = new Map(S.huntsOf(game().id).map((h) => [h.dex, h]));
  for (const t of $$('.tile')) {
    const id = +t.dataset.id;
    const h = by.get(id);
    const n = h?.count || 0, found = !!h?.finds.length;
    const sig = `${n}|${found ? 1 : 0}`;
    if (t.dataset.sig === sig) continue;
    t.dataset.sig = sig;
    t.classList.toggle('has', found);
    t.classList.toggle('active', n > 0);
    t.querySelector('.cnt')?.remove();
    t.querySelector('.star')?.remove();
    if (n > 0) t.insertAdjacentHTML('beforeend', `<span class="cnt">${fmt(n)}</span>`);
    if (found) t.insertAdjacentHTML('beforeend', '<span class="star" aria-label="已抓到色違">✨</span>');
    const img = t.querySelector('img');
    const want = found ? shinySprite(id) : sprite(id);
    if (img.getAttribute('src') !== want) { img.classList.remove('broken'); img.src = want; }
  }
}

// ───────── 搜尋與篩選 ─────────
const kata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const searchIndex = DEX.map(([zh, en, ja, hans]) => `${zh}|${en.toLowerCase()}|${ja}|${hans}`);
let activeOnly = false;
function matches(q) {
  if (!q) return null;
  const num = q.replace(/^#|^no\.?/i, '');
  const out = new Set();
  if (/^\d+$/.test(num)) {
    const n = String(parseInt(num, 10));
    for (let i = 1; i <= DEX.length; i++) if (String(i).includes(n)) out.add(i);
    return out;
  }
  const k = kata(q.toLowerCase());
  searchIndex.forEach((s, i) => { if (s.includes(k)) out.add(i + 1); });
  return out;
}
function applyFilter() {
  const q = $('#q').value.trim();
  $('#qClear').hidden = !q;
  const set = matches(q);
  let shown = 0;
  for (const sec of $$('.gen')) {
    let n = 0;
    for (const t of sec.querySelectorAll('.tile')) {
      const ok = (!set || set.has(+t.dataset.id)) && (!activeOnly || t.classList.contains('active'));
      t.hidden = !ok;
      if (ok) n++;
    }
    sec.hidden = n === 0;
    shown += n;
  }
  const nr = $('#noResult');
  nr.hidden = shown > 0;
  if (!shown) nr.textContent = q ? `找不到「${q}」，試試編號、中文、英文或日文名稱。` : '這個版本還沒有進行中的計數，點一隻寶可夢開始吧！';
  $('#activeOnly')?.setAttribute('aria-pressed', activeOnly);
  $('#activeOnly')?.classList.toggle('on', activeOnly);
}
$('#q').addEventListener('input', applyFilter);
$('#q').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const t = $$('.tile').find((x) => !x.hidden);
  if (t) { e.target.blur(); location.hash = t.getAttribute('href'); }
});
$('#qClear').onclick = () => { $('#q').value = ''; applyFilter(); $('#q').focus(); };
$('#genNav').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'activeOnly') { activeOnly = !activeOnly; applyFilter(); return; }
  if (b.dataset.gen) {
    $('#q').value = '';
    activeOnly = false;
    applyFilter();
    $(`#gen${b.dataset.gen}`)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }
});
new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', $('#top').offsetHeight + 8 + 'px')).observe($('#top'));

// ───────── 版本選擇 ─────────
function openPicker() {
  const cur = game().id;
  const groups = new Map();
  for (const g of S.allGames()) { if (!groups.has(g.gen)) groups.set(g.gen, []); groups.get(g.gen).push(g); }
  const order = [...groups.keys()].filter((k) => k !== 0 && k !== 99).sort((a, b) => a - b);
  if (groups.has(99)) order.push(99);
  const pill = (g) => {
    const t = S.gameStats(g.id).encounters;
    const b = `<button class="gm${g.id === cur ? ' on' : ''}" data-g="${g.id}" title="${esc(g.en)}">${esc(g.zh)}${t ? `<small>${fmt(t)}</small>` : ''}</button>`;
    return g.custom ? `<span class="gm-wrap">${b}<button class="gm-edit" data-edit="${g.id}" aria-label="編輯 ${esc(g.zh)}">✎</button></span>` : b;
  };
  const html = order.concat(groups.has(0) ? [0] : []).map((k) => `<div class="gm-group"><h4>${genLabel(k)}</h4><div class="gm-pills">${groups.get(k).map(pill).join('')}</div></div>`).join('');
  const el = layer(`<div class="sheet" role="dialog" aria-modal="true" aria-label="選擇版本">
    <h3 class="sheet-title">選擇版本</h3>${html}
    <button class="btn ghost gm-add" data-add>＋ 新增自訂版本</button></div>`);
  el.addEventListener('click', (e) => {
    const g = e.target.closest('[data-g]');
    const ed = e.target.closest('[data-edit]');
    if (g) {
      S.setCurrentGame(g.dataset.g);
      el.close();
      if (location.hash.startsWith('#/hunt') || location.hash === '#/stats') location.hash = '#/';
      afterGameChange();
    } else if (ed) openCustomEditor(S.getGame(ed.dataset.edit), el);
    else if (e.target.closest('[data-add]')) openCustomEditor(null, el);
  });
  el.querySelector('.gm.on')?.scrollIntoView({ block: 'center' });
}
function afterGameChange() {
  renderGameBtn();
  if (builtFor !== game().id) buildGrid(); else refreshTiles();
}
function openCustomEditor(g, picker) {
  const el = layer(`<form class="sheet" role="dialog" aria-modal="true">
    <h3 class="sheet-title">${g ? '編輯自訂版本' : '新增自訂版本'}</h3>
    <label class="field-label" for="cgName">版本名稱</label>
    <input class="field" id="cgName" maxlength="40" required placeholder="例如：ROM Hack、Pokémon HOME" value="${esc(g?.zh || '')}">
    <label class="field-label" for="cgOdds">色違機率的分母（4096 代表 1/4096，留空則不計算機率）</label>
    <input class="field" id="cgOdds" type="number" inputmode="numeric" min="1" step="1" placeholder="4096" value="${g ? (g.odds ?? '') : 4096}">
    <div class="row-btns">${g ? '<button type="button" class="btn ghost" data-del style="color:#e5214a">刪除</button>' : '<button type="button" class="btn ghost" data-close>取消</button>'}
      <button type="submit" class="btn primary">儲存</button></div></form>`);
  setTimeout(() => $('#cgName', el).focus(), 60);
  const reopen = () => { el.close(); picker.close(); openPicker(); afterGameChange(); };
  el.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const zh = $('#cgName', el).value.trim();
    if (!zh) return;
    const odds = Math.floor(Number($('#cgOdds', el).value)) || null;
    if (g) S.updateCustomGame(g.id, { zh, odds }); else S.addCustomGame(zh, odds);
    reopen();
  };
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`刪除「${g.zh}」會一併刪除這個版本的所有計數與色違紀錄，確定嗎？`, '刪除', true))) return;
    S.removeCustomGame(g.id);
    reopen();
  };
}
$('#gameBtn').onclick = openPicker;

// ───────── 首頁選單：備份 ─────────
$('#menuBtn').onclick = () => {
  const el = layer(`<div class="sheet" role="dialog" aria-modal="true">
    <h3 class="sheet-title">備份</h3>
    <div class="menu-list">
      <button class="btn ghost" data-do="export">匯出備份（下載 JSON 檔）</button>
      <button class="btn ghost" data-do="import">匯入備份（取代目前資料）</button>
    </div>
    <p class="menu-note">資料只存在這台裝置的瀏覽器裡，換手機或清除網站資料前請先匯出。</p></div>`);
  el.addEventListener('click', (e) => {
    const d = e.target.closest('[data-do]')?.dataset.do;
    if (d === 'export') { const n = S.exportBackup(); el.close(); toast(`已匯出 ${n}`); }
    if (d === 'import') { el.close(); $('#fileJson').value = ''; $('#fileJson').click(); }
  });
};
$('#fileJson').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    const r = await S.parseBackup(f);
    const ok = await confirmBox(`備份裡有 ${r.hunts} 筆計數、${r.finds} 隻色違、共遇到 ${fmt(r.encounters)} 次。匯入會取代這台裝置上目前的所有資料，確定嗎？`, '匯入', true);
    if (!ok) return;
    S.replaceData(r.next);
    renderGameBtn();
    buildGrid();
    route();
    toast('匯入完成');
  } catch (err) {
    toast('匯入失敗：' + err.message, { ms: 3500 });
  }
});
$('#statsBtn').onclick = () => { location.hash = '#/stats'; };

// ───────── 計數頁 ─────────
const HV = $('#huntView');
const cur = { game: '', dex: 0 };
const SVG_BACK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
const SVG_NEXT = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';

function showHunt(gameId, dex) {
  cur.game = gameId;
  cur.dex = dex;
  const g = S.getGame(gameId);
  HV.innerHTML = `<div class="view-in">
    <div class="bar">
      <button class="icon-btn" data-a="back" aria-label="返回">${SVG_BACK}</button>
      <div class="bar-mid">
        <button class="icon-btn" data-a="prev" aria-label="上一隻" ${dex <= 1 ? 'disabled' : ''}>${SVG_BACK}</button>
        <span>#${pad(dex)}</span>
        <button class="icon-btn" data-a="next" aria-label="下一隻" ${dex >= g.maxDex ? 'disabled' : ''}>${SVG_NEXT}</button>
      </div>
      <button class="icon-btn dots" data-a="menu" aria-label="更多"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg></button>
    </div>
    <div class="hero"><span class="ph">#${pad(dex)}</span><img src="${artwork(dex)}" alt="${esc(nameOf(dex))}（色違）" decoding="async"></div>
    <h2 class="hunt-name"><small>#${pad(dex)}</small>${esc(nameOf(dex))}</h2>
    <div class="hunt-game"><span>${esc(g.zh)}</span></div>
    <div class="cc chain" id="ccChain" data-kind="chain" role="button" tabindex="0" aria-label="連鎖 +1">
      <div class="cc-top"><span class="cc-lbl">連鎖<small>CHAIN</small></span>
        <span class="cc-tools"><button class="pill-sm edit" data-a="edit-chain" aria-label="手動修改連鎖">✎</button><button class="pill-sm" data-a="reset">Reset</button></span></div>
      <div class="cc-big num" id="vChain">0</div>
      <div class="cc-sub" id="vBest"></div>
    </div>
    <div class="cc total" id="ccTotal" data-kind="global" role="button" tabindex="0" aria-label="全域 +1">
      <div class="cc-top"><span class="cc-lbl">全域<small>TOTAL</small></span>
        <span class="cc-tools"><button class="pill-sm edit" data-a="edit-total" aria-label="手動修改全域">✎</button></span></div>
      <div class="cc-big num" id="vTotal">0</div>
      <div class="cc-sub">點一下 全域 +1</div>
    </div>
    <div class="act-row">
      <button class="btn undo" data-a="undo" id="bUndo">−1 復原</button>
      <button class="btn primary found" data-a="found">✨ 抓到了！</button>
    </div>
    <div class="stats" id="vStats"></div>
    <p class="prob" id="vProb"></p>
    <section class="finds" id="vFinds"></section>
  </div>`;
  HV.scrollTop = 0;
  updateHunt();
  renderFinds();
}
function updateHunt() {
  const h = S.getHunt(cur.game, cur.dex);
  const g = S.getGame(cur.game);
  const count = h?.count || 0, chain = h?.chain || 0;
  const set = (id, n) => { const el = $(id, HV); el.textContent = fmt(n); el.dataset.len = String(fmt(n).replace(/,/g, '').length); };
  set('#vChain', chain);
  set('#vTotal', count);
  $('#vBest', HV).textContent = `最高連鎖 ${fmt(h?.maxChain || 0)}`;
  $('#bUndo', HV).disabled = !S.canUndo(cur.game, cur.dex);
  $('#vStats', HV).innerHTML = `<span>今天 <b>${fmt(h?.days[S.dayKey()] || 0)}</b> 次</span><span>最高連鎖 <b>${fmt(h?.maxChain || 0)}</b></span><span>開始於 <b>${dateStr(h?.startedAt)}</b></span>`;
  $('#vProb', HV).innerHTML = g.noShiny ? '本作沒有色違'
    : g.odds ? (() => {
      const v = S.chanceOf(g.odds, count) * 100;
      const s = v === 0 ? '0' : v >= 99.95 ? '99.9' : v < 10 ? v.toFixed(1) : String(Math.round(v));
      return `以 1/${fmt(g.odds)} 計算，至今遇到色違的機率約 <b>${s}%</b>`;
    })() : '';
}
function renderFinds() {
  const h = S.getHunt(cur.game, cur.dex);
  const fs = h?.finds || [];
  $('#vFinds', HV).innerHTML = fs.length
    ? `<h3>已抓到 ${fs.length} 隻</h3>` + fs.map((f, i) => ({ f, i })).reverse().map(({ f, i }) => `<div class="find">
        <div class="fi"><b>✨ 第 ${i + 1} 隻</b> · ${dateStr(f.at)}<small>遇到 ${fmt(f.count)} 次 · 連鎖 ${fmt(f.chain)}</small></div>
        <button class="x" data-a="del-find" data-i="${i}" aria-label="刪除這筆紀錄">✕</button></div>`).join('')
    : '';
}

function doTap(kind, ev) {
  S.tap(cur.game, cur.dex, kind);
  buzz();
  updateHunt();
  const card = $(kind === 'chain' ? '#ccChain' : '#ccTotal', HV);
  card.classList.remove('bump');
  void card.offsetWidth;
  card.classList.add('bump');
  const r = card.getBoundingClientRect();
  const x = ev && ev.clientX ? ev.clientX - r.left : r.width / 2;
  const y = ev && ev.clientY ? ev.clientY - r.top : r.height / 2;
  const f = document.createElement('span');
  f.className = 'fl';
  f.textContent = kind === 'chain' ? '+1' : '全域 +1';
  f.style.left = x + 'px';
  f.style.top = y + 'px';
  card.append(f);
  setTimeout(() => f.remove(), 750);
}
function doUndo() {
  if (S.undo(cur.game, cur.dex)) { buzz(); updateHunt(); } else toast('沒有可以復原的動作');
}
function celebrate() {
  if (reduceMotion()) return;
  const box = document.createElement('div');
  box.className = 'celebrate';
  let h = '<div class="celebrate-msg">色違！</div>';
  for (let i = 0; i < 28; i++) {
    const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 190;
    h += `<i class="spark" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--s:${(0.8 + Math.random() * 1.4).toFixed(2)};animation-delay:${(Math.random() * 0.15).toFixed(2)}s"></i>`;
  }
  box.innerHTML = h;
  document.body.append(box);
  setTimeout(() => box.remove(), 1600);
}
async function editNumber(which) {
  const h = S.getHunt(cur.game, cur.dex);
  const isChain = which === 'chain';
  const n = await promptNumber(isChain ? '設定連鎖次數' : '設定全域次數', isChain ? h?.chain || 0 : h?.count || 0);
  if (n === null) return;
  if (isChain) S.setChain(cur.game, cur.dex, n); else S.setCount(cur.game, cur.dex, n);
  updateHunt();
}
function openHuntMenu() {
  const el = layer(`<div class="sheet" role="dialog" aria-modal="true">
    <h3 class="sheet-title">${esc(nameOf(cur.dex))} · ${esc(game().zh)}</h3>
    <div class="menu-list">
      <button class="btn ghost" data-do="reset">重設這個寶可夢的計數</button>
      <button class="btn ghost danger-t" data-do="delete">刪除紀錄</button>
    </div></div>`);
  el.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-do]')?.dataset.do;
    if (!d) return;
    el.close();
    if (d === 'reset') {
      if (!(await confirmBox('把這隻的全域、連鎖與最高連鎖都歸零？已抓到的色違紀錄會保留。', '重設', true))) return;
      S.resetHunt(cur.game, cur.dex);
      updateHunt();
      toast('已重設計數');
    } else if (!(await confirmBox('刪除這隻在這個版本的所有紀錄（包含已抓到的色違）？無法復原。', '刪除', true))) return;
    else {
      S.deleteHunt(cur.game, cur.dex);
      updateHunt();
      renderFinds();
      toast('已刪除紀錄');
    }
  });
}
function goBack() { if (navigated) history.back(); else location.hash = '#/'; }
function go(dex) { location.replace(`#/hunt/${cur.game}/${dex}`); }

HV.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a) {
    const b = e.target.closest('[data-a]');
    if (e.detail > 0) b.blur(); // 滑鼠或觸控點過就放開焦點，快捷鍵才不會被按鈕吃掉
    if (a === 'back') goBack();
    else if (a === 'prev') go(cur.dex - 1);
    else if (a === 'next') go(cur.dex + 1);
    else if (a === 'menu') openHuntMenu();
    else if (a === 'undo') doUndo();
    else if (a === 'edit-chain') editNumber('chain');
    else if (a === 'edit-total') editNumber('total');
    else if (a === 'reset') {
      const h = S.getHunt(cur.game, cur.dex);
      if (!h?.chain) return;
      const snap = S.resetChain(cur.game, cur.dex);
      updateHunt();
      toast('連鎖已歸零', { ms: 4000, action: { label: '復原', fn: () => { S.restoreChain(cur.game, cur.dex, snap); updateHunt(); } } });
    } else if (a === 'found') {
      const h = S.getHunt(cur.game, cur.dex);
      if (!(await confirmBox(`抓到色違${nameOf(cur.dex)}了嗎？這次遇到 ${fmt(h?.count || 0)} 次。確認後計數會歸零，開始下一輪。`, '✨ 抓到了！'))) return;
      S.markFound(cur.game, cur.dex);
      buzz();
      updateHunt();
      renderFinds();
      celebrate();
      toast('恭喜抓到色違！');
    } else if (a === 'del-find') {
      if (!(await confirmBox('刪除這筆色違紀錄？', '刪除', true))) return;
      S.deleteFind(cur.game, cur.dex, +b.dataset.i);
      renderFinds();
      updateHunt();
    }
    return;
  }
  if (lpFired) { lpFired = false; return; }
  const card = e.target.closest('.cc');
  if (card) doTap(card.dataset.kind, e);
});
// 按住數字約半秒 = 手動修改
let lpTimer = 0, lpFired = false, lpX = 0, lpY = 0;
HV.addEventListener('pointerdown', (e) => {
  const big = e.target.closest('.cc-big');
  if (!big) return;
  lpFired = false;
  lpX = e.clientX; lpY = e.clientY;
  lpTimer = setTimeout(() => { lpFired = true; buzz(); editNumber(big.closest('.cc').dataset.kind === 'chain' ? 'chain' : 'total'); }, 550);
});
HV.addEventListener('pointermove', (e) => { if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) { clearTimeout(lpTimer); lpTimer = 0; } });
['pointerup', 'pointercancel'].forEach((ev) => HV.addEventListener(ev, () => { clearTimeout(lpTimer); lpTimer = 0; }));
HV.addEventListener('contextmenu', (e) => { if (e.target.closest('.cc')) e.preventDefault(); });
// 左右滑動換上一隻／下一隻
let sw = null;
HV.addEventListener('touchstart', (e) => { sw = e.touches.length === 1 && !e.target.closest('.cc') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
HV.addEventListener('touchend', (e) => {
  if (!sw) return;
  const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (Date.now() - sw.t < 700 && Math.abs(dx) > 80 && Math.abs(dy) < 50) {
    const n = cur.dex + (dx < 0 ? 1 : -1);
    if (n >= 1 && n <= S.getGame(cur.game).maxDex) go(n);
  }
  sw = null;
});
// 桌機快捷鍵：空白鍵 = 連鎖 +1、Enter 或 G = 全域 +1、Backspace = 復原
document.addEventListener('keydown', (e) => {
  if (HV.hidden || hasLayer() || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
  if (e.key === ' ') { e.preventDefault(); doTap('chain'); }
  else if (e.key === 'Enter' || e.key === 'g' || e.key === 'G') { e.preventDefault(); doTap('global'); }
  else if (e.key === 'Backspace') { e.preventDefault(); doUndo(); }
});

// ───────── 資料庫頁 ─────────
const SV = $('#statsView');
const openGames = new Set();
function renderStats() {
  const t = S.totals();
  const rows = S.allGames().map((g) => ({ g, st: S.gameStats(g.id) })).filter((x) => x.st.hunts.length);
  const finds = S.allFinds();
  const hrow = (h) => {
    const found = h.finds.length > 0;
    return `<button class="hr" data-go="${h.game}/${h.dex}"><img src="${found ? shinySprite(h.dex) : sprite(h.dex)}" alt="" loading="lazy" decoding="async">
      <span class="t"><small>#${pad(h.dex)}</small>${esc(nameOf(h.dex))}</span>
      <span class="m">${fmt(S.huntEncounters(h))} 次${found ? ` · ✨${h.finds.length}` : ''}</span></button>`;
  };
  SV.innerHTML = `<div class="view-in">
    <div class="bar"><button class="icon-btn" data-a="back" aria-label="返回">${SVG_BACK}</button><div class="bar-title">資料庫</div><span style="width:40px"></span></div>
    <div class="sum">
      <div class="sum-card a"><div class="v">${fmt(t.encounters)}</div><div class="l">總遭遇次數</div></div>
      <div class="sum-card b"><div class="v">${fmt(t.shinies)}</div><div class="l">已抓到色違</div></div>
      <div class="sum-card"><div class="v">${fmt(t.active)}</div><div class="l">進行中</div></div>
      <div class="sum-card"><div class="v">${fmt(t.today)}</div><div class="l">今天</div></div>
    </div>
    <h3 class="sec-h">各版本</h3>
    ${rows.length ? rows.map(({ g, st }) => `<div class="gl${openGames.has(g.id) ? ' open' : ''}" data-game="${g.id}">
      <button class="gl-head" data-toggle="${g.id}" aria-expanded="${openGames.has(g.id)}"><span class="nm">${esc(g.zh)}</span>
        <span class="meta">${fmt(st.encounters)} 次${st.shinies ? ` · ✨${st.shinies}` : ''}</span><i class="car"></i></button>
      <div class="gl-body">${st.hunts.slice().sort((a, b) => b.updatedAt - a.updatedAt).map(hrow).join('')}</div></div>`).join('')
      : '<p class="empty">還沒有任何紀錄，回首頁點一隻寶可夢開始計數吧！</p>'}
    <h3 class="sec-h">色違收藏</h3>
    ${finds.length ? `<div class="gallery">${finds.map((f) => `<button class="gcell" data-go="${f.game}/${f.dex}">
      <img src="${shinySprite(f.dex)}" alt="" loading="lazy" decoding="async">
      <span class="t">${esc(nameOf(f.dex))}</span><span class="g">${esc(S.getGame(f.game).zh)}</span>
      <span class="e">${fmt(f.count)} 次</span><span class="g">${dateStr(f.at)}</span></button>`).join('')}</div>`
      : '<p class="empty">還沒有抓到色違，加油！</p>'}
  </div>`;
}
SV.addEventListener('click', (e) => {
  if (e.target.closest('[data-a="back"]')) return goBack();
  const tg = e.target.closest('[data-toggle]');
  if (tg) {
    const id = tg.dataset.toggle;
    openGames.has(id) ? openGames.delete(id) : openGames.add(id);
    tg.closest('.gl').classList.toggle('open');
    tg.setAttribute('aria-expanded', openGames.has(id));
    return;
  }
  const go2 = e.target.closest('[data-go]');
  if (go2) {
    const [gid, dex] = go2.dataset.go.split('/');
    S.setCurrentGame(gid);
    location.hash = `#/hunt/${gid}/${dex}`;
  }
});

// ───────── 路由（#/、#/hunt/<遊戲>/<編號>、#/stats） ─────────
let navigated = false;
let homeScroll = 0;
function route() {
  closeAllLayers();
  const [a, b, c] = location.hash.replace(/^#\/?/, '').split('/');
  const wasHome = HV.hidden && SV.hidden;
  if (wasHome) homeScroll = scrollY;
  const dex = parseInt(c, 10);
  if (a === 'hunt' && S.hasGame(b) && dex >= 1 && dex <= S.getGame(b).maxDex) {
    if (S.currentGameId() !== b) { S.setCurrentGame(b); afterGameChange(); }
    SV.hidden = true;
    HV.hidden = false;
    showHunt(b, dex);
  } else if (a === 'stats') {
    HV.hidden = true;
    SV.hidden = false;
    renderStats();
    SV.scrollTop = 0;
  } else {
    HV.hidden = true;
    SV.hidden = true;
    refreshTiles();
    applyFilter();
    if (!wasHome || navigated) requestAnimationFrame(() => scrollTo(0, homeScroll));
  }
  document.body.classList.toggle('locked', !(HV.hidden && SV.hidden));
}
addEventListener('hashchange', () => { navigated = true; route(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTopLayer(); });

renderGameBtn();
buildGrid();
route();
