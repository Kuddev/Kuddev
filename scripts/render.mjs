// Renders Kuddev's GitHub Profile README SVG suite + README.md + local preview.html.
// Style: Swiss Bento Grid + Kinetic Monolith Banner, infused with Pebrel's synchronized
// workspace carousel & GPU micro-telemetry details.
// Usage:
//   node scripts/render.mjs          (local relative ./assets/ paths)
//   node scripts/render.mjs --pin    (commit-pinned raw.githubusercontent.com URLs)
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { Doc, measure, fmt, esc, starFill, smooth, r2 } from './lib.mjs';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const stats = JSON.parse(await readFile(new URL('data/stats.json', root), 'utf8'));
const pin = process.argv.includes('--pin');

const repo = (full) => stats.repoStats[full] ?? { stars: 0, forks: 0, language: null, release: null };
const pebrel = repo(config.flagship.repo);
const ecoItems = config.ecosystem.map((e) => ({ ...e, meta: repo(e.repo) }));

// Contribution series & weekly aggregates
const days = stats.days;
const counts = days.map((d) => d[1]);
const totalContrib = stats.contributions;
let streak = 0; let run = 0;
for (const c of counts) { run = c > 0 ? run + 1 : 0; streak = Math.max(streak, run); }
const weeks = [];
for (let i = 0; i < counts.length; i += 7) {
  weeks.push(counts.slice(i, i + 7).reduce((a, b) => a + b, 0));
}
const maxWeek = Math.max(...weeks, 1);

const ASSETS = new URL('assets/', root);
await rm(ASSETS, { recursive: true, force: true });
await mkdir(ASSETS, { recursive: true });

// ---------------------------------------------------------------- theme tokens
const THEME = {
  dark: {
    card: '#11161f',
    card2: '#0c1018',
    bar: '#141c28',
    border: '#232d3d',
    border2: '#2d394d',
    ink: '#f3f6fa',
    mute: '#8b98aa',
    faint: '#576477',
    acc: '#60a5fa',
    cyan: '#38bdf8',
    green: '#34d399',
    gold: '#fbbf24',
    purple: '#a78bfa',
    dot: '#263347',
    glow: '#3b82f6',
    glowOp: '.18',
    pillOp: '.14',
    barOp: '.12',
  },
  light: {
    card: '#f7f8fa',
    card2: '#ffffff',
    bar: '#f1f5f9',
    border: '#e1e6ef',
    border2: '#d2dae6',
    ink: '#0f1419',
    mute: '#576372',
    faint: '#8c97a6',
    acc: '#1d4ed8',
    cyan: '#0284c7',
    green: '#059669',
    gold: '#b45309',
    purple: '#7c3aed',
    dot: '#d4dce7',
    glow: '#3b82f6',
    glowOp: '.09',
    pillOp: '.11',
    barOp: '.09',
  },
};

function baseCss(C) {
  return [
    `.c-card{fill:${C.card};stroke:${C.border};stroke-width:1}`,
    `.c-win{fill:${C.card2};stroke:${C.border};stroke-width:1}`,
    `.c-bar{fill:${C.bar}}`,
    `.c-chip{fill:${C.card};stroke:${C.border};stroke-width:1}`,
    `.i{fill:${C.ink}}.m{fill:${C.mute}}.f{fill:${C.faint}}`,
    `.a{fill:${C.acc}}.cy{fill:${C.cyan}}.g{fill:${C.green}}.y{fill:${C.gold}}.pu{fill:${C.purple}}`,
    `.sb{stroke:${C.border}}.sb2{stroke:${C.border2}}.sa{stroke:${C.acc}}.scy{stroke:${C.cyan}}.sg{stroke:${C.green}}.spu{stroke:${C.purple}}`,
    `.mw{fill:#fff}`,
    // Organic ambient motion (NO horizontal scanning sweep)
    '@keyframes waveA{0%,100%{transform:translateX(0)}50%{transform:translateX(-34px)}}',
    '@keyframes waveB{0%,100%{transform:translateX(0)}50%{transform:translateX(28px)}}',
    '@keyframes pulseDot{0%,100%{opacity:.22;transform:scale(.85)}50%{opacity:.95;transform:scale(1.22)}}',
    '@keyframes flow{to{stroke-dashoffset:-48}}',
    '@keyframes flowLong{to{stroke-dashoffset:-96}}',
    '@keyframes ping{0%{transform:scale(.3);opacity:.9}75%,100%{transform:scale(1.45);opacity:0}}',
    '@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}',
    '@keyframes fpsBar{0%,100%{transform:scaleX(.84)}50%{transform:scaleX(1)}}',
    '@keyframes barPulse{0%,100%{opacity:.46}50%{opacity:1}}',
    '@keyframes breath{0%,100%{opacity:.5}50%{opacity:1}}',
    '@keyframes sheen{0%,64%{transform:translateX(-140px)}86%,100%{transform:translateX(440px)}}',
    // Synchronized 3-pane carousel (12s cycle: claude -> ssh:prod -> codex)
    '@keyframes tabW{0%,29%{transform:translateX(0)}34%,62%{transform:translateX(78px)}67%,95%{transform:translateX(156px)}100%{transform:translateX(0)}}',
    '@keyframes tabN{0%,29%{transform:translateX(0)}34%,62%{transform:translateX(68px)}67%,95%{transform:translateX(136px)}100%{transform:translateX(0)}}',
    '@keyframes railSlide{0%,29%{transform:translateY(0)}34%,62%{transform:translateY(25px)}67%,95%{transform:translateY(50px)}100%{transform:translateY(0)}}',
    '@keyframes sc0{0%,28%{opacity:1;transform:translateY(0)}33%,95%{opacity:0;transform:translateY(-3px)}99%,100%{opacity:1;transform:translateY(0)}}',
    '@keyframes sc1{0%,29%{opacity:0;transform:translateY(3px)}34%,61%{opacity:1;transform:translateY(0)}66%,100%{opacity:0;transform:translateY(-3px)}}',
    '@keyframes sc2{0%,62%{opacity:0;transform:translateY(3px)}67%,94%{opacity:1;transform:translateY(0)}99%,100%{opacity:0;transform:translateY(-3px)}}',
    '.wA{animation:waveA 11s ease-in-out infinite}',
    '.wB{animation:waveB 14s ease-in-out infinite}',
    '.pd{transform-box:fill-box;transform-origin:center;animation:pulseDot 3.8s ease-in-out infinite}',
    '.fl{animation:flow 2.5s linear infinite}',
    '.fll{animation:flowLong 3.2s linear infinite}',
    '.pg{transform-box:fill-box;transform-origin:center;animation:ping 2.8s ease-out infinite}',
    '.bl{animation:blink 1.05s steps(1) infinite}',
    '.fb{transform-box:fill-box;transform-origin:0 50%;animation:fpsBar 2.6s ease-in-out infinite}',
    '.bp{animation:barPulse 4.2s ease-in-out infinite}',
    '.br{animation:breath 3.2s ease-in-out infinite}',
    '.sh{animation:sheen 8s cubic-bezier(.5,0,.5,1) infinite}',
    '.tw{animation:tabW 12s cubic-bezier(.65,0,.35,1) infinite}',
    '.tn{animation:tabN 12s cubic-bezier(.65,0,.35,1) infinite}',
    '.rs{animation:railSlide 12s cubic-bezier(.65,0,.35,1) infinite}',
    '.s0{animation:sc0 12s cubic-bezier(.4,0,.2,1) infinite}',
    '.s1{animation:sc1 12s cubic-bezier(.4,0,.2,1) infinite}',
    '.s2{animation:sc2 12s cubic-bezier(.4,0,.2,1) infinite}',
  ].join('');
}

