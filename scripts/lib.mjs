// Core SVG helpers: theme tokens, kinetic CSS motion, glyph outlining, path minification,
// text wrapping, odometer digits, and vector icons.
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const FONTS = JSON.parse(readFileSync(new URL('data/glyphs.json', root), 'utf8'));

// ---------------------------------------------------------------- colour themes
const PALETTE = {
  light: {
    paper: '#ffffff',
    surface: '#f5f8fc',
    ink: '#11161d',
    mute: '#57606a',
    faint: '#8c959f',
    hair: '#e5e9f0',
    line: '#ccd5e2',
    acc: '#2563eb',
    accSoft: '#bfdbfe',
    signal: '#0ea5e9',
    gold: '#c27803',
    ok: '#16a34a',
  },
  dark: {
    paper: '#0d1117',
    surface: '#131a24',
    ink: '#edf2f7',
    mute: '#93a0ae',
    faint: '#636e7b',
    hair: '#212833',
    line: '#323d4c',
    acc: '#58a6ff',
    accSoft: '#1e3a5f',
    signal: '#38bdf8',
    gold: '#e3b341',
    ok: '#3fb950',
  },
};

function rules(c) {
  return [
    `svg{--acc:${c.acc};--sig:${c.signal};--hair:${c.hair};--line:${c.line};--surf:${c.surface}}`,
    `.p{fill:${c.paper}}.sf-bg{fill:${c.surface}}.i{fill:${c.ink}}.m{fill:${c.mute}}.f{fill:${c.faint}}`,
    `.a{fill:${c.acc}}.as{fill:${c.accSoft}}.sg{fill:${c.signal}}.y{fill:${c.gold}}.ok{fill:${c.ok}}`,
    `.sh{stroke:${c.hair}}.sl{stroke:${c.line}}.si{stroke:${c.ink}}.sm{stroke:${c.mute}}.sf{stroke:${c.faint}}`,
    `.sa{stroke:${c.acc}}.ss{stroke:${c.accSoft}}.sg-s{stroke:${c.signal}}.sy{stroke:${c.gold}}.sok{stroke:${c.ok}}`,
    `.ga{stop-color:${c.acc}}.gs{stop-color:${c.signal}}`,
  ].join('');
}

const MOTION = [
  '@keyframes flow{to{stroke-dashoffset:-48}}.flow{animation:flow 2.8s linear infinite}',
  '@keyframes flowSlow{to{stroke-dashoffset:-36}}.flow-slow{animation:flowSlow 5.5s linear infinite}',
  '@keyframes ping{0%{transform:scale(.25);opacity:.9}75%,100%{transform:scale(1.15);opacity:0}}',
  '.ping{transform-box:fill-box;transform-origin:center;animation:ping 3.2s ease-out infinite}',
  '@keyframes breathe{0%,100%{opacity:.45}50%{opacity:1}}.breathe{animation:breathe 3.6s ease-in-out infinite}',
  '@keyframes rise{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}',
  '.in{animation:rise .55s cubic-bezier(.2,.75,.2,1) both}',
  '@keyframes draw{to{stroke-dashoffset:0}}',
  '.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s cubic-bezier(.4,.1,.2,1) .08s forwards}',
  '@keyframes grow{from{transform:scaleY(0)}to{transform:none}}',
  '.grow{transform-box:fill-box;transform-origin:50% 100%;animation:grow 1.2s cubic-bezier(.2,.75,.2,1) both}',
  '@keyframes odo{from{transform:none}to{transform:translateY(var(--to))}}',
  '.odo{animation:odo 1.45s cubic-bezier(.14,.68,.08,1) both}',
  // Subtle periodic glitch-decode on uppercase mono kickers (readable immediately, glitches briefly on cycle)
  '.dc use:nth-child(1){animation:dA 12s var(--d) infinite both}',
  '.dc use:nth-child(2){animation:dB 12s var(--d) infinite both}',
  '.dc use:nth-child(3){animation:dR 12s var(--d) infinite both}',
  '@keyframes dA{0%,72%{opacity:0}72.2%,73.3%{opacity:1}73.5%,100%{opacity:0}}',
  '@keyframes dB{0%,73.3%{opacity:0}73.5%,74.6%{opacity:1}74.8%,100%{opacity:0}}',
  '@keyframes dR{0%,72%{opacity:1}72.2%,74.6%{opacity:0}74.8%,100%{opacity:1}}',
  // Data packet running along a divider hairline
  '.pk{stroke-dasharray:.045 1.25;stroke-dashoffset:.08;animation:pk 5.4s cubic-bezier(.55,0,.35,1) infinite}',
  '@keyframes pk{0%{stroke-dashoffset:.08}55%,100%{stroke-dashoffset:-1.1}}',
  // Scanning beam across vector illustrations
  '@keyframes scan{0%{transform:translateX(0);opacity:0}10%,85%{opacity:1}100%{transform:translateX(var(--scan));opacity:0}}',
  '.scan{animation:scan 8.5s cubic-bezier(.45,0,.55,1) infinite}',
].join('');

