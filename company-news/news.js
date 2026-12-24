'use strict';

const $ = id => document.getElementById(id);
const edition = $('edition');
const company = $('company');
const industry = $('industry');
const query = $('query');
const tabs = [...$('types').querySelectorAll('button')];
let archive;
let type = '';

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content != null) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function link(label, url) {
  const a = node('a', label);
  if (typeof url === 'string' && /^https:\/\//i.test(url)) {
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

function dateLabel(day, year = true) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC'
  });
}

function companyLabel(ticker) {
  const name = archive.companies[ticker].name;
  return name === ticker ? name : name + ' (' + ticker + ')';
}

function matches(story, words) {
  if (type && story.type !== type) return false;
  if (company.value && !story.companies.includes(company.value)) return false;
  if (industry.value && !story.industries.includes(industry.value)) return false;
  const text = [story.headline, story.development, story.implication, story.impact,
    story.status, story.type, ...story.industries, ...story.companies.map(companyLabel),
    ...story.sources.map(source => source.label)].join(' ').toLowerCase();
  return words.every(word => text.includes(word));
}

function filterCompany(ticker) {
  company.value = company.value === ticker ? '' : ticker;
  render();
  company.focus({ preventScroll: true });
  $('filters').scrollIntoView({ block: 'nearest' });
}

function card(story, day) {
  const article = node('article');
  const meta = node('div', null, 'meta');
  meta.append(node('span', story.type, 'kind ' + story.type.toLowerCase()),
    node('span', industry.value || story.industries[0]), node('span', story.status, 'status'));
  if (!edition.value) meta.append(node('span', dateLabel(day)));
  const assessment = node('div', null, 'assessment');
  const heading = node('div', null, 'impact');
  heading.append(node('strong', 'Potential market impact'),
    node('span', story.impact, 'badge ' + story.impact.toLowerCase()));
  assessment.append(heading, node('p', story.implication));

  const details = node('div', null, 'details');
  const tags = node('div', null, 'tickers');
  for (const ticker of story.companies) {
    const button = node('button', ticker);
    button.title = 'Filter by ' + companyLabel(ticker);
    button.setAttribute('aria-pressed', company.value === ticker);
    button.onclick = () => filterCompany(ticker);
    tags.append(button);
  }
  const sources = node('div', null, 'sources');
  for (const source of story.sources) {
    const a = link(source.label + ' ↗', source.url);
    const stamp = node('time', dateLabel(source.date, !edition.value || day.slice(0,4) !== source.date.slice(0,4)));
    stamp.dateTime = source.date;
    const item = node('span');
    item.append(a, stamp);
    sources.append(item);
  }
  details.append(tags, sources);
  article.append(meta, node('h2', story.headline), node('p', story.development), assessment, details);
  return article;
}

// Show each price series on its own scale, with the oldest close on the left.
function sparkline(values) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 26');
  svg.setAttribute('aria-hidden', 'true');
  if (!values || values.length < 2) return svg;
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = values.map((value, i) => {
    const x = 2 + i * 60 / (values.length - 1);
    const y = range ? 23 - (value - min) * 20 / range : 13;
    return x + ',' + y;
  });
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', points.join(' '));
  svg.append(line);
  return svg;
}