function pruneCss(css, markup) {
  const used = new Set();
  for (const m of markup.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) used.add(c);
  const blocks = [];
  let depth = 0; let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') { depth -= 1; if (depth === 0) { blocks.push(css.slice(start, i + 1)); start = i + 1; } }
  }
  let kept = blocks.filter((b) => {
    const sel = b.slice(0, b.indexOf('{'));
    if (sel.startsWith('@keyframes')) return true;
    const classes = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    return classes.length === 0 || classes.some((c) => used.has(c));
  });
  const anims = new Set([...kept.join('').matchAll(/animation:\s*([\w-]+)/g)].map((m) => m[1]));
  kept = kept.filter((b) => {
    const m = b.match(/^@keyframes ([\w-]+)/);
    return !m || anims.has(m[1]);
  });
  return kept.join('');
}

function assemble(doc, C, { w, h, label, body, defs = '' }) {
  const glyphs = [...doc.defs.values()].join('');
  const markup = `<defs>${glyphs}${defs}</defs>${body}`;
  const css = pruneCss(baseCss(C), markup);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`
    + `<style>${css}</style>${markup}</svg>\n`;
}

// ---------------------------------------------------------------- 1. Monolith Banner
function renderBanner(theme, narrow = false) {
  const C = THEME[theme];
  const doc = new Doc();
  const w = narrow ? 440 : 900;
  const h = narrow ? 176 : 210;
  const rx = narrow ? 16 : 18;

  let body = `<rect class="c-card" x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${rx}"/>`;
  body += '<g clip-path="url(#bclip)">';

  // Soft ambient top glow (Style 2 detail, adds material depth without noise)
  body += `<ellipse cx="${w / 2}" cy="-14" rx="${narrow ? 210 : 340}" ry="${narrow ? 68 : 88}" fill="url(#bglow)"/>`;

  // Breathing precision dot matrix (strictly cleared around corner metadata and center title)
  const cols = narrow ? 17 : 32;
  const rows = narrow ? 6 : 8;
  const stepX = (w - 56) / (cols - 1);
  const stepY = (h - 44) / (rows - 1);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const dx = 28 + c * stepX;
      const dy = 22 + r * stepY;
      if (dy < 42 || dy > h - 38) continue;
      const dist = Math.hypot((dx - w / 2) / (narrow ? 148 : 285), (dy - h / 2) / (narrow ? 54 : 76));
      if (dist < 0.75) continue;
      const delay = ((c * 0.14 + r * 0.22) % 3.8).toFixed(2);
      body += `<circle class="pd" fill="${C.dot}" cx="${r2(dx)}" cy="${r2(dy)}" r="1.3" style="animation-delay:-${delay}s"/>`;
    }
  }

  // Dual organic flowing sine ribbons + live accent packet along primary wave
  const ribbon = (amp, freq, phase, yMid) => {
    const pts = [];
    for (let x = -40; x <= w + 60; x += narrow ? 18 : 24) {
      const env = Math.sin(Math.max(0, Math.min(1, x / w)) * Math.PI);
      const y = yMid + Math.sin(x * freq + phase) * amp * (0.34 + 0.66 * env);
      pts.push([x, y]);
    }
    return smooth(pts);
  };
  const yMid = narrow ? 92 : 108;
  body += `<path class="sa wA" fill="none" stroke-width="1.2" opacity=".32" d="${ribbon(narrow ? 16 : 22, narrow ? 0.022 : 0.014, 0, yMid)}"/>`;
  body += `<path class="sg wB" fill="none" stroke-width="1" opacity=".24" d="${ribbon(narrow ? 12 : 16, narrow ? 0.028 : 0.019, 1.8, yMid + 6)}"/>`;
  body += `<path class="scy wA fl" fill="none" stroke-width="1.5" stroke-dasharray="14 34" opacity=".62" d="${ribbon(narrow ? 16 : 22, narrow ? 0.022 : 0.014, 0, yMid)}"/>`;

  // Centered bold wordmark + subtle specular sheen
  const titleSize = narrow ? 38 : 54;
  const titleLs = narrow ? 9 : 14;
  const titleY = narrow ? 98 : 114;
  const tw = measure(config.name, 'medium', titleSize, titleLs);
  body += doc.text(config.name, { f: 'medium', size: titleSize, x: w / 2, y: titleY, cls: 'i', anchor: 'middle', ls: titleLs });
  const mask = `<mask id="btm" maskUnits="userSpaceOnUse" x="0" y="${titleY - titleSize}" width="${w}" height="${titleSize + 20}">`
    + doc.text(config.name, { f: 'medium', size: titleSize, x: w / 2, y: titleY, cls: 'mw', anchor: 'middle', ls: titleLs })
    + '</mask>';
  body += `<g mask="url(#btm)"><rect class="sh" x="${r2(w / 2 - tw / 2)}" y="${titleY - titleSize}" width="84" height="${titleSize + 14}" fill="url(#bsheen)"/></g>`;

  // Subtitle
  const sub = narrow ? 'NATIVE SYSTEMS · GPU TERMINALS' : config.subtitle;
  body += doc.text(sub, {
    f: 'mono', size: narrow ? 9.5 : 11, x: w / 2, y: narrow ? 124 : 146, cls: 'm', anchor: 'middle', ls: narrow ? 1.5 : 2.2,
  });

  // Corner telemetry (with live radar ping on ONLINE dot)
  const pad = narrow ? 18 : 24;
  body += `<circle class="sg pg" cx="${pad + 3}" cy="24" r="6" fill="none" stroke-width="1"/>`;
  body += `<circle class="g" cx="${pad + 3}" cy="24" r="2.8"/>`;
  body += doc.text('ONLINE', { f: 'mono', size: narrow ? 9.5 : 10, x: pad + 13, y: 27.5, cls: 'f', ls: 1.4 });
  body += doc.text(`★ ${fmt(stats.stars)}`, { f: 'mono', size: narrow ? 10 : 10.5, x: w - pad, y: 27.5, cls: 'y', anchor: 'end', ls: 0.8 });

  body += doc.text(config.stack, { f: 'mono', size: narrow ? 9.5 : 10, x: pad, y: h - 18, cls: 'f', ls: 1.3 });
  body += doc.text(`${fmt(totalContrib)} COMMITS / YR`, { f: 'mono', size: narrow ? 9.5 : 10, x: w - pad, y: h - 18, cls: 'f', anchor: 'end', ls: 1.1 });

  body += '</g>';

  const defs = `<clipPath id="bclip"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${rx - 1}"/></clipPath>`
    + mask
    + `<radialGradient id="bglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.glow}" stop-opacity="${C.glowOp}"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="bsheen" x1="0" x2="1"><stop offset="0" stop-color="${C.acc}" stop-opacity="0"/><stop offset=".5" stop-color="${C.acc}" stop-opacity=".85"/><stop offset="1" stop-color="${C.acc}" stop-opacity="0"/></linearGradient>`;

  return assemble(doc, C, { w, h, label: `${config.user} — ${config.subtitle}`, body, defs });
}