export function themeStyle(variant) {
  if (variant === 'auto') {
    return `${rules(PALETTE.light)}@media (prefers-color-scheme:dark){${rules(PALETTE.dark)}}${MOTION}`;
  }
  return rules(PALETTE[variant]) + MOTION;
}

// ---------------------------------------------------------------- path minifier
export function minifyPath(d, { k = 1, dec = 0 } = {}) {
  const q = 10 ** dec;
  const tok = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  let out = '';
  let last = '';
  let prevNum = null;
  let cx = 0; let cy = 0; let sx = 0; let sy = 0;
  const num = (n) => {
    let t = String(n / q).replace(/^(-?)0\./, '$1.');
    if (t === '-0') t = '0';
    const sep = prevNum !== null && t[0] !== '-' && (/\d/.test(t[0]) ? true : !prevNum.includes('.'));
    out += (sep ? ' ' : '') + t;
    prevNum = t;
  };
  const cmd = (c) => { if (c !== last || c === 'm') { out += c; prevNum = null; } last = c; };
  const R = (v) => Math.round(+v * k * q);
  let i = 0;
  let op = '';
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) { op = tok[i]; i += 1; }
    if (op === 'Z' || op === 'z') { cmd('z'); cx = sx; cy = sy; last = 'z'; continue; }
    if (op === 'M') {
      const x = R(tok[i]); const y = R(tok[i + 1]); i += 2;
      if (out) { cmd('m'); num(x - cx); num(y - cy); } else { out = 'M'; last = 'm'; num(x); num(y); }
      cx = sx = x; cy = sy = y; op = 'L';
    } else if (op === 'L') {
      const x = R(tok[i]); const y = R(tok[i + 1]); i += 2;
      if (x === cx && y === cy) continue;
      if (y === cy) { cmd('h'); num(x - cx); }
      else if (x === cx) { cmd('v'); num(y - cy); }
      else { cmd('l'); num(x - cx); num(y - cy); }
      cx = x; cy = y;
    } else if (op === 'H') {
      const x = R(tok[i]); i += 1; cmd('h'); num(x - cx); cx = x;
    } else if (op === 'V') {
      const y = R(tok[i]); i += 1; cmd('v'); num(y - cy); cy = y;
    } else if (op === 'C' || op === 'Q') {
      const n = op === 'C' ? 3 : 2;
      const pts = [];
      for (let j = 0; j < n; j += 1) pts.push([R(tok[i + j * 2]), R(tok[i + j * 2 + 1])]);
      i += n * 2;
      cmd(op.toLowerCase());
      for (const [x, y] of pts) { num(x - cx); num(y - cy); }
      [cx, cy] = pts[n - 1];
    } else {
      throw new Error(`minifyPath: unsupported ${op}`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- typography
export const r2 = (v) => Math.round(v * 100) / 100;

function glyphOf(font, ch) {
  for (const name of [font, 'sans', 'mono']) {
    const g = FONTS[name]?.glyphs[ch];
    if (g) return { name, g, upm: FONTS[name].upm };
  }
  if (ch !== ' ') throw new Error(`no glyph for ${JSON.stringify(ch)} (run: node scripts/glyphs.mjs)`);
  return null;
}

export function measure(str, font, size, ls = 0) {
  let w = 0;
  for (const ch of str) {
    const hit = glyphOf(font, ch);
    w += (hit ? hit.g[0] / hit.upm : 0.3) * size + ls;
  }
  return str.length ? w - ls : 0;
}

const PREFIX = { light: 'l', sans: 's', medium: 'd', mono: 'o' };
const GK = 0.25;
const GLYPH = new Map();
const glyphPath = (name, ch) => {
  const key = `${name}:${ch}`;
  if (!GLYPH.has(key)) GLYPH.set(key, minifyPath(FONTS[name].glyphs[ch][1], { k: GK }));
  return GLYPH.get(key);
};

export class Doc {
  constructor() {
    this.defs = new Map();
    this.clips = 0;
  }

  glyphId(name, ch) {
    const id = `${PREFIX[name]}${ch.codePointAt(0).toString(36)}`;
    if (!this.defs.has(id)) this.defs.set(id, `<path id="${id}" d="${glyphPath(name, ch)}"/>`);
    return id;
  }

  text(str, {
    f = 'sans', size = 14, x = 0, y = 0, cls = 'i', anchor = 'start', ls = 0,
    extra = '', each = null, decode = null,
  } = {}) {
    str = String(str);
    const width = measure(str, f, size, ls);
    let x0 = x;
    if (anchor === 'middle') x0 -= width / 2;
    if (anchor === 'end') x0 -= width;
    const uses = [];
    let pen = 0;
    const baseUpm = FONTS[f]?.upm ?? 1000;
    const S = size / (baseUpm * GK);
    for (const ch of str) {
      const hit = glyphOf(f, ch);
      if (hit) {
        const id = this.glyphId(hit.name, ch);
        const charS = size / (hit.upm * GK);
        const scaleRatio = charS / S;
        if (each) {
          uses.push(`<g ${each(uses.length)}><use href="#${id}" transform="translate(${r2(pen)} 0) scale(${Math.round(charS * 1e4) / 1e4})"/></g>`);
        } else {
          const ux = Math.round(pen / S);
          const at = ux ? ` x="${ux}"` : '';
          const scAttr = Math.abs(scaleRatio - 1) > 0.002
            ? ` transform="translate(${ux} 0) scale(${r2(scaleRatio)})"`
            : '';
          if (decode && ch.trim()) {
            const k = uses.length;
            const bit = (k * 7 + str.length) % 3 === 0 ? 1 : 0;
            const [a, b] = [this.glyphId('mono', String(bit)), this.glyphId('mono', String(1 - bit))];
            uses.push(
              `<g class="dc" style="--d:${(decode.at + k * decode.step).toFixed(2)}s">`
              + `<use href="#${a}"${at}/><use href="#${b}"${at}/><use href="#${id}"${scAttr || at}/></g>`,
            );
          } else {
            uses.push(scAttr ? `<use href="#${id}"${scAttr}/>` : `<use href="#${id}"${at}/>`);
          }
        }
        pen += (hit.g[0] / hit.upm) * size + ls;
      } else {
        pen += 0.3 * size + ls;
      }
    }
    const t = `translate(${r2(x0)} ${r2(y)})${each ? '' : ` scale(${Math.round(S * 1e4) / 1e4})`}`;
    return `<g class="${cls}" transform="${t}"${extra}>${uses.join('')}</g>`;
  }

  odometer(str, { f = 'mono', size = 14, x = 0, y = 0, cls = 'i', anchor = 'start', at = 0.4 } = {}) {
    str = String(str);
    const width = measure(str, f, size);
    let x0 = x;
    if (anchor === 'middle') x0 -= width / 2;
    if (anchor === 'end') x0 -= width;
    const baseUpm = FONTS[f]?.upm ?? 1000;
    const S = size / (baseUpm * GK);
    const sc = Math.round(S * 1e4) / 1e4;
    const lh = size * 1.3;
    this.clips += 1;
    const clip = `od${this.clips}`;
    this.defs.set(
      clip,
      `<clipPath id="${clip}"><rect x="${r2(x0 - 2)}" y="${r2(y - size * 0.98)}" width="${r2(width + 4)}" height="${r2(size * 1.26)}"/></clipPath>`,
    );
    const chars = [...str];
    const digits = chars.filter((c) => /\d/.test(c)).length;
    let out = `<g class="${cls}" clip-path="url(#${clip})">`;
    let pen = 0; let seen = 0;
    for (const ch of chars) {
      const hit = glyphOf(f, ch);
      const px = r2(x0 + pen);
      if (/\d/.test(ch)) {
        const fromRight = digits - 1 - seen;
        seen += 1;
        const seq = [];
        if (fromRight < 2) for (let d = 0; d < 10; d += 1) seq.push(d);
        for (let d = 0; d <= Number(ch); d += 1) seq.push(d);
        const step = Math.round(lh / S);
        const col = seq.map((d, k) => {
          const dh = glyphOf(f, String(d));
          return `<use href="#${this.glyphId(dh.name, String(d))}"${k ? ` y="${k * step}"` : ''}/>`;
        }).join('');
        out += `<g class="odo" style="--to:${r2(-(seq.length - 1) * step * S)}px;animation-delay:${(at + fromRight * 0.11).toFixed(2)}s">`
          + `<g transform="translate(${px} ${r2(y)}) scale(${sc})">${col}</g></g>`;
      } else if (hit) {
        out += `<g transform="translate(${px} ${r2(y)}) scale(${sc})"><use href="#${this.glyphId(hit.name, ch)}"/></g>`;
      }
      pen += hit ? (hit.g[0] / hit.upm) * size : 0.3 * size;
    }
    return `${out}</g>`;
  }

  svg({ w, h, label, body, variant = 'light', defs = '', css = '' }) {
    const glyphs = [...this.defs.values()].join('');
    const markup = `<defs>${glyphs}${defs}</defs>${body}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`
      + `<style>${pruneCss(themeStyle(variant) + css, markup)}</style>${markup}</svg>\n`;
  }
}

function pruneCss(css, markup) {
  const used = new Set();
  for (const m of markup.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) used.add(c);
  const blocks = (str) => {
    const out = []; let depth = 0; let start = 0;
    for (let i = 0; i < str.length; i += 1) {
      if (str[i] === '{') depth += 1;
      else if (str[i] === '}') { depth -= 1; if (depth === 0) { out.push(str.slice(start, i + 1)); start = i + 1; } }
    }
    return out;
  };
  const keep = (rule) => {
    const sel = rule.slice(0, rule.indexOf('{'));
    if (sel.startsWith('@keyframes')) return true;
    const classes = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    return classes.length === 0 || classes.some((c) => used.has(c));
  };
  const walk = (str) => blocks(str).map((b) => {
    if (b.startsWith('@media')) {
      const inner = walk(b.slice(b.indexOf('{') + 1, -1));
      return inner ? `${b.slice(0, b.indexOf('{') + 1)}${inner}}` : '';
    }
    return keep(b) ? b : '';
  }).join('');
  let kept = walk(css);
  const names = new Set([...kept.matchAll(/animation(?:-name)?:\s*([\w-]+)/g)].map((m) => m[1]));
  kept = blocks(kept).filter((b) => {
    const m = b.match(/^@keyframes ([\w-]+)/);
    return !m || names.has(m[1]);
  }).join('');
  return kept;
}

const NO_START = '，。、；：！？）」》”’·…';
export function wrap(str, font, size, max) {
  const out = [];
  const width = (toks) => measure(toks.join('').trim(), font, size);
  for (const para of String(str).split('\n')) {
    const tokens = para.match(/[A-Za-z0-9+#@./:'’\-_]+\s*|\s+|./gu) ?? [];
    const lines = [[]];
    for (const t of tokens) {
      const line = lines[lines.length - 1];
      if (line.length && width([...line, t]) > max) {
        const carry = NO_START.includes(t[0]) && line.length > 1 ? [line.pop()] : [];
        lines.push([...carry, t]);
      } else {
        line.push(t);
      }
    }
    const last = lines[lines.length - 1];
    const prev = lines[lines.length - 2];
    if (prev && last.join('').trim().length <= 2 && prev.length > 3) last.unshift(prev.pop());
    for (const line of lines) if (line.join('').trim()) out.push(line.join('').trim());
  }
  return out;
}

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function fmt(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
}

// ---------------------------------------------------------------- icons & curves
export function starFill(x, baseline, size) {
  const s = size / 13;
  const pts = [];
  for (let k = 0; k < 10; k += 1) {
    const r = k % 2 ? 2.7 : 6.1;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${r2(6.2 + r * Math.cos(a))} ${r2(6.6 + r * Math.sin(a))}`);
  }
  return `<path class="y" stroke-linejoin="round" transform="translate(${r2(x)} ${r2(baseline - 11 * s)}) scale(${r2(s * 100) / 100})" d="M${pts.join('L')}Z"/>`;
}

export function fork(x, y, cls = 'sm', s = 1) {
  return `<g class="${cls}" transform="translate(${r2(x)} ${r2(y)}) scale(${s})" fill="none" stroke-width="1.15" stroke-linecap="round">`
    + '<circle cx="3" cy="2.2" r="1.6"/><circle cx="9" cy="2.2" r="1.6"/><circle cx="6" cy="10.2" r="1.6"/>'
    + '<path d="M3 3.8v1.4q0 1.6 1.6 1.6h2.8q1.6 0 1.6-1.6V3.8M6 6.8v1.8"/></g>';
}

export function tri(x, y, cls = 'a', s = 4.2) {
  return `<path class="${cls}" d="M${r2(x)} ${r2(y - s)}L${r2(x + s * 0.92)} ${r2(y + s * 0.6)}H${r2(x - s * 0.92)}Z"/>`;
}

export function smooth(pts, closed = false) {
  const f = (p) => `${r2(p[0])} ${r2(p[1])}`;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (pts.length < 3) return minifyPath(`M${f(pts[0])}L${f(pts[pts.length - 1])}`, { dec: 1 });
  let d = '';
  if (closed) {
    d = `M${f(mid(pts[pts.length - 1], pts[0]))}`;
    for (let k = 0; k < pts.length; k += 1) d += `Q${f(pts[k])} ${f(mid(pts[k], pts[(k + 1) % pts.length]))}`;
    d += 'Z';
  } else {
    d = `M${f(pts[0])}`;
    for (let k = 1; k < pts.length - 1; k += 1) d += `Q${f(pts[k])} ${f(mid(pts[k], pts[k + 1]))}`;
    d += `L${f(pts[pts.length - 1])}`;
  }
  return minifyPath(d, { dec: 1 });
}
