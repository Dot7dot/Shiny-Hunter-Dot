// 小工具：選取元素、底部視窗（sheet）、提示（toast）、確認、輸入數字
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = (n) => String(n).padStart(4, '0');
export const fmt = (n) => Number(n).toLocaleString('en-US');

// 疊在畫面最上層的視窗。el.close() 關閉；點背景或帶有 data-close 的按鈕也會關閉。
const stack = [];
export const hasLayer = () => stack.length > 0;
export function layer(html, { cls = 'sheet-layer', onClose } = {}) {
  const el = document.createElement('div');
  el.className = 'layer ' + cls;
  el.innerHTML = html;
  document.getElementById('layers').append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  stack.push(el);
  let closed = false;
  el.close = () => {
    if (closed) return;
    closed = true;
    stack.splice(stack.indexOf(el), 1);
    el.classList.remove('in');
    setTimeout(() => el.remove(), 220);
    onClose?.();
  };
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) el.close(); });
  return el;
}
export const closeAllLayers = () => [...stack].forEach((l) => l.close());
export const closeTopLayer = () => { const l = stack[stack.length - 1]; if (l) l.close(); return !!l; };

// 提示；action = { label, fn } 會多一個按鈕（例如「復原」）
export function toast(msg, { ms = 2200, action } = {}) {
  const t = document.createElement('div');
  t.className = 'toast';
  const span = document.createElement('span');
  span.textContent = msg;
  t.append(span);
  const hide = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => { action.fn(); hide(); };
    t.append(b);
  }
  const box = document.getElementById('toasts');
  box.replaceChildren(t); // 同時只留一個提示，避免疊起來
  setTimeout(hide, ms);
}

export function confirmBox(msg, okText = '確定', danger = false) {
  return new Promise((resolve) => {
    let v = false;
    const el = layer(`<div class="sheet" role="dialog" aria-modal="true">
      <p class="sheet-msg">${esc(msg)}</p>
      <div class="row-btns">
        <button class="btn ghost" data-close>取消</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okText)}</button>
      </div></div>`, { onClose: () => resolve(v) });
    el.querySelector('[data-ok]').onclick = () => { v = true; el.close(); };
  });
}

// 輸入數字；取消回傳 null
export function promptNumber(title, value, { max = 99999999 } = {}) {
  return new Promise((resolve) => {
    let v = null;
    const el = layer(`<form class="sheet" role="dialog" aria-modal="true">
      <h3 class="sheet-title">${esc(title)}</h3>
      <input class="field big-field" name="n" type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="${max}" step="1" value="${value}">
      <div class="row-btns">
        <button type="button" class="btn ghost" data-close>取消</button>
        <button type="submit" class="btn primary">設定</button>
      </div></form>`, { onClose: () => resolve(v) });
    const input = el.querySelector('input');
    setTimeout(() => { input.focus(); input.select(); }, 60);
    el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const n = Math.floor(Number(input.value));
      if (!Number.isFinite(n) || n < 0) { input.focus(); return; }
      v = Math.min(max, n);
      el.close();
    };
  });
}
