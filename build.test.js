'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { validate, render, findBrain, loadBar } = require('./build');

const two = (s) => ({ en: s, vi: `${s} (vi)` });
const tool = (o) => ({ id: 't-one', status: 'live', kind: two('Level editor'), summary: two('Does a thing.'), shot: 'shots/t-one.webp', ...o });
const project = (o) => ({ slug: 'game', name: 'Game', icon: 'icons/game.webp', about: two('How it plays.'), tools: [tool()], ...o });
const has = (cat, re, dir) => assert.ok(validate(cat, dir).some((e) => re.test(e)), `expected an error like ${re}`);

test('the repo catalogue is valid', () => {
  assert.deepEqual(validate(JSON.parse(fs.readFileSync(path.join(__dirname, 'tools.json'), 'utf8')), __dirname), []);
});

test('validate accepts a good catalogue and rejects bad names', () => {
  assert.deepEqual(validate({ projects: [project()] }), []);
  has({}, /must be an array/);
  has({ projects: [project({ tools: [tool({ id: 'Bad Id' })] })] }, /kebab-case/);
  has({ projects: [project({ tools: [tool(), tool()] })] }, /duplicate id/);
  has({ projects: [project(), project({ tools: [] })] }, /duplicate slug/);
  has({ projects: [project({ tools: [tool({ status: 'shipped' })] })] }, /status must be/);
});

test('a live tool needs both languages; its project needs an icon and a description', () => {
  has({ projects: [project({ tools: [tool({ summary: { en: 'Only English.' } })] })] }, /missing "summary" in vi/);
  has({ projects: [project({ tools: [tool({ kind: { vi: 'x' } })] })] }, /missing "kind" in en/);
  has({ projects: [project({ tools: [tool({ summary: two('x'.repeat(81)) })] })] }, /at most 80/);
  has({ projects: [project({ icon: undefined })] }, /missing "icon"/);
  has({ projects: [project({ about: undefined })] }, /missing "about" in en/);
  const planned = { id: 't-two', status: 'planned' };
  assert.deepEqual(validate({ projects: [{ slug: 'later', name: 'Later', tools: [planned] }] }), []);
});

test('files named in the catalogue must exist', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmld-'));
  const cat = { projects: [project()] };
  has(cat, /index\.html is missing/, dir);
  has(cat, /icon icons\/game\.webp is missing/, dir);
  has(cat, /shot shots\/t-one\.webp is missing/, dir);
  for (const f of ['tools/t-one/index.html', 'icons/game.webp', 'shots/t-one.webp']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), '');
  }
  assert.deepEqual(validate(cat, dir), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('render shows what opens, groups it by project, and escapes text', { skip: !findBrain(__dirname) && 'no brain, no tool bar' }, () => {
  const html = render({ title: 'Hub', projects: [
    project({ name: 'Game <b>', tools: [tool(), tool({ id: 't-pic', shot: undefined }), tool({ id: 't-two', status: 'planned' })] }),
    project({ slug: 'later', name: 'Later', tools: [tool({ id: 't-three', status: 'planned' })] }),
  ] }, loadBar(__dirname));
  assert.ok(html.includes('href="tools/t-one/index.html"'), 'links the page, so the hub also works from disk');
  assert.ok(!html.includes('t-two') && !html.includes('Later'), 'planned tools and empty projects stay off the page');
  assert.ok(html.includes('class="fallback" src="icons/game.webp"'), 'no screenshot: the project icon stands in');
  assert.ok(html.includes('Game &lt;b&gt;') && !html.includes('Game <b>'));
  assert.ok(html.includes('data-vi="Does a thing. (vi)">Does a thing.<'));
  assert.ok(html.includes('<a href="#game">') && html.includes('id="game"'));
  assert.ok(html.includes('data-theme-toggle') && html.includes('data-tool="editor"'));
  assert.ok(!/(?:src|href)="https?:|url\(https?:/.test(html), 'asks no other site for anything');
});

test('index.html is the page tools.json builds', { skip: !findBrain(__dirname) && 'no brain, no tool bar' }, () => {
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, 'tools.json'), 'utf8'));
  const lf = (s) => s.replace(/\r\n/g, '\n');
  assert.equal(lf(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')), lf(render(cat, loadBar(__dirname))), 'run node build.js');
});
