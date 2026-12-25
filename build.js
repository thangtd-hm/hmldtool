#!/usr/bin/env node
'use strict';
// Writes index.html (the entry page) from tools.json: one block per project, one card per tool that opens.
// Run from anywhere: node build.js. The shared tool bar comes from the owner's workspace brain, found by walking up
// from this folder or from HM_BRAIN. The rest of the page is page.css and page.js, inlined.
const fs = require('node:fs');
const path = require('node:path');

const STATUS = ['live', 'planned'];
const MAX = { about: 85, summary: 80 }; // characters, so each stays short on the page
const BAR = ['05-tools', 'views-design-system', 'tool-bar', 'index.js'];
const TEXT = {
  heading: { en: 'Pick a project, open its tool.', vi: 'Chọn dự án, mở công cụ.' },
  open: { en: 'Open', vi: 'Mở' },
  note: {
    en: 'Saving straight into a level folder needs Chrome or Edge on a computer. The editors are in Vietnamese.',
    vi: 'Muốn lưu thẳng vào thư mục level, hãy dùng Chrome hoặc Edge trên máy tính.',
  },
};

function findBrain(start) {
  if (process.env.HM_BRAIN) return process.env.HM_BRAIN;
  let dir = start;
  for (;;) {
    if (fs.existsSync(path.join(dir, ...BAR))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function loadBar(start) {
  const brain = findBrain(start);
  if (!brain) throw new Error('tool bar not found: run inside the workspace brain or set HM_BRAIN=<brain folder>');
  return require(path.join(brain, ...BAR));
}

const liveTools = (p) => (p.tools || []).filter((t) => t.status === 'live');
const shown = (cat) => cat.projects.filter((p) => liveTools(p).length); // a project with nothing to open stays off the page

function validate(cat, repoDir) {
  if (!Array.isArray(cat.projects)) return ['tools.json: "projects" must be an array'];
  const errors = [];
  const ids = new Set(), slugs = new Set();
  const missing = (f) => repoDir && !fs.existsSync(path.join(repoDir, f));
  const both = (who, key, v) => {
    for (const l of ['en', 'vi']) {
      if (!v || !v[l]) errors.push(`${who}: missing "${key}" in ${l}`);
      else if (MAX[key] && v[l].length > MAX[key]) errors.push(`${who}: "${key}" in ${l} is ${v[l].length} characters, at most ${MAX[key]}`);
    }
  };
  for (const p of cat.projects) {
    const who = `project ${p.slug || '?'}`;
    if (!/^[a-z0-9-]+$/.test(p.slug || '')) errors.push(`${who}: slug must be kebab-case`);
    if (slugs.has(p.slug)) errors.push(`${who}: duplicate slug`);
    slugs.add(p.slug);
    if (!p.name) errors.push(`${who}: missing "name"`);
    if (liveTools(p).length) {
      both(who, 'about', p.about);
      if (!p.icon) errors.push(`${who}: missing "icon"`);
    }
    if (p.icon && missing(p.icon)) errors.push(`${who}: icon ${p.icon} is missing`);
    for (const t of p.tools || []) {
      const tw = `tool ${t.id || '?'}`;
      if (!/^[a-z0-9-]+$/.test(t.id || '')) errors.push(`${tw}: id must be kebab-case`);
      if (ids.has(t.id)) errors.push(`${tw}: duplicate id`);
      ids.add(t.id);
      if (!STATUS.includes(t.status)) errors.push(`${tw}: status must be one of ${STATUS.join(', ')}`);
      if (t.status !== 'live') continue;
      both(tw, 'kind', t.kind);
      both(tw, 'summary', t.summary);
      if (missing(`tools/${t.id}/index.html`)) errors.push(`${tw}: status live but tools/${t.id}/index.html is missing`);
      if (t.shot && missing(t.shot)) errors.push(`${tw}: shot ${t.shot} is missing`);
    }
  }
  return errors;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// English in the page itself (it reads with JavaScript off); page.js swaps in data-vi.
const say = (tag, v, attrs = '') => `<${tag}${attrs} data-vi="${esc(v.vi)}">${esc(v.en)}</${tag}>`;

function card(t, p) {
  // The page itself, not its folder: a hub opened from disk (file://) would show a folder listing instead.
  const pic = t.shot
    ? `<img src="${esc(t.shot)}" alt="" width="1030" height="644">`
    : `<img class="fallback" src="${esc(p.icon)}" alt="">`;
  return `<li><a href="tools/${t.id}/index.html"><div class="shot">${pic}</div><div class="body"><div class="top">${say('h3', t.kind)}` +
    `<span class="open">${say('span', TEXT.open)} <span aria-hidden="true">→</span></span></div>${say('p', t.summary, ' class="sum"')}</div></a></li>`;
}

function block(p) {
  return `<section class="project" id="${p.slug}" aria-labelledby="h-${p.slug}"><header><img src="${esc(p.icon)}" alt="" width="40" height="40">` +
    `<div><h2 id="h-${p.slug}">${esc(p.name)}</h2>${say('p', p.about, ' class="about"')}</div></header>\n` +
    `<ul class="cards">${liveTools(p).map((t) => card(t, p)).join('\n')}</ul></section>`;
}

function render(cat, tb) {
  const projects = shown(cat);
  const title = cat.title || 'HM Level Design Hub';
  const langs = '<span class="brainbar-lang" role="group" aria-label="Language"><button type="button" lang="en" data-l="en" aria-pressed="true" aria-label="English">EN</button>' +
    '<button type="button" lang="vi" data-l="vi" aria-pressed="false" aria-label="Tiếng Việt">VI</button></span>';
  const links = projects.map((p) => `<a href="#${p.slug}">${esc(p.name)}</a>`).join('');
  const own = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8').trim();
  return `<!doctype html>
<!-- Generated from tools.json by build.js; do not edit by hand. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>${tb.favicon('editor')}
<style>
${tb.css().trim()}
${own('page.css')}
</style></head><body>${tb.bar({ tool: 'editor', title, tag: 'HM Games', middle: links, links: true, langs })}
<main class="wrap">${say('h1', TEXT.heading)}<div id="projects">
${projects.map(block).join('\n')}
</div></main>
<footer><div class="wrap">${say('p', TEXT.note)}</div></footer>
<script>${own('page.js')}</script>
<script>${tb.js().trim()}</script></body></html>
`;
}

function build(repoDir) {
  const cat = JSON.parse(fs.readFileSync(path.join(repoDir, 'tools.json'), 'utf8'));
  const errors = validate(cat, repoDir);
  if (errors.length) throw new Error(errors.join('\n'));
  const html = render(cat, loadBar(repoDir));
  fs.writeFileSync(path.join(repoDir, 'index.html'), html);
  return { projects: shown(cat).length, tools: shown(cat).flatMap(liveTools).length, bytes: Buffer.byteLength(html) };
}

module.exports = { build, validate, render, findBrain, loadBar };

if (require.main === module) {
  try {
    const r = build(__dirname);
    console.log(`index.html: ${r.projects} projects, ${r.tools} tools that open, ${r.bytes} bytes`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