// ---------------------------------------------------------------- Shared Living Pebrel Window (synced 3-tab carousel!)
function renderPebrelWindow(doc, C, { x, y, w, h, narrow = false }) {
  const titleH = 28;
  const footH = 22;
  const railW = narrow ? 88 : 108;
  const tabStartX = narrow ? 54 : 62;
  const tabW = narrow ? 64 : 74;
  const tabPitch = narrow ? 68 : 78;
  const tabs = [
    ['claude', 'g'],
    ['ssh:prod', 'cy'],
    ['codex', 'pu'],
  ];

  let out = '';
  out += `<rect class="c-win" x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>`;
  out += `<g clip-path="url(#wclip)">`;
  // Subtle ambient glow inside window top
  out += `<ellipse cx="${r2(x + w * 0.56)}" cy="${y - 8}" rx="${r2(w * 0.42)}" ry="34" fill="url(#wglow)"/>`;

  // Titlebar
  out += `<rect class="c-bar" x="${x}" y="${y}" width="${w}" height="${titleH}"/>`;
  out += `<path class="sb" d="M${x} ${y + titleH}H${x + w}" stroke-width="1"/>`;
  // Traffic dots (Style 2 warm craft)
  [C.gold, C.green, C.acc].forEach((col, k) => {
    out += `<circle fill="${col}" opacity=".78" cx="${x + 15 + k * 11}" cy="${y + 14}" r="2.8"/>`;
  });

  // Synchronized sliding active tab pill + bottom accent bar
  const tabCls = narrow ? 'tn' : 'tw';
  out += `<rect class="${tabCls}" fill="${C.acc}" opacity="${C.pillOp}" x="${x + tabStartX}" y="${y + 5}" width="${tabW}" height="18" rx="5"/>`;
  out += `<rect class="${tabCls} a" x="${x + tabStartX + 12}" y="${y + titleH - 2}" width="${tabW - 24}" height="2" rx="1"/>`;
  tabs.forEach(([label, col], k) => {
    const tx = x + tabStartX + k * tabPitch;
    out += `<circle class="${col}" cx="${tx + 9}" cy="${y + 14}" r="2.1"/>`;
    out += doc.text(label, { f: 'mono', size: narrow ? 8.5 : 9.2, x: tx + 16, y: y + 17.2, cls: 'i' });
  });

  // Right titlebar: Style 2's sleek 120fps GPU micro-gauge
  if (!narrow) {
    out += doc.text('120fps', { f: 'mono', size: 8.5, x: x + w - 54, y: y + 17, cls: 'cy', anchor: 'end' });
    out += `<rect fill="${C.border}" x="${x + w - 48}" y="${y + 12.5}" width="36" height="3.2" rx="1.6"/>`;
    out += `<rect class="cy fb" x="${x + w - 48}" y="${y + 12.5}" width="30" height="3.2" rx="1.6"/>`;
  }

  // Left Workspace Rail (synced vertical highlight!)
  const bodyTop = y + titleH;
  const bodyBot = y + h - footH;
  out += `<path class="sb" d="M${x + railW} ${bodyTop}V${bodyBot}" stroke-width="1"/>`;
  // Sliding rail highlight pill (exact sync with top tabs)
  out += `<rect class="rs" fill="${C.acc}" opacity="${C.barOp}" x="${x + 8}" y="${bodyTop + 10}" width="${railW - 16}" height="20" rx="5"/>`;
  tabs.forEach(([label, col], k) => {
    const ry = bodyTop + 20 + k * 25;
    if (k === 0) out += `<circle class="sg pg" cx="${x + 19}" cy="${ry}" r="5.2" fill="none" stroke-width=".9"/>`;
    out += `<circle class="${col}" cx="${x + 19}" cy="${ry}" r="2.2"/>`;
    out += doc.text(label, { f: 'mono', size: narrow ? 8.8 : 9.5, x: x + 28, y: ry + 3.2, cls: 'i' });
  });

  // Right Terminal Pane — 3 live synchronized scenes (claude -> ssh:prod -> codex)
  const px = x + railW + (narrow ? 12 : 16);
  const pw = w - railW - (narrow ? 24 : 32);
  const l1 = bodyTop + 24;
  const l2 = bodyTop + 44;
  const l3 = bodyTop + 62;
  const l4 = bodyTop + 82;
  const l5 = bodyTop + 100;

  // SCENE 0: claude (AI CLI home)
  out += '<g class="s0">';
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l1, cls: 'g' });
  out += doc.text(narrow ? 'claude "optimize atlas"' : 'claude "optimize gpu glyph atlas"', { f: 'mono', size: 10.5, x: px + 11, y: l1, cls: 'i' });
  out += doc.text('read', { f: 'mono', size: 9, x: px, y: l2, cls: 'f' });
  out += `<path class="sb" fill="none" stroke-width="2.8" stroke-linecap="round" d="M${px + 36} ${l2 - 3}h${r2(pw * 0.62)}"/>`;
  out += `<path class="sa fll" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="28 68" d="M${px + 36} ${l2 - 3}h${r2(pw * 0.62)}"/>`;
  out += doc.text('edit', { f: 'mono', size: 9, x: px, y: l3, cls: 'f' });
  out += `<path class="sb" fill="none" stroke-width="2.8" stroke-linecap="round" d="M${px + 36} ${l3 - 3}h${r2(pw * 0.78)}"/>`;
  out += `<path class="sg fll" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="34 62" style="animation-delay:-1.1s" d="M${px + 36} ${l3 - 3}h${r2(pw * 0.78)}"/>`;
  out += `<circle class="g" cx="${px + 3}" cy="${l4 - 3}" r="2.2"/>`;
  out += doc.text('3 tools · +42 -18 · ready', { f: 'mono', size: 9.5, x: px + 11, y: l4, cls: 'm' });
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l5, cls: 'a' });
  out += `<rect class="a bl" x="${px + 11}" y="${l5 - 9.5}" width="6" height="10.5" rx="1"/>`;
  out += '</g>';

  // SCENE 1: ssh:prod (Native SSH + SFTP workspace)
  out += '<g class="s1">';
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l1, cls: 'cy' });
  out += doc.text(narrow ? 'ssh sg-arm1 --sftp' : 'ssh sg-arm1 --sftp --panes=4', { f: 'mono', size: 10.5, x: px + 11, y: l1, cls: 'i' });
  out += doc.text('rtt 0.9ms · sftp mounted · tls 1.3', { f: 'mono', size: 9.5, x: px, y: l2, cls: 'cy' });
  const wPts = [];
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const wx = px + (i / steps) * (pw * 0.88);
    const wy = l3 + 4 + Math.sin(i * 1.15) * 5.5 * (i % 3 === 0 ? 1.2 : 0.7);
    wPts.push([wx, wy]);
  }
  const wp = smooth(wPts);
  out += `<path class="sb" fill="none" stroke-width="1.3" d="${wp}"/>`;
  out += `<path class="scy fl" fill="none" stroke-width="2" stroke-linecap="round" stroke-dasharray="14 34" d="${wp}"/>`;
  out += `<circle class="cy" cx="${px + 3}" cy="${l4 - 3}" r="2.2"/>`;
  out += doc.text('sg-arm1 · 4 panes active', { f: 'mono', size: 9.5, x: px + 11, y: l4, cls: 'm' });
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l5, cls: 'cy' });
  out += `<rect class="cy bl" x="${px + 11}" y="${l5 - 9.5}" width="6" height="10.5" rx="1"/>`;
  out += '</g>';

  // SCENE 2: codex (Native Rust build & test)
  out += '<g class="s2">';
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l1, cls: 'pu' });
  out += doc.text('cargo build --release', { f: 'mono', size: 10.5, x: px + 11, y: l1, cls: 'i' });
  out += doc.text('gpu', { f: 'mono', size: 9, x: px, y: l2, cls: 'f' });
  out += `<path class="sb" fill="none" stroke-width="2.8" stroke-linecap="round" d="M${px + 32} ${l2 - 3}h${r2(pw * 0.74)}"/>`;
  out += `<path class="spu fll" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="32 64" d="M${px + 32} ${l2 - 3}h${r2(pw * 0.74)}"/>`;
  out += doc.text('test', { f: 'mono', size: 9, x: px, y: l3, cls: 'f' });
  out += `<path class="sb" fill="none" stroke-width="2.8" stroke-linecap="round" d="M${px + 32} ${l3 - 3}h${r2(pw * 0.84)}"/>`;
  out += `<path class="sg fll" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="38 58" style="animation-delay:-0.8s" d="M${px + 32} ${l3 - 3}h${r2(pw * 0.84)}"/>`;
  out += `<circle class="g" cx="${px + 3}" cy="${l4 - 3}" r="2.2"/>`;
  out += doc.text('48 passed · 0 failed · 0.42s', { f: 'mono', size: 9.5, x: px + 11, y: l4, cls: 'g' });
  out += doc.text('$', { f: 'mono', size: 10.5, x: px, y: l5, cls: 'pu' });
  out += `<rect class="pu bl" x="${px + 11}" y="${l5 - 9.5}" width="6" height="10.5" rx="1"/>`;
  out += '</g>';

  // Bottom micro statusbar (Style 2 signature polish)
  out += `<rect class="c-bar" x="${x}" y="${bodyBot}" width="${w}" height="${footH}"/>`;
  out += `<path class="sb" d="M${x} ${bodyBot}H${x + w}" stroke-width="1"/>`;
  out += `<circle class="g" cx="${x + 14}" cy="${bodyBot + 11}" r="2.3"/>`;
  out += doc.text('main', { f: 'mono', size: 8.8, x: x + 22, y: bodyBot + 14, cls: 'i' });
  out += doc.text('Rust · GPUI', { f: 'mono', size: 8.8, x: x + 64, y: bodyBot + 14, cls: 'f' });
  out += doc.text(pebrel.release?.tag ?? 'v2.6', { f: 'mono', size: 8.8, x: x + w - 12, y: bodyBot + 14, cls: 'a', anchor: 'end' });

  out += '</g>';
  return out;
}

