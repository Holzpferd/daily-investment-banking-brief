# Daily Investment Banking Brief

A mobile-friendly archive of the most consequential daily investment-banking news, written for quick scanning.

## Reading order

1. **At a glance** — the day's headline transaction and financing figures.
2. **Story mix** — a simple count of M&A, equity, debt, restructuring and market stories.
3. **Decision table** — what happened, the key number, the transaction stage and a cautious beginner takeaway.

The website reads its archive from `data/briefs.json`. Each future edition should be appended as a new object at the top of that array; the newest date is selected automatically.

This is educational information, not personalised investment advice.

## Company and industry news

Open [Company & industry news](company-news/) for the newest edition. Select **All editions** to search the archive. Company and industry filters work together. A company tag can indicate indirect exposure to an industry development. The watchlist shows the latest edition's closing prices when searching all dates.

### Adding a daily briefing

Add an object to `editions` in `data/company-news.json` with a unique ISO date (`YYYY-MM-DD`). The dashboard sorts dates automatically. Keep earlier editions. The site reads this file on page load and has no automatic connection to a scheduled briefing.

- List `stories` in order of market significance. Use an empty array on a quiet day. Each entry needs a headline, factual development, evidence status, type (`Company` or `Industry`), company tickers, industries, potential impact (`Positive`, `Negative` or `Mixed`), implication and dated HTTPS sources. The first industry is the primary label. Mark unverified reports explicitly.
- Register new tickers under `companies` with name, currency and price history URL. ASML uses Amsterdam. TSFA refers to TSMC in Frankfurt.
- Optional `quotes` use the regular session on `closeDate`. Supply closing prices and signed changes in percentage points. Optional `trend` contains up to ten consecutive closes in chronological order ending with that close. Omit unverified prices. Optional `catalysts` contain a date, label and HTTPS URL.
- The December 23 and 24 editions are curated selections. Source dates can precede the briefing date. The investment banking and value stock archives remain independent.

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and visit [the local dashboard](http://127.0.0.1:8000/company-news/). Run `node --test tests/company-news.test.cjs` with Node 18 or newer for data and interaction checks.