function marketData(day) {
  const prices = $('prices');
  prices.replaceChildren();
  const session = day.closeDate ? dateLabel(day.closeDate) + ' · Regular close' : 'No closing prices';
  $('session').textContent = (edition.value ? '' : 'Latest edition · ') + session;
  for (const [ticker, info] of Object.entries(archive.companies)) {
    const row = node('div', null, 'quote');
    const button = node('button', ticker);
    button.dataset.ticker = ticker;
    button.title = 'Filter by ' + companyLabel(ticker);
    button.append(node('small', info.name));
    button.onclick = () => filterCompany(ticker);
    row.append(button);
    const quote = day.quotes?.[ticker];
    if (quote) {
      const amount = quote.close.toLocaleString('en-US', {style: 'currency', currency: info.currency});
      const price = link(amount, info.history);
      price.title = companyLabel(ticker) + ' · ' + info.currency + ' · Stock Analysis price history';
      const sign = quote.change > 0 ? '+' : '';
      row.classList.add(quote.change > 0 ? 'up' : quote.change < 0 ? 'down' : 'flat');
      row.append(sparkline(quote.trend), price, node('span', sign + quote.change.toFixed(2) + '%'));
    } else {
      row.append(node('small', 'No quote', 'missing'));
    }
    prices.append(row);
  }
  if (day.quotes) prices.append(node('p', 'Lines show up to 10 closes. Select a price for its history on Stock Analysis.', 'hint'));
  const calendar = $('calendar');
  calendar.hidden = !day.catalysts?.length;
  calendar.replaceChildren(node('h2', 'Upcoming catalysts'));
  for (const event of day.catalysts || []) {
    const entry = link(event.label + ' ↗', event.url);
    entry.prepend(node('span', dateLabel(event.date)));
    calendar.append(entry);
  }
}

function render() {
  const days = archive.editions.filter(day => !edition.value || day.date === edition.value);
  const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const articles = [];
  for (const day of days) {
    for (const story of day.stories) {
      if (matches(story, words)) articles.push(card(story, day.date));
    }
  }
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.type === type);
  $('count').textContent = articles.length + (articles.length === 1 ? ' story' : ' stories');
  $('stories').replaceChildren(...articles);
  if (!articles.length) {
    const empty = node('div', null, 'empty');
    const quiet = !words.length && !industry.value && !type;
    empty.append(node('h2', quiet ? 'No material updates in this selection' : 'No matching stories'),
      node('p', 'Try another edition or clear your filters.'));
    const reset = node('button', 'Show all news');
    reset.onclick = () => {
      edition.value = '';
      $('filters').reset();
      query.focus();
    };
    empty.append(reset);
    $('stories').append(empty);
  }
  if ($('prices').dataset.day !== days[0].date || $('prices').dataset.scope !== edition.value) {
    marketData(days[0]);
    $('prices').dataset.day = days[0].date;
    $('prices').dataset.scope = edition.value;
  }
  for (const button of $('prices').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.ticker === company.value);
  }
}

async function init() {
  const response = await fetch('../data/company-news.json');
  if (!response.ok) throw new Error('Archive request failed');
  archive = await response.json();
  if (!archive.editions.length) {
    $('status').textContent = 'No editions have been published yet.';
    return;
  }
  archive.editions.sort((a, b) => b.date.localeCompare(a.date));
  const sectors = new Set();
  for (const day of archive.editions) {
    edition.add(new Option(dateLabel(day.date), day.date));
    for (const story of day.stories) story.industries.forEach(name => sectors.add(name));
  }
  edition.add(new Option('All editions', ''));
  for (const ticker of Object.keys(archive.companies).sort((a, b) => companyLabel(a).localeCompare(companyLabel(b)))) {
    company.add(new Option(companyLabel(ticker), ticker));
  }
  for (const name of [...sectors].sort()) industry.add(new Option(name, name));
  $('scope').textContent = 'Daily briefing  ·  ' + Object.keys(archive.companies).length +
    ' companies  ·  ' + sectors.size + ' industries';
  for (const select of [edition, company, industry]) select.onchange = render;
  query.oninput = render;
  $('filters').onsubmit = event => event.preventDefault();
  $('filters').onreset = event => {
    event.preventDefault();
    company.value = industry.value = query.value = type = '';
    render();
  };
  for (const tab of tabs) tab.onclick = () => { type = tab.dataset.type; render(); };
  render();
  edition.disabled = false;
  $('status').hidden = true;
  $('dashboard').hidden = false;
}

init().catch(error => {
  console.error(error);
  $('status').textContent = 'The news archive could not be loaded. Refresh the page to try again.';
});