// ---------------------------------------------------------------- 2. Bento Showcase (Wide 60/40 & Narrow Stacked)
function renderBento(theme, narrow = false) {
  const C = THEME[theme];
  const doc = new Doc();

  if (!narrow) {
    const w = 900; const h = 334;
    const gap = 16;
    const leftW = 542;
    const rightX = leftW + gap;
    const rightW = w - rightX;

    let body = '';

    // LEFT CARD: Pebrel Flagship
    body += `<rect class="c-card" x=".5" y=".5" width="${leftW - 1}" height="${h - 1}" rx="18"/>`;
    body += doc.text(config.flagship.tag, { f: 'mono', size: 10, x: 26, y: 31, cls: 'a', ls: 1.8 });
    body += doc.text(pebrel.release?.tag ?? 'v2.6', { f: 'mono', size: 10.5, x: leftW - 26, y: 31, cls: 'f', anchor: 'end' });
    body += doc.text(config.flagship.title, { f: 'medium', size: 35, x: 25, y: 71, cls: 'i' });
    body += doc.text(config.flagship.desc, { size: 14, x: 26, y: 96, cls: 'm' });

    const winX = 24; const winY = 114; const winW = leftW - 48; const winH = 164;
    body += renderPebrelWindow(doc, C, { x: winX, y: winY, w: winW, h: winH, narrow: false });

    // Card footer
    body += starFill(26, h - 22, 14);
    body += doc.text(fmt(pebrel.stars), { f: 'mono', size: 13.5, x: 45, y: h - 22, cls: 'y' });
    body += doc.text(`·  ${fmt(pebrel.forks)} forks  ·  Rust / GPUI`, { f: 'mono', size: 12, x: 96, y: h - 22.5, cls: 'f' });
    body += doc.text(config.flagship.siteLabel, { f: 'mono', size: 12, x: leftW - 26, y: h - 22.5, cls: 'a', anchor: 'end' });

    // RIGHT TOP CARD: SMRmanager (dedicated spacious showcase card)
    const topH = 152;
    const smr = ecoItems[0];
    body += `<rect class="c-card" x="${rightX + 0.5}" y=".5" width="${rightW - 1}" height="${topH - 1}" rx="18"/>`;
    body += doc.text(smr.tag ?? 'TOOLING', { f: 'mono', size: 10, x: rightX + 22, y: 30, cls: 'f', ls: 1.8 });
    body += doc.text(smr.meta.release?.tag ?? 'Tauri 2', { f: 'mono', size: 10, x: rightX + rightW - 22, y: 30, cls: 'f', anchor: 'end' });
    body += `<circle class="a br" cx="${rightX + 26}" cy="58" r="2.8"/>`;
    body += doc.text(smr.title, { f: 'medium', size: 24, x: rightX + 38, y: 66, cls: 'i' });
    body += doc.text(smr.zh ?? smr.desc, { size: 12.8, x: rightX + 22, y: 94, cls: 'm' });
    body += `<path class="sb" d="M${rightX + 22} 112H${rightX + rightW - 22}" stroke-width="1"/>`;
    body += starFill(rightX + 22, topH - 17, 13);
    body += doc.text(fmt(smr.meta.stars), { f: 'mono', size: 12.5, x: rightX + 39, y: topH - 17, cls: 'y' });
    body += doc.text(`·  ${fmt(smr.meta.forks)} forks  ·  ${smr.meta.language ?? 'TypeScript'}`, {
      f: 'mono', size: 11, x: rightX + 64, y: topH - 17.5, cls: 'f',
    });

    // RIGHT BOTTOM CARD: Annual Signal
    const botY = topH + gap;
    const botH = h - botY;
    body += `<rect class="c-card" x="${rightX + 0.5}" y="${botY + 0.5}" width="${rightW - 1}" height="${botH - 1}" rx="18"/>`;
    body += doc.text('ANNUAL SIGNAL', { f: 'mono', size: 10, x: rightX + 22, y: botY + 28, cls: 'f', ls: 1.6 });
    body += doc.text(fmt(totalContrib), { f: 'medium', size: 22, x: rightX + rightW - 22, y: botY + 32, cls: 'i', anchor: 'end' });

    const recent = weeks.slice(-34);
    const barGap = 3.2;
    const barAreaW = rightW - 44;
    const barW = (barAreaW - barGap * (recent.length - 1)) / recent.length;
    const barBase = botY + botH - 34;
    recent.forEach((v, idx) => {
      const ratio = Math.sqrt(v / maxWeek);
      const bh = Math.max(4, ratio * 66);
      const bx = rightX + 22 + idx * (barW + barGap);
      const cls = ratio > 0.72 ? 'a bp' : ratio > 0.32 ? 'g bp' : 'f';
      const op = ratio > 0.72 ? '0.96' : ratio > 0.32 ? '0.68' : '0.28';
      body += `<rect class="${cls}" x="${r2(bx)}" y="${r2(barBase - bh)}" width="${r2(barW)}" height="${r2(bh)}" rx="${r2(barW / 2)}" opacity="${op}" style="animation-delay:${(idx * 0.1).toFixed(2)}s"/>`;
    });
    body += doc.text(`STREAK ${streak}D  ·  PEAK ${maxWeek}/WK`, { f: 'mono', size: 9.5, x: rightX + 22, y: botY + botH - 14, cls: 'f', ls: 1 });

    const defs = `<clipPath id="wclip"><rect x="${winX + 1}" y="${winY + 1}" width="${winW - 2}" height="${winH - 2}" rx="11"/></clipPath>`
      + `<radialGradient id="wglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.glow}" stop-opacity="${C.glowOp}"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>`;

    return assemble(doc, C, { w, h, label: 'Kuddev Bento — Pebrel, SMRmanager & Annual Signal', body, defs });
  }

  // NARROW (440px vertical Bento stack for mobile screens)
  const w = 440; const gap = 14;
  const c1H = 310;
  const c2Y = c1H + gap; const c2H = 136;
  const c3Y = c2Y + c2H + gap; const c3H = 134;
  const h = c3Y + c3H;

  let body = '';
  body += `<rect class="c-card" x=".5" y=".5" width="${w - 1}" height="${c1H - 1}" rx="16"/>`;
  body += doc.text(config.flagship.tag, { f: 'mono', size: 9.5, x: 20, y: 27, cls: 'a', ls: 1.6 });
  body += doc.text(pebrel.release?.tag ?? 'v2.6', { f: 'mono', size: 10, x: w - 20, y: 27, cls: 'f', anchor: 'end' });
  body += doc.text(config.flagship.title, { f: 'medium', size: 30, x: 19, y: 62, cls: 'i' });
  body += doc.text('GPU terminal, SSH workspace & AI CLI home.', { size: 13.5, x: 20, y: 84, cls: 'm' });

  const winX = 18; const winY = 100; const winW = w - 36; const winH = 162;
  body += renderPebrelWindow(doc, C, { x: winX, y: winY, w: winW, h: winH, narrow: true });

  body += starFill(20, c1H - 18, 13);
  body += doc.text(fmt(pebrel.stars), { f: 'mono', size: 12.5, x: 37, y: c1H - 18, cls: 'y' });
  body += doc.text(`·  ${fmt(pebrel.forks)} forks  ·  Rust`, { f: 'mono', size: 11, x: 84, y: c1H - 18.5, cls: 'f' });
  body += doc.text(config.flagship.siteLabel, { f: 'mono', size: 11, x: w - 20, y: c1H - 18.5, cls: 'a', anchor: 'end' });

  const smr = ecoItems[0];
  body += `<rect class="c-card" x=".5" y="${c2Y + 0.5}" width="${w - 1}" height="${c2H - 1}" rx="16"/>`;
  body += doc.text(smr.tag ?? 'DESKTOP APP', { f: 'mono', size: 9.5, x: 20, y: c2Y + 26, cls: 'f', ls: 1.6 });
  body += doc.text(smr.meta.release?.tag ?? '', { f: 'mono', size: 9.5, x: w - 20, y: c2Y + 26, cls: 'f', anchor: 'end' });
  body += `<circle class="a br" cx="24" cy="${c2Y + 51}" r="2.6"/>`;
  body += doc.text(smr.title, { f: 'medium', size: 22, x: 35, y: c2Y + 58, cls: 'i' });
  body += doc.text(smr.zh ?? smr.desc, { size: 12.5, x: 20, y: c2Y + 83, cls: 'm' });
  body += `<path class="sb" d="M20 ${c2Y + 99}H${w - 20}" stroke-width="1"/>`;
  body += starFill(20, c2Y + c2H - 15, 12.5);
  body += doc.text(fmt(smr.meta.stars), { f: 'mono', size: 12, x: 36, y: c2Y + c2H - 15, cls: 'y' });
  body += doc.text(`·  ${fmt(smr.meta.forks)} forks  ·  ${smr.meta.language ?? 'TypeScript'}`, {
    f: 'mono', size: 11, x: 60, y: c2Y + c2H - 15.5, cls: 'f',
  });

  body += `<rect class="c-card" x=".5" y="${c3Y + 0.5}" width="${w - 1}" height="${c3H - 1}" rx="16"/>`;
  body += doc.text('ANNUAL SIGNAL', { f: 'mono', size: 9.5, x: 20, y: c3Y + 26, cls: 'f', ls: 1.5 });
  body += doc.text(fmt(totalContrib), { f: 'medium', size: 20, x: w - 20, y: c3Y + 29, cls: 'i', anchor: 'end' });
  const recent = weeks.slice(-34);
  const barGap = 3.6;
  const barAreaW = w - 40;
  const barW = (barAreaW - barGap * (recent.length - 1)) / recent.length;
  const barBase = c3Y + c3H - 30;
  recent.forEach((v, idx) => {
    const ratio = Math.sqrt(v / maxWeek);
    const bh = Math.max(4, ratio * 46);
    const bx = 20 + idx * (barW + barGap);
    const cls = ratio > 0.72 ? 'a bp' : ratio > 0.32 ? 'g bp' : 'f';
    const op = ratio > 0.72 ? '0.96' : ratio > 0.32 ? '0.68' : '0.28';
    body += `<rect class="${cls}" x="${r2(bx)}" y="${r2(barBase - bh)}" width="${r2(barW)}" height="${r2(bh)}" rx="${r2(barW / 2)}" opacity="${op}" style="animation-delay:${(idx * 0.1).toFixed(2)}s"/>`;
  });
  body += doc.text(`STREAK ${streak}D  ·  PEAK ${maxWeek}/WK`, { f: 'mono', size: 9.5, x: 20, y: c3Y + c3H - 12, cls: 'f', ls: 1 });

  const defs = `<clipPath id="wclip"><rect x="${winX + 1}" y="${winY + 1}" width="${winW - 2}" height="${winH - 2}" rx="11"/></clipPath>`
    + `<radialGradient id="wglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.glow}" stop-opacity="${C.glowOp}"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>`;

  return assemble(doc, C, { w, h, label: 'Kuddev Bento — Mobile View', body, defs });
}

