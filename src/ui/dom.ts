import { audio } from '../engine/audio';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function btn(label: string, onClick: () => void, cls = 'btn', opts: { disabled?: boolean; sub?: string; title?: string } = {}): HTMLButtonElement {
  // a long note goes under the label; a short one (a price) sits at the right edge
  const b = el('button', cls + (opts.sub && [...opts.sub].length > 9 ? ' stack' : ''));
  b.innerHTML = `<span class="bl">${label}</span>${opts.sub ? `<span class="sub">${opts.sub}</span>` : ''}`;
  if (opts.disabled) b.disabled = true;
  if (opts.title) b.title = opts.title;
  b.addEventListener('mouseenter', () => !b.disabled && audio.play('hover'));
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    audio.play('click');
    onClick();
  });
  return b;
}

export function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export const coin = (n: number) => `<span class="coin"></span>${Math.round(n).toLocaleString('ko-KR')}`;

/** Typewriter text. Returns a controller that can skip. */
export function typewrite(target: HTMLElement, text: string, speed: number, onDone: () => void) {
  let i = 0;
  let done = false;
  target.textContent = '';
  const chars = [...text];
  const step = () => {
    if (done) return;
    i++;
    target.textContent = chars.slice(0, i).join('');
    if (i % 3 === 0 && chars[i - 1] !== ' ') audio.play('type');
    if (i >= chars.length) {
      done = true;
      onDone();
      return;
    }
    const ch = chars[i - 1];
    const delay = speed * (ch === '.' || ch === '?' || ch === '!' ? 6 : ch === ',' ? 3 : 1);
    timer = window.setTimeout(step, delay);
  };
  let timer = window.setTimeout(step, speed);
  return {
    skip() {
      if (done) return false;
      done = true;
      clearTimeout(timer);
      target.textContent = text;
      onDone();
      return true;
    },
    get done() {
      return done;
    },
  };
}

/** condition as little lamp pips (no unicode stars) */
export function stars(n: number, max = 5) {
  return '<span class="pips">' + '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(Math.max(0, max - n)) + '</span>';
}
