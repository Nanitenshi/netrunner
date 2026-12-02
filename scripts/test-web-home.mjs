import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
import {createNexusServer} from '../server/server.ts';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server = createNexusServer({database: ':memory:', guest: true});
server.http.listen(0, '127.0.0.1');
await once(server.http, 'listening');
const url = `http://127.0.0.1:${server.http.address().port}/`;
let browser;
try {
  browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}), args: ['--no-proxy-server']});
  const errors = [];
  mkdirSync('.local/browser', {recursive: true});
  const checkFit = async page => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const primary = await page.getByRole('button', {name: 'Online spielen', exact: true}).boundingBox();
    assert(primary && primary.height >= 44 && primary.y + primary.height < page.viewportSize().height);
  };
  const open = async (label, viewport, mobile) => {
    const page = await browser.newPage({viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'});
    page.on('pageerror', error => errors.push(error.message));
    const scripts = [];
    page.on('response', r => {
      if (r.url().startsWith(url) && r.request().resourceType() === 'script') scripts.push(r.body());
    });
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.getByRole('heading', {name: 'Dein Tisch. Dein Commander.'}).waitFor();
    await page.getByText('Spielserver erreichbar').waitFor();
    await checkFit(page);
    const total = (await Promise.all(scripts)).reduce((sum, body) => sum + body.length, 0);
    assert(total > 0 && total < 512 * 1024, `Initial scripts: ${total} bytes; the deck catalogue should load on demand`);
    await page.screenshot({path: `.local/browser/web-home-${label}.png`, animations: 'disabled'});
    return page;
  };
  const phone = await open('phone', {width: 390, height: 844}, true);
  const desktop = await open('desktop', {width: 1440, height: 900}, false);
  await phone.setViewportSize({width: 320, height: 640});
  await checkFit(phone);
  await phone.setViewportSize({width: 390, height: 844});
  await phone.getByRole('button', {name: 'Online spielen', exact: true}).click();
  await phone.getByRole('textbox', {name: 'Spielname', exact: true}).fill('Web-Test Handy');
  await phone.getByRole('button', {name: 'Als Gast spielen', exact: true}).click();
  await phone.getByRole('button', {name: 'Tisch erstellen', exact: true}).click();
  const code = (await phone.locator('.room-code').innerText()).trim();
  assert.match(code, /^[A-Z0-9]{6}$/);
  await desktop.getByRole('button', {name: 'Online spielen', exact: true}).click();
  await desktop.getByRole('textbox', {name: 'Spielname', exact: true}).fill('Web-Test Desktop');
  await desktop.getByRole('button', {name: 'Als Gast spielen', exact: true}).click();
  await desktop.getByRole('textbox', {name: 'Raumcode', exact: true}).fill(code);
  await desktop.getByRole('button', {name: 'Beitreten', exact: true}).click();
  await phone.getByRole('heading', {name: /Web-Test Desktop/}).waitFor();
  await desktop.getByRole('button', {name: 'Hauptmenü', exact: true}).click();
  await desktop.getByRole('button', {name: /^Menümotiv 2:/}).click();
  await desktop.getByText("Atraxa, Praetors' Voice", {exact: true}).waitFor();
  await desktop.getByRole('button', {name: 'Motive ändern'}).click();
  const query = desktop.getByRole('textbox', {name: 'Commander suchen'});
  await query.fill('Isamaru');
  const slot = desktop.getByRole('combobox', {name: 'Motiv 2'});
  await slot.selectOption({label: 'Isamaru, Hound of Konda'});
  await desktop.locator('.web-home-art-caption').getByText('Isamaru, Hound of Konda', {exact: true}).waitFor();
  await desktop.reload();
  await desktop.getByRole('button', {name: 'Menümotiv 2: Isamaru, Hound of Konda'}).waitFor();
  await desktop.getByRole('button', {name: /Deckersteller Decks bauen/}).click();
  await desktop.getByRole('heading', {name: /Deckersteller/i}).waitFor();
  await desktop.getByRole('button', {name: 'Hauptmenü', exact: true}).click();
  await desktop.getByRole('button', {name: 'Testtisch öffnen', exact: true}).click();
  await desktop.locator('.tabletop-app').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS home on phone and desktop: viewport, 44px CTA, initial JS budget, guest lobby create/join, motif saved after reload, deck workshop and test table');
} finally {
  await browser?.close();
  await server.close();
}