// ---------------------------------------------------------------- 3. Clickable Bento Link Dock Chips
function renderLinkChip(theme, label, accent = false) {
  const C = THEME[theme];
  const doc = new Doc();
  const h = 34;
  const tw = measure(label, 'mono', 11.5, 0.4);
  const w = Math.ceil(tw + 30);
  const body = `<rect class="c-chip" x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10"/>`
    + doc.text(label, { f: 'mono', size: 11.5, x: w / 2, y: 21, cls: accent ? 'a' : 'm', anchor: 'middle', ls: 0.4 });
  return { w, h, svg: assemble(doc, C, { w, h, label, body }) };
}

// ---------------------------------------------------------------- write all SVGs
const chipSizes = {};
for (const theme of ['light', 'dark']) {
  await writeFile(new URL(`banner-${theme}.svg`, ASSETS), renderBanner(theme, false));
  await writeFile(new URL(`banner-n-${theme}.svg`, ASSETS), renderBanner(theme, true));
  await writeFile(new URL(`bento-${theme}.svg`, ASSETS), renderBento(theme, false));
  await writeFile(new URL(`bento-n-${theme}.svg`, ASSETS), renderBento(theme, true));
  for (const [idx, link] of config.links.entries()) {
    const res = renderLinkChip(theme, link.label, idx === 0);
    chipSizes[link.slug] = { w: res.w, h: res.h };
    await writeFile(new URL(`link-${link.slug}-${theme}.svg`, ASSETS), res.svg);
  }
}

