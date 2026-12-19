// NODE_PATH=$(npm root -g) node test/ui.test.js [Bilderordner] – Oberfläche mit nachgestelltem Android-Teil
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
const A = path.join(__dirname, '../app/assets/'), out = process.argv[2];
const cap = 'TEIL 4 | WINTERSALAT\nDen musst du unbedingt testen!\nREZEPT\nZUTATEN\n* 1 Netz Rosenkohl (ca. 500 g)\n* 2 säuerliche Äpfel\n* 100 g Nüsse, geröstet\n* 100 g Parmesan, in Splittern\nDRESSING\n* 3 EL Honig\n* 1 gehäufter EL süßer Senf\n* 3 EL Olivenöl\n* Pfeffer und Salz\nZUBEREITUNG\nDen Rosenkohl putzen und in feine Scheiben schneiden.\nÄpfel schneiden und mit Nüssen und Parmesan mischen.\nDressing verrühren und darübergeben.';
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await c.route('https://reelzept.invalid/**', r => {
    const f = new URL(r.request().url()).pathname.slice(1);
    if (f.startsWith('img/')) return r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#6b9b5e"/></svg>' });
    return r.fulfill({ contentType: { html: 'text/html', css: 'text/css', js: 'application/javascript', svg: 'image/svg+xml', woff2: 'font/woff2' }[f.split('.').pop()], body: fs.readFileSync(A + f) });
  });
  await p.addInitScript(cap => {
    window.log = []; window.sharedText = ''; window.mode = 'ok'; window.bringOk = false; window.gem = false; window.vmode = 'ok';
    window.Native = { call(id, m, a) {
      a = JSON.parse(a); log.push([m, a]);
      const R = { info: () => ({ version: '1.0', versionCode: 1, bring: bringOk, gemini: gem, dark: false }), load: () => null, save: () => true, takeShared: () => { const t = sharedText; sharedText = ''; return t || null; },
        readPost: () => { if (mode === 'leer') return { title: 'x', description: 'Nur ein Video ohne Rezept, schaut mal rein', texts: [] }; if (mode === 'offline') throw 'offline'; return { caption: cap, author: 'testkueche', image: 'https://x/y.jpg', texts: [] }; },
        geminiKey: () => { if (a.key === 'schlecht') throw 'geminikey'; return true; }, findVideo: () => { if (vmode === 'weg') throw 'novideo'; return ['https://video.fbcdn.net/a.mp4']; },
        analyse: () => JSON.stringify({ rezept: vmode !== 'kein', titel: 'Apfel-Streuselkuchen', beschreibung: 'Mit Topfencreme.', portionen: 12, zutaten: [{ gruppe: 'Mürbteig', menge: '', ueblich: '300 g', name: 'Mehl' }, { gruppe: 'Mürbteig', menge: '', ueblich: '1 Prise', name: 'Salz' }, { gruppe: 'Creme', menge: '500 g', name: 'Topfen' }], schritte: ['Mehl und Salz mischen.'] }),
        bringLogin: () => { if (a.password !== 'gut') throw 'login'; return true; }, bringLists: () => [{ listUuid: 'l1', name: 'Zuhause' }, { listUuid: 'l2', name: 'Feier' }],
        installUpdate: () => { if (window.failUp) throw 'timeout'; return true; },
        checkUpdate: () => ({ versionCode: window.newer || 1, versionName: '1.1', notes: 'Kleine Verbesserungen.' }) }[m] || (() => true);
      setTimeout(() => { try { App.cb(id, true, R()); } catch (e) { App.cb(id, false, e); } }, 30);
    } };
  }, cap);
  let shot = 0; const s = async n => out && p.screenshot({ path: `${out}/${++shot}-${n}.png` });
  const tap = t => p.getByRole('button', { name: t }).first().click();
  const share = async t => { await p.evaluate(t => { sharedText = t; App.shared(); }, t); };
  await p.goto('https://reelzept.invalid/index.html'); await p.getByText('Hol dir das erste Rezept').waitFor(); await s('leer');

  await share('https://www.instagram.com/reel/ABCdef123/?igsh=xyz');
  await p.getByText('Kurz prüfen').waitFor();
  assert.equal(await p.locator('#f1').inputValue(), 'Wintersalat');
  assert.equal(await p.evaluate(() => log.find(l => l[0] === 'readPost')[1].url), 'https://www.instagram.com/reel/ABCdef123/');
  await p.waitForTimeout(200); await p.evaluate(() => scrollTo(0, 330)); await s('pruefen');
  await tap('Speichern'); await p.getByText('Zutaten zu Bring').waitFor(); await p.waitForTimeout(4200); await s('rezept');
  await p.evaluate(() => scrollTo(0, 420)); await tap('Mehr'); await p.getByText('200 g').first().waitFor(); await s('menge');

  await tap('Zutaten zu Bring'); await p.getByPlaceholder('E-Mail').fill('a@b.de'); await p.getByPlaceholder('Passwort').fill('falsch'); await s('bring-login');
  await tap('Anmelden'); await p.getByText('stimmt nicht').waitFor();
  await p.getByPlaceholder('Passwort').fill('gut'); await tap('Anmelden');
  await p.getByText('Zutaten hinzufügen').waitFor(); await p.waitForTimeout(100); await s('bring');
  await p.getByText('Zutaten hinzufügen').click(); await p.getByText('stehen auf der Liste').waitFor(); await s('bring-fertig');
  const add = await p.evaluate(() => log.find(l => l[0] === 'bringAdd')[1]);
  console.log(JSON.stringify(add)); assert(!add.items.some(i => /Salz|Pfeffer/.test(i.itemId))); assert.equal(add.list, 'l1');
  await tap('Fertig');

  await share('Schau mal https://www.instagram.com/reel/ABCdef123/'); await p.getByText('hast du schon').waitFor();
  await p.evaluate(() => App.back()); await p.getByPlaceholder('Rezept oder Zutat suchen').waitFor();
  await p.getByPlaceholder('Rezept oder Zutat suchen').fill('honig'); assert.equal(await p.locator('.item').count(), 1); await p.waitForTimeout(4200); await s('liste');
  await p.getByPlaceholder('Rezept oder Zutat suchen').fill('xyz'); await p.getByText('Nichts gefunden').waitFor(); await p.getByPlaceholder('Rezept oder Zutat suchen').fill('');

  await p.evaluate(() => mode = 'leer'); await share('https://www.facebook.com/share/r/1AbC/?mibextid=w'); await p.getByText('Keine Zutaten im Beitragstext').waitFor(); await s('kein-text');
  // Video auswerten: Schlüssel einrichten, Rezept ohne Mengen, Schätzung auf Wunsch
  await tap('Video auswerten'); await p.getByPlaceholder('Schlüssel einfügen').fill('schlecht'); await p.waitForTimeout(100); await s('gemini');
  await tap('Prüfen und speichern'); await p.getByText('nimmt diesen Schlüssel nicht an').waitFor(); await p.getByPlaceholder('Schlüssel einfügen').fill('gut'); await tap('Prüfen und speichern');
  await p.getByText('Bei 2 Zutaten nennt das Video keine Menge').waitFor(); await s('video-rezept');
  const an = await p.evaluate(() => log.find(l => l[0] === 'analyse')[1]); assert(an.videos.length === 1 && an.prompt.includes('Nur ein Video ohne Rezept'));
  assert.match(await p.locator('#f4').inputValue(), /^Mürbteig:\nMehl\nSalz\n\nCreme:\n500 g Topfen$/);
  await p.locator('#f4').fill('Mürbteig:\nMehl\nSalz\nZimt'); await tap('Übliche Mengen einsetzen'); assert.equal(await p.locator('#f4').inputValue(), 'Mürbteig:\n300 g Mehl (geschätzt)\n1 Prise Salz (geschätzt)\nZimt');
  await share('https://www.facebook.com/share/r/4/'); await p.getByText('Bei 2 Zutaten').waitFor(); // jetzt ohne Nachfrage
  await p.evaluate(() => vmode = 'weg'); await share('https://www.facebook.com/share/r/5/'); await p.getByText('Das Video ließ sich nicht auswerten').waitFor(); await p.getByText('Bildschirmaufnahme').waitFor(); await s('video-fehler');
  await p.evaluate(() => vmode = 'kein'); await tap('Noch einmal versuchen'); await p.getByText('kein Rezept erkannt').waitFor();
  await p.evaluate(() => vmode = 'ok'); await share('video:'); await p.getByText('Bei 2 Zutaten').waitFor();
  assert.equal(await p.evaluate(() => log.filter(l => l[0] === 'analyse').pop()[1].videos), undefined);
  await p.evaluate(() => mode = 'offline'); await share('https://www.facebook.com/share/r/2/'); await p.getByText('Keine Internetverbindung').waitFor();

  await share('Böse <img src=x onerror=alert(1)>\nZutaten\n200 g <b>Mehl</b>\n2 Eier\nZubereitung\nBacken bei 180 Grad'); await p.getByText('Kurz prüfen').waitFor();
  await tap('Speichern'); await p.getByText('Zutaten zu Bring').waitFor(); assert.equal(await p.locator('#view img').count(), 0);
  await tap('Bearbeiten'); await p.locator('#f4').fill('1 kg Mehl\nSalz'); assert.equal(await p.evaluate(() => App.back()), true); await p.getByText('Änderungen verwerfen?').waitFor(); await tap('Weiter bearbeiten'); await tap('Speichern'); await p.getByText('1 kg').waitFor();
  await tap('Löschen'); await p.locator('#sheet').getByRole('button', { name: 'Löschen' }).click(); await p.getByText('Gelöscht').waitFor(); assert.equal(await p.locator('.item').count(), 1);

  await p.evaluate(() => { newer = 2; App.dark(true); }); await tap('Einstellungen'); await tap('Nach Update suchen'); await p.getByText('Version 1.1 ist verfügbar').waitFor(); await p.waitForTimeout(4200); await s('einstellungen-dunkel');
  assert.equal(await p.evaluate(() => App.back()), true); assert.equal(await p.evaluate(() => App.back()), false);
  // Update-Ablauf
  await p.evaluate(() => App.dark(false)); await p.evaluate(() => App.back());
  await tap('Jetzt aktualisieren'); await p.getByText('Wird aufgebaut').waitFor(); const U = u => p.evaluate(u => App.update(u), u);
  await U({ phase: 'connect', net: 'Mobilfunk' }); await p.getByText('Seit 3 Sekunden kommt nichts an').waitFor(); await s('update-empfang');
  await U({ phase: 'retry', attempt: 2, of: 4, net: 'aus' }); await p.getByText('Versuch 2 von 4').waitFor(); await p.getByText('Schalte WLAN').waitFor();
  await U({ phase: 'connected', ms: 420, net: 'Mobilfunk', version: '1.1', size: 2400000 }); await p.getByText('Mobilfunk · Antwort nach 0,4 s').waitFor(); await p.getByText('Noch 2,4 MB').waitFor();
  await U({ phase: 'load', got: 10000, total: 2400000 }); await p.waitForTimeout(600); await U({ phase: 'load', got: 1200000, total: 2400000 }); await p.getByText('1,2 MB von 2,4 MB').waitFor(); await p.waitForTimeout(250); await s('update-laden');
  assert.equal(await p.getByRole('progressbar').getAttribute('aria-valuenow'), '50');
  await U({ phase: 'retry', attempt: 2, of: 6 }); await p.getByText('bleiben erhalten').waitFor();
  await U({ phase: 'load', got: 2400000, total: 2400000 }); await U({ phase: 'check', size: 2400000 }); await p.getByText('2,4 MB geladen in').waitFor();
  await U({ phase: 'install' }); await U({ phase: 'ask' }); await p.getByText('Android fragt dich jetzt').waitFor(); await s('update-fertig');
  await U({ phase: 'declined' }); await p.getByText('Nicht bestätigt').waitFor(); await tap('Jetzt installieren'); await p.getByText('Wird aufgebaut').waitFor();
  assert.equal(await p.evaluate(() => App.back()), true); assert(await p.evaluate(() => log.some(l => l[0] === 'cancelUpdate')));
  await p.evaluate(() => failUp = true); await tap('Jetzt aktualisieren'); await p.getByText('Der Empfang ist wahrscheinlich zu schlecht').waitFor(); await s('update-fehler'); await p.evaluate(() => App.back());
  // Design Blümchenwiese
  await p.evaluate(() => App.dark(false)); await tap('Einstellungen'); await s('design-klassisch');
  await p.getByRole('radio', { name: /Blümchenwiese/ }).click(); await p.waitForTimeout(900); await s('design-wechsel');
  assert.deepEqual(await p.evaluate(() => log.filter(l => l[0] === 'theme').pop()[1]), { name: 'blume' });
  assert.equal(await p.getByRole('radio', { name: /Blümchenwiese/ }).getAttribute('aria-checked'), 'true');
  await p.evaluate(() => App.back()); await p.getByText('Rezeptwiese').waitFor();
  await p.evaluate(() => { mode = 'ok'; }); await share('Omas Waffeln\nZutaten\n200 g Mehl\n2 Eier\n250 ml Milch\nZubereitung\nAlles verrühren.\nGoldbraun backen.'); await p.getByText('Kurz prüfen').waitFor(); await tap('Speichern'); await p.waitForTimeout(900); await s('blume-gespeichert');
  await p.waitForTimeout(3600); assert.equal(await p.locator('.party').count(), 0);
  await p.evaluate(() => App.back()); await p.waitForTimeout(5000); await s('blume-liste');
  await p.getByRole('button', { name: 'Marienkäfer' }).click({ force: true }); await p.getByText('Krabbel, krabbel!').waitFor();
  await p.locator('.item').nth(1).click(); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 99999)); await p.waitForTimeout(300); await s('blume-rezept');
  await tap('Zutaten zu Bring'); await p.getByText('Zutaten hinzufügen').waitFor(); await p.waitForTimeout(3500); await s('blume-bring'); await p.evaluate(() => App.back());
  await p.evaluate(() => { App.back(); App.dark(true); }); await p.waitForTimeout(300); await s('blume-nacht');
  for (const w of [320]) { await p.setViewportSize({ width: w, height: 700 }); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  // Sternenzelt und Zauberwald
  await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => App.dark(false));
  for (const [name, key, home, who, says] of [['Sternenzelt', 'sterne', 'Rezepthimmel', 'Mond', 'Chrrr'], ['Zauberwald', 'feen', 'Zauberküche', 'Einhorn', 'Wieherzauber!']]) {
    await tap('Einstellungen'); await p.getByRole('radio', { name: new RegExp(name) }).click(); await p.waitForTimeout(3800); if (key === 'sterne') await s('neu-auswahl');
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), key);
    await p.evaluate(() => App.back()); await p.getByText(home, { exact: true }).waitFor(); await p.waitForTimeout(1500); await s('neu-' + key);
    await p.getByRole('button', { name: who, exact: true }).click({ force: true }); await p.getByText(says).waitFor(); await p.waitForTimeout(4000);
    await p.locator('.item').first().click(); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 99999)); await p.waitForTimeout(300); await s('neu-' + key + '-rezept');
    for (const w of [320]) { await p.setViewportSize({ width: w, height: 700 }); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.setViewportSize({ width: 390, height: 800 }); }
    await p.evaluate(() => { App.back(); App.dark(true); }); await p.waitForTimeout(400); await s('neu-' + key + '-nacht'); await p.evaluate(() => App.dark(false));
  }
  await p.setViewportSize({ width: 320, height: 700 });
  await tap('Einstellungen'); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByRole('radio', { name: /Klassisch/ }).click(); await p.waitForTimeout(100); assert.equal(await p.locator('.wiese').count(), 0); await p.evaluate(() => App.back()); await p.getByText('Rezepte', { exact: true }).waitFor();
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 700 }); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }

  // Beitragsleser an nachgebauten Seiten
  const ex = fs.readFileSync(A + 'extract.js', 'utf8'), q = await c.newPage();
  const page = async (url, html) => { await q.route(url, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html })); await q.goto(url); return q.evaluate(ex); };
  let r = await page('https://www.instagram.com/p/X1/embed/captioned/', '<img class="EmbeddedMediaImage" src="https://x/b.jpg"><div class="Caption"><a class="CaptionUsername">koch</a><br><br>Suppe<br>Zutaten<br>* 1 l Wasser<div class="CaptionComments">View all 53</div></div>');
  assert.equal(r.caption, 'Suppe\nZutaten\n* 1 l Wasser'); assert.equal(r.author, 'koch'); assert(r.ready && r.image);
  r = await page('https://www.facebook.com/reel/1', '<meta property="og:description" content="Pizza 200 g Mehl 100 ml Wasser…"><div><div><span>Pizza 200 g Mehl 100 ml Wasser 1 TL Salz Alles kneten</span></div><button>Mehr</button></div><div><span>Torte 3 Eier 200 g Zucker 300 g Mehl 5 EL Kakao und noch viel mehr Text</span></div>');
  // Videoadresse: die des geteilten Reels, nicht die des nächsten; eingeklappter Text wird geöffnet
  const J = (id, u) => `{"id":"${id}","x":{"browser_native_hd_url":"https:\\/\\/video.fbcdn.net\\/${u}_hd.mp4?a=1\\u0026b=2","browser_native_sd_url":"https:\\/\\/video.fbcdn.net\\/${u}_sd.mp4?a=1\\u0026b=2"}}`;
  let v = await page('https://www.facebook.com/reel/232775606', `<script type="application/json">[${J('999', 'fremd')},"${'x'.repeat(9000)}",${J('232775606', 'richtig')}]</script><div role="button" onclick="this.remove()">See more</div>`);
  assert.equal(v.ready, false); v = await q.evaluate(ex);
  assert.deepEqual(v.videos, ['https://video.fbcdn.net/richtig_sd.mp4?a=1&b=2', 'https://video.fbcdn.net/richtig_hd.mp4?a=1&b=2']);
  v = await page('https://www.instagram.com/p/ABCde12/embed/captioned/', '<script>f("{\\"shortcode\\":\\"ABCde12\\",\\"video_url\\":\\"https:\\\\\\/\\\\\\/x.cdninstagram.com\\\\\\/v.mp4?c=1\\\\u0026d=2\\"}")</script><div class="Caption">Hallo</div>');
  assert.deepEqual(v.videos, ['https://x.cdninstagram.com/v.mp4?c=1&d=2']);
  await p.addScriptTag({ url: 'parser.js' });
  assert.match(await p.evaluate(r => Parser.pickText(r), r), /^Pizza 200 g Mehl 100 ml Wasser 1 TL Salz Alles kneten/);
  // Rezeptseiten im Internet
  const ld = o => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>';
  let w = await page('https://www.kochseite.de/rezept/1?x=1', '<title>T</title><h1>Käsekuchen</h1>' + ld({ '@type': 'WebSite', name: 'x' }) + ld({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe', 'NewsArticle'], name: 'K&auml;sekuchen &amp; Streusel', image: [{ '@type': 'ImageObject', url: '/bild.jpg' }], recipeYield: ['4', '4 Portionen'], totalTime: 'PT45M', recipeIngredient: ['200&nbsp;g Mehl', '2 Eier'], recipeInstructions: [{ '@type': 'HowToSection', name: 'Teig', itemListElement: [{ '@type': 'HowToStep', text: '<p>Mehl sieben.</p>' }] }, { '@type': 'HowToStep', name: 'Backen.' }] }] }));
  assert(w.ready); assert.equal(w.image, 'https://www.kochseite.de/bild.jpg'); assert.deepEqual(w.recipe.steps, ['Teig:', 'Mehl sieben.', 'Backen.']); assert.equal(w.recipe.name, 'Käsekuchen & Streusel'); assert.equal(w.recipe.ingredients[0], '200 g Mehl');
  const good = w;
  w = await page('https://kaputt.de/r', '<script type="application/ld+json">{"@type":"Recipe","name":"Zeilen\numbruch","recipeIngredient":["1 Ei",],"recipeInstructions":"Eins.\\nZwei."}</script>'); assert.deepEqual(w.recipe.steps, ['Eins.', 'Zwei.']);
  w = await page('https://alt.de/r', '<div itemscope itemtype="http://schema.org/Recipe"><h2 itemprop="name">Suppe</h2><ul><li itemprop="recipeIngredient"><b>1 l</b> <span>Wasser</span></li></ul><div itemprop="recipeInstructions"><p>Kochen.</p><p>Essen.</p></div></div>'); assert.deepEqual([w.recipe.name, w.recipe.ingredients, w.recipe.steps], ['Suppe', ['1 l Wasser'], ['Kochen.', 'Essen.']]);
  await page('https://blog.de/r', '<nav>Zutaten A-Z</nav><h1>Mamas Gulasch</h1><p>Mein Opa mochte 3 Dinge.</p><article><h3>Zutaten für 4 Personen</h3><table><tr><td>500 g</td><td>Rindfleisch</td></tr><tr><td>3</td><td>Zwiebeln</td></tr></table><h3>Zubereitung</h3><p>Fleisch anbraten.</p><p>Zwei Stunden schmoren.</p></article><footer>Impressum 12345 Berlin</footer>');
  assert.equal((await q.evaluate(ex)).ready, false); await q.waitForTimeout(2100); w = await q.evaluate(ex); assert(w.ready);
  let g = await p.evaluate(w => { const r = Parser.fromPage(w); return [r.title, r.servings, r.ingredients.map(i => Parser.fmtQty(i) + ' ' + i.name), r.steps]; }, w);
  assert.deepEqual(g, ['Mamas Gulasch', 4, ['500 g Rindfleisch', '3 Zwiebeln'], ['Fleisch anbraten.', 'Zwei Stunden schmoren.']]);
  // ganzer Weg: im Browser geteilt, mit Titel und Textmarke
  await p.setViewportSize({ width: 390, height: 800 });
  const serve = async v => p.evaluate(v => { const o = Native.call; Native.call = (id, m, a) => m === 'readPost' ? setTimeout(() => App.cb(id, true, v), 20) : o(id, m, a); }, v);
  await serve(good); await share('Käsekuchen mit Streuseln – das beste Rezept von Oma\nhttps://www.kochseite.de/rezept/1?x=1&utm_source=share#:~:text=Mehl'); await p.getByText('Kurz prüfen').waitFor(); await p.waitForTimeout(150); await s('webseite');
  assert.equal(await p.locator('#f1').inputValue(), 'Käsekuchen & Streusel'); assert.equal(await p.locator('#f3').inputValue(), '4'); assert.equal(await p.getByText('Stattdessen das Video').count(), 0);
  await tap('Speichern'); await p.getByText('www.kochseite.de').or(p.getByText('kochseite.de')).first().waitFor();
  await share('https://www.kochseite.de/rezept/1?x=1'); await p.getByText('hast du schon').waitFor();
  await serve({ site: 'leer.de', url: 'https://leer.de/', heading: 'Übersicht', page: '' }); await share('https://leer.de/'); await p.getByText('Kein Rezept auf dieser Seite erkannt').waitFor(); assert.equal(await p.getByText('Video auswerten').count(), 0); await s('webseite-leer');
  assert.deepEqual(errs, []); console.log('Oberfläche: alles in Ordnung'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
