import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
export function load(root) {
  const win = { localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, location: { search: '', href: 'http://x/' }, addEventListener: noop, setInterval: noop, setTimeout, clearInterval: noop, clearTimeout: noop,
    document: { readyState: 'loading', getElementById: () => null, addEventListener: noop, querySelector: () => null, createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop }), head: { appendChild: noop } },
    CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console, Intl };
  win.window = win; win.globalThis = win;
  vm.createContext(win);
  for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js']) vm.runInContext(readFileSync(root + '/js/' + f, 'utf8'), win, { filename: f });
  return win;
}