// ---------------------------------------------------------------- README.md
let assetPrefix = './assets';
if (pin) {
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const slug = process.env.GITHUB_REPOSITORY || `${config.user}/${config.user}`;
  assetPrefix = `https://raw.githubusercontent.com/${slug}/${sha}/assets`;
}

const pic = (name, alt, { responsive = false, width = null } = {}) => {
  const wAttr = width ? ` width="${width}"` : '';
  const sources = responsive
    ? [
      `  <source media="(prefers-color-scheme: dark) and (max-width: 640px)" srcset="${assetPrefix}/${name}-n-dark.svg" />`,
      `  <source media="(max-width: 640px)" srcset="${assetPrefix}/${name}-n-light.svg" />`,
      `  <source media="(prefers-color-scheme: dark)" srcset="${assetPrefix}/${name}-dark.svg" />`,
    ]
    : [
      `  <source media="(prefers-color-scheme: dark)" srcset="${assetPrefix}/${name}-dark.svg" />`,
    ];
  return `<picture>\n${sources.join('\n')}\n  <img src="${assetPrefix}/${name}-light.svg" alt="${esc(alt)}"${wAttr} />\n</picture>`;
};

const chipLinks = config.links.map((l) => {
  const { w } = chipSizes[l.slug];
  return `<a href="${l.href}">${pic(`link-${l.slug}`, l.label, { width: w })}</a>`;
}).join('&nbsp;&nbsp;');

