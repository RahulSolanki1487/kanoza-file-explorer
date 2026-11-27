// Captures the README screenshots from a running demo.
// Usage: OUT=docs/screenshots/<framework> node tools/capture-screenshots.mjs <demo-url> <label>   (needs: npm i -D puppeteer-core, Chrome; CHROME_PATH to override)
import puppeteer from 'puppeteer-core';
const [,, base, name] = process.argv;
const out = (n) => `${process.env.OUT}/${n}.png`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = async (page, sel, text) => {
  await page.evaluate((sel, text) => { [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(text)).click(); }, sel, text);
  await sleep(400);
};
const dbl = (page, text) => page.evaluate((text) => {
  const row = [...document.querySelectorAll('[role="row"]')].find((e) => e.textContent.includes(text));
  row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
}, text);
const click = (page, text) => page.evaluate((text) => [...document.querySelectorAll('[role="row"]')].find((e) => e.textContent.includes(text)).click(), text);

// ---- desktop flow
let page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = []; page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base, { waitUntil: 'networkidle0' }); await sleep(500);
await dbl(page, 'Documents'); await sleep(500);
await click(page, 'Q3-report.pdf'); await sleep(600);
await page.screenshot({ path: out('details') });
await clickText(page, 'button', 'Filters'); await clickText(page, '.kfe-chip', 'Spreadsheet'); await clickText(page, '.kfe-chip', 'PDF');
await page.screenshot({ path: out('filters') });
await clickText(page, 'button', 'Clear');
await page.click('button[aria-label="Grid view"]'); await sleep(400);
await page.screenshot({ path: out('grid-view') });
await page.click('button[aria-label="Details view"]');
await page.type('input[type="search"]', 'budget'); await sleep(900);
await page.screenshot({ path: out('search') });
console.log(name, 'console errors:', errors.length ? errors : 'none');

// ---- paging + dark
await page.goto(base + (base.includes('?') ? '&' : '?') + 'mode=dark', { waitUntil: 'networkidle0' }); await sleep(400);
await dbl(page, 'Photos'); await sleep(600);
await page.screenshot({ path: out('dark-paging') });
await clickText(page, 'button', 'Load more');
const count = await page.evaluate(() => document.querySelectorAll('[role="row"]').length);
console.log(name, 'rows after Load more (header+items):', count);

// ---- phone
page = await browser.newPage();
await page.setViewport({ width: 390, height: 780, isMobile: true, deviceScaleFactor: 2 });
await page.goto(base, { waitUntil: 'networkidle0' }); await sleep(500);
await page.screenshot({ path: out('phone') });
await clickText(page, 'button[aria-label="Folders"]', '');
await page.screenshot({ path: out('phone-folders') });
await clickText(page, 'button[aria-label="Folders"]', '');
await dbl(page, 'Documents'); await sleep(400); await click(page, 'Q3-report.pdf'); await sleep(500);
await page.screenshot({ path: out('phone-details') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
console.log(name, 'phone horizontal overflow:', overflow);
await browser.close();
