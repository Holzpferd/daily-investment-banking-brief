// Run from the repository root with node --test tests/company-news.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const data = require('../data/company-news.json');
const html = fs.readFileSync('company-news/index.html', 'utf8');
const script = fs.readFileSync('company-news/news.js', 'utf8');

test('edition dates, quotes, ticker references and story sources', () => {
  const dates = new Set();
  const date = value => assert.equal(new Date(value).toISOString().slice(0, 10), value);
  const https = value => assert.equal(new URL(value).protocol, 'https:');
  for (const company of Object.values(data.companies)) {
    assert.ok(company.name && company.currency);
    https(company.history);
  }
  for (const day of data.editions) {
    date(day.date);
    assert.ok(!dates.has(day.date));
    dates.add(day.date);
    for (const [ticker, quote] of Object.entries(day.quotes || {})) {
      assert.ok(data.companies[ticker]);
      date(day.closeDate);
      assert.ok(day.closeDate <= day.date);
      assert.ok(Number.isFinite(quote.close) && Number.isFinite(quote.change));
      if (quote.trend) {
        assert.ok(quote.trend.length <= 10 && quote.trend.every(Number.isFinite));
        assert.equal(quote.trend.at(-1), quote.close);
      }
    }
    for (const event of day.catalysts || []) {
      date(event.date);
      https(event.url);
    }
    for (const story of day.stories) {
      assert.ok(story.headline && story.development && story.status && story.implication);
      assert.ok(['Positive', 'Mixed', 'Negative'].includes(story.impact));
      assert.ok(['Company', 'Industry'].includes(story.type));
      assert.ok(story.industries.length && story.sources.length);
      for (const ticker of story.companies) assert.ok(data.companies[ticker]);
      for (const source of story.sources) {
        assert.ok(source.label);
        https(source.url);
        date(source.date);
        assert.ok(source.date <= day.date);
      }
    }
  }
});

// Exercise the actual app's event handlers without requiring a browser or npm packages.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.value = '';
    this.dataset = {};
    this.classList = { add() {} };
  }
  append(...items) { this.children.push(...items); }
  prepend(item) { this.children.unshift(item); }
  replaceChildren(...items) { this.children = items; }
  setAttribute(key, value) { this[key] = String(value); }
  add(item) {
    if (!this.children.length) this.value = item.value;
    this.append(item);
  }
  querySelectorAll(tag) {
    return this.children.flatMap(item => [
      ...(item.tag === tag ? [item] : []), ...item.querySelectorAll(tag)
    ]);
  }
  reset() { this.onreset({preventDefault() {}}); }
  focus() {}
  scrollIntoView() {}
}

async function start(archive, source = script, markup = html) {
  const elements = {};
  for (const [,tag,id] of markup.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)) {
    elements[id] = new Element(tag);
  }
  for (const [,type] of markup.matchAll(/data-type="([^"]*)"/g)) {
    const tab = new Element('button');
    tab.dataset.type = type;
    elements.types.append(tab);
  }
  for (const id of ['company', 'industry']) elements[id].append(new Element('option'));
  const context = {
    document: {
      getElementById: id => elements[id],
      createElement: tag => new Element(tag),
      createElementNS: (_,tag) => new Element(tag)
    },
    Option: class extends Element {
      constructor(name, value) { super('option'); this.textContent = name; this.value = value; }
    },
    fetch: async path => {
      assert.equal(path, '../data/company-news.json');
      return {ok: !!archive, json: async () => structuredClone(archive)};
    }
  };
  await vm.runInNewContext(source, context);
  return elements;
}

test('combined search, tags, type, empty state, reset, archive and watchlist', async () => {
  const seed = structuredClone(data);
  seed.editions = ['2026-12-23','2026-12-24'].map(date => seed.editions.find(d => d.date === date));
  const ui = await start(seed);
  const stories = () => ui.stories.querySelectorAll('article');
  assert.equal(ui.edition.value, '2026-12-24');
  assert.equal(stories().length, 7);
  assert.equal(ui.prices.querySelectorAll('button').length, Object.keys(data.companies).length);
  assert.ok(ui.stories.querySelectorAll('a').every(a => a.href.startsWith('https://') && a.rel.includes('noopener')));
  ui.company.value = 'NVDA';
  ui.company.onchange();
  assert.equal(stories().length, 2);
  ui.industry.value = 'Superconductivity & grid technology';
  ui.industry.onchange();
  assert.equal(stories().length, 1);
  ui.query.value = '  CABLES   PjM  ';
  ui.query.oninput();
  assert.match(stories()[0].querySelectorAll('h2')[0].textContent, /PJM/);
  ui.types.children[1].onclick();
  assert.equal(stories().length, 0);
  assert.equal(ui.stories.children[0].className, 'empty');
  ui.filters.reset();
  assert.equal(stories().length, 7);
  ui.edition.value = '2026-12-23';
  ui.edition.onchange();
  assert.equal(stories().length, 3);
  assert.match(ui.session.textContent, /22 Dec/);
  ui.prices.querySelectorAll('button').find(b => b.dataset.ticker === 'AMSC').onclick();
  assert.match(ui.stories.children[0].children[0].textContent, /No material/);
  ui.stories.querySelectorAll('button')[0].onclick();
  assert.equal(stories().length, 10);
  assert.match(ui.session.textContent, /Latest edition/);
  ui.query.value = 'NVIDIA';
  ui.query.oninput();
  assert.equal(stories().length, 3);
  ui.stories.querySelectorAll('button')[0].onclick();
  assert.equal(ui.company.value, 'NVDA');
});

test('absent archive, no editions and no developments', async () => {
  assert.match((await start(null)).status.textContent, /could not be loaded/);
  assert.match((await start({editions:[]})).status.textContent, /No editions/);
  const ui = await start({companies:{}, editions:[{date:'2026-12-24', stories:[]}]});
  assert.equal(ui.count.textContent, '0 stories');
});

module.exports = { start };