const readme = [
  '<!-- Generated by scripts/render.mjs — edit data/config.json and run `npm run build`. -->',
  '',
  '<div align="center">',
  `<a href="${config.flagship.siteHref}">${pic('banner', `${config.user} — ${config.subtitle}`, { responsive: true })}</a>`,
  '</div>',
  '',
  '<div align="center">',
  `<a href="https://github.com/${config.flagship.repo}">${pic('bento', 'Kuddev — Pebrel, SMRmanager & Annual Signal', { responsive: true })}</a>`,
  '</div>',
  '',
  `<p align="center">${chipLinks}</p>`,
  '',
].join('\n');

await writeFile(new URL('README.md', root), readme);

// ---------------------------------------------------------------- preview.html
const previewHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Kuddev Profile — Final Bento Preview</title>
<style>
  :root { --page:#f4f6f9; --card:#ffffff; --border:#d8dee6; --fg:#111827; --mute:#5b6573; --btn:#ffffff; --act:#111827; --actfg:#ffffff; }
  [data-theme="dark"] { --page:#05070b; --card:#0d1117; --border:#262f3d; --fg:#f3f6fa; --mute:#8b97a8; --btn:#161b22; --act:#f3f6fa; --actfg:#0d1117; }
  * { box-sizing:border-box; }
  body { margin:0; padding:26px 20px 64px; background:var(--page); color:var(--fg); font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; transition:background .2s; }
  .bar { max-width:956px; margin:0 auto 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  .bar h1 { margin:0; font-size:15px; font-weight:600; }
  .btns { display:flex; gap:8px; }
  button { border:1px solid var(--border); background:var(--btn); color:var(--fg); padding:6px 13px; border-radius:8px; cursor:pointer; font-size:12.5px; }
  button.active { background:var(--act); color:var(--actfg); border-color:transparent; }
  .gh { max-width:956px; margin:0 auto; background:var(--card); border:1px solid var(--border); border-radius:12px; padding:28px; display:flex; flex-direction:column; gap:16px; transition:max-width .2s, background .2s; }
  body.narrow .gh { max-width:480px; padding:18px; gap:14px; }
  .gh > a > img { display:block; width:100%; height:auto; }
  .dock { display:flex; justify-content:center; flex-wrap:wrap; gap:8px; padding-top:2px; }
  .dock a { display:inline-flex; transition:transform .15s ease, opacity .15s ease; }
  .dock a:hover { transform:translateY(-1px); opacity:.9; }
  .dock img { display:block; height:34px; width:auto; }
</style>
</head>
<body data-theme="dark">
  <div class="bar">
    <h1>Kuddev / README.md · 融合版预览（风格 1 骨架 + 风格 2 同步轮播与微细节）</h1>
    <div class="btns">
      <button id="bDark" class="active" onclick="setTheme('dark')">Dark</button>
      <button id="bLight" onclick="setTheme('light')">Light</button>
      <button id="bWide" class="active" onclick="setWidth(false)">Desktop</button>
      <button id="bNarrow" onclick="setWidth(true)">Mobile</button>
    </div>
  </div>
  <main class="gh" id="canvas"></main>
<script>
const LINKS = ${JSON.stringify(config.links)};
const STATE = { theme: 'dark', narrow: false };
function render() {
  const t = STATE.theme;
  const suf = (STATE.narrow ? '-n-' : '-') + t + '.svg';
  document.body.dataset.theme = t;
  document.body.classList.toggle('narrow', STATE.narrow);
  document.getElementById('bDark').classList.toggle('active', t === 'dark');
  document.getElementById('bLight').classList.toggle('active', t === 'light');
  document.getElementById('bWide').classList.toggle('active', !STATE.narrow);
  document.getElementById('bNarrow').classList.toggle('active', STATE.narrow);
  const dock = LINKS.map((l) =>
    '<a href="' + l.href + '" target="_blank"><img src="./assets/link-' + l.slug + '-' + t + '.svg" alt="' + l.label + '"/></a>'
  ).join('');
  document.getElementById('canvas').innerHTML =
    '<a href="${config.flagship.siteHref}" target="_blank"><img src="./assets/banner' + suf + '" alt="Banner"/></a>' +
    '<a href="https://github.com/${config.flagship.repo}" target="_blank"><img src="./assets/bento' + suf + '" alt="Bento"/></a>' +
    '<div class="dock">' + dock + '</div>';
}
function setTheme(t) { STATE.theme = t; render(); }
function setWidth(n) { STATE.narrow = n; render(); }
const q = new URLSearchParams(location.search);
if (q.get('theme') === 'light') STATE.theme = 'light';
if (q.get('narrow') === '1') STATE.narrow = true;
render();
</script>
</body>
</html>
`;
await writeFile(new URL('preview.html', root), previewHtml);
console.log(`render: wrote ${8 + config.links.length * 2} SVGs, README.md, and preview.html`);
