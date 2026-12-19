// node test/parser.test.js
require('../app/assets/parser.js');
const P = globalThis.Parser, assert = require('assert'), fs = require('fs'), path = require('path');
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/assets/catalog.js'), 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
const show = process.argv.includes('-v');
let n = 0;
let bad = 0;
function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { bad++; console.log('FEHLER ' + name + '\n' + e.message); } }
const line = i => (P.fmtQty(i) + ' ' + i.name).trim();
function run(text, hint) {
  const r = P.parse(text, hint);
  if (show) console.log(r.title, '|', r.description, '\n ', r.ingredients.map(i => (i.group ? '[' + i.group + '] ' : '') + line(i)).join('\n  '), '\n  >>', r.steps.join('\n  >> '), '\n  NOTE', r.notes);
  return r;
}

t('Instagram-Aufbau mit Überschriften, Aufzählung und Dressing', () => {
  const r = run(`TEIL 4 | WINTERSALAT
Den musst du unbedingt testen! 🥗
REZEPT
ZUTATEN
* 1 Netz Rosenkohl (ca. 500 g)
* 1 Granatapfel (die Kerne)
* 2 säuerliche Äpfel
* 100 g Nüsse, geröstet
DRESSING
* 3 EL Honig
* 1 gehäufter EL süßer Senf
* Pfeffer und Salz
ZUBEREITUNG
Den Rosenkohl putzen und fein schneiden.
Alles in eine Schüssel geben.
Kleiner Tipp: Granatapfelkerne gibt es auch fertig.
#salat #winter`);
  assert.equal(r.title, 'Wintersalat');
  assert.deepEqual(r.ingredients.map(line), ['1 Netz Rosenkohl (ca. 500 g)', '1 Granatapfel (die Kerne)', '2 säuerliche Äpfel', '100 g Nüsse, geröstet', '3 EL Honig', '1 EL süßer Senf (gehäufter EL)', 'Pfeffer', 'Salz']);
  assert.equal(r.ingredients[4].group, 'Dressing');
  assert.equal(r.steps.length, 2);
  assert.match(r.notes, /Granatapfelkerne/);
  assert.match(r.description, /unbedingt/);
});

t('Facebook: alles in einer Zeile, zwei Teige', () => {
  const r = run('Zutaten für den Vorteig: 200 ml Milch 1 Würfel frische Hefe 1 EL Zucker 150 g Mehl Aus den Zutaten einen Vorteig machen und abgedeckt 30 Minuten gehen lassen Zutaten für den Hauptteig: 100 ml Öl 200 ml Wasser 1 TL Salz Ca. 650 g Mehl Alle Zutaten mit dem Vorteig vermischen. Weitere 20 Minuten gehen lassen und bei 200 Grad ca. 30- 40 Minuten backen. #Essen #backen', { author: 'Testküche' });
  assert.deepEqual(r.ingredients.map(i => i.group + '/' + line(i)), ['Vorteig/200 ml Milch', 'Vorteig/1 Würfel frische Hefe', 'Vorteig/1 EL Zucker', 'Vorteig/150 g Mehl', 'Hauptteig/100 ml Öl', 'Hauptteig/200 ml Wasser', 'Hauptteig/1 TL Salz', 'Hauptteig/650 g Mehl']);
  assert.equal(r.title, 'Rezept von Testküche');
  assert(r.steps.join(' ').includes('30- 40 Minuten backen'));
  const b = P.toBring(r.ingredients, 1, catalog);
  assert.equal(b.find(x => x.label === 'Mehl').spec, '800 g');
  assert.equal(b.find(x => x.label === 'Wasser').basic, true);
});

t('Facebook: Einzeiler mit Einleitung und Zutaten ohne Menge', () => {
  const r = run('Lahmacun für Faule 1 Packung Lavashbrot Zutaten für die Füllung: 500 g Hackfleisch 4 große Zwiebel 3 Zehen Knoblauch 1 rote Paprika 3-4 Peperoni 1/2 Bund frische Petersilie 2 EL Paprikamark Salz, Pfeffer, Chili-Pulver #food');
  const l = r.ingredients.map(line);
  assert(l.includes('500 g Hackfleisch') && l.includes('3–4 Peperoni') && l.includes('½ Bund frische Petersilie'), l.join('|'));
  assert.equal(r.title, 'Lahmacun für Faule');
  assert(l.includes('1 Pck. Lavashbrot') && l.includes('Salz') && l.includes('Chili-Pulver') && l.includes('3 Zehen Knoblauch'), l.join('|'));
});

t('Facebook: Creme als zweite Gruppe', () => {
  const r = run('Kennt ihr Mandelkuchen? Müsst ihr unbedingt backen. Zutaten für den Teig: 6 Eier 200 gram Zucker 1 Päckchen Vanillezucker 150 g Mehl 3 EL Kakao Zutaten für die Creme: 2 Packung Schmand 3 Packung Sahnesteif 200 g gebrannte Mandeln. #backen');
  assert.equal(r.ingredients.length, 8);
  assert.equal(r.ingredients[5].group, 'Creme');
  assert.equal(line(r.ingredients[7]), '200 g gebrannte Mandeln.'.replace('.', ''));
});

t('Ohne Überschriften, mit Emojis', () => {
  const r = run(`Schnelle Sahnenudeln 🍝😍\n\n250g Nudeln\n200ml Sahne\n1 Zwiebel\n2 Zehen Knoblauch\nSalz & Pfeffer\n\nNudeln kochen, Zwiebel und Knoblauch anbraten, mit Sahne ablöschen und alles vermengen.\nGuten Appetit!`);
  assert.equal(r.title, 'Schnelle Sahnenudeln');
  assert.equal(r.ingredients.length, 6, r.ingredients.map(line).join('|'));
  assert(r.steps[0].startsWith('Nudeln kochen'));
});

t('Fettschrift-Zeichen, Brüche, Portionen, nummerierte Schritte', () => {
  const r = run(`𝗣𝗳𝗮𝗻𝗻𝗸𝘂𝗰𝗵𝗲𝗻\n𝗭𝘂𝘁𝗮𝘁𝗲𝗻 (für 4 Personen):\n- ½ l Milch\n- 1 ½ TL Backpulver\n- Mehl: 250 g\n- eine Prise Salz\n- etwas Butter zum Braten\nZubereitung:\n1. Alles verrühren.\n2. Portionsweise ausbacken.`);
  assert.equal(r.title, 'Pfannkuchen');
  assert.equal(r.servings, 4);
  assert.deepEqual(r.ingredients.map(line), ['½ l Milch', '1½ TL Backpulver', '250 g Mehl', '1 Prise Salz', 'etwas Butter zum Braten']);
  assert.deepEqual(r.steps, ['Alles verrühren.', 'Portionsweise ausbacken.']);
  assert.equal(P.toBring(r.ingredients, 2, catalog).find(x => x.label === 'Milch').spec, '1 l');
  assert.equal(P.toBring(r.ingredients, 1, catalog).find(x => x.label === 'Butter').itemId, 'Butter');
});

t('Englisches Rezept', () => {
  const r = run('Garlic Pasta\nIngredients:\n2 cups cream\n1 tbsp olive oil\n3 cloves garlic\nInstructions:\nBoil pasta. Mix.');
  assert.deepEqual(r.ingredients.map(line), ['2 Tassen cream', '1 EL olive oil', '3 Zehen garlic']);
});

t('Nährwerte landen nicht auf der Einkaufsliste', () => {
  const r = run('Protein Bowl\n450 kcal | 35 g Protein\nZutaten\n200 g Magerquark\n30 g Proteinpulver\n35 g Eiweiß pro Portion\nZubereitung\nMischen.');
  assert.deepEqual(r.ingredients.map(line), ['200 g Magerquark', '30 g Proteinpulver']);
});

t('Videoantwort: fehlende Mengen bleiben leer, Schätzung nur auf Wunsch', () => {
  const r = P.fromVideo('```json\n' + JSON.stringify({ rezept: true, titel: 'Apfel-Streuselkuchen', portionen: '12', zutaten: [{ gruppe: 'Mürbteig', menge: '', ueblich: '300 g', name: 'Mehl' }, { gruppe: 'Creme', menge: '500 g', name: 'Topfen' }, { gruppe: 'Mürbteig', menge: '', ueblich: '1 Prise', name: 'Salz' }, { name: '' }, null], schritte: ['Mehl und Salz mischen.', 5, null] }) + '\n```');
  assert.deepEqual(r.ingredients.map(i => i.group + '/' + line(i)), ['Mürbteig/Mehl', 'Mürbteig/Salz', 'Creme/500 g Topfen']);
  assert.equal(r.missing, 2); assert.equal(r.servings, 12);
  const u = P.withUsual(r.ingredients);
  assert.deepEqual(u.map(line), ['300 g Mehl (geschätzt)', '1 Prise Salz (geschätzt)', '500 g Topfen']);
  const b = P.toBring(u, 1, catalog); assert.equal(b[0].label, 'Mehl'); assert.equal(b[0].spec, '300 g');
  assert.equal(P.fromVideo('{"rezept":false}'), null); assert.equal(P.fromVideo('Unsinn'), null); assert.equal(P.fromVideo('{"zutaten":[]}'), null);
});

t('Rezeptseite mit Rezeptdaten', () => {
  const r = P.fromPage({ heading: 'x', recipe: { name: 'Omas Käsekuchen', description: 'Cremig.', yield: '12 | 12 Stücke', time: 'PT1H30M', ingredients: ['200 g Mehl', '1.000 g Quark', '0.5 TL Backpulver', '1 Pck. Vanillezucker', 'n. B. Salz und Pfeffer', 'Zucker 150 g', '2 Zwiebel(n)', 'Für die Streusel:', '100 g Butter , kalt', 'evtl. Zimt'], steps: ['Für den Teig:', 'Alles verkneten.', '2. Backen.'] } });
  assert.deepEqual(r.ingredients.map(i => i.group + '/' + line(i)), ['/200 g Mehl', '/1000 g Quark', '/½ TL Backpulver', '/1 Pck. Vanillezucker', '/Salz', '/Pfeffer', '/150 g Zucker', '/2 Zwiebel(n)', 'Streusel/100 g Butter , kalt', 'Streusel/evtl. Zimt']);
  assert.equal(r.servings, 12); assert.equal(r.notes, 'Gesamtzeit: 1 Std. 30 Min.'); assert.deepEqual(r.steps, ['Für den Teig:', 'Alles verkneten.', 'Backen.']);
  const b = P.toBring(r.ingredients, 1, catalog); assert.equal(b.find(x => x.label === 'Quark').spec, '1 kg'); assert.equal(b.find(x => /^Butter/.test(x.label)).spec, '100 g'); assert(b.some(x => x.label === 'Zwiebeln'));
});

t('Kein Rezept im Text', () => {
  const r = run('Was man mit Blätterteig alles machen kann. #food');
  assert.equal(r.ingredients.length, 0);
  assert.equal(P.parse('').ingredients.length, 0);
});

t('Bearbeiten und wieder einlesen verändert nichts', () => {
  const r = P.parse('Kuchen\nZutaten:\n1 1/2 TL Zimt\n3-4 Äpfel\n1/3 Tasse Öl\nFür die Creme:\n200 g Quark\nSalz');
  const back = P.textToIngredients(P.ingredientsToText(r.ingredients));
  assert.deepEqual(back.map(i => i.group + line(i)), r.ingredients.map(i => i.group + line(i)));
});

t('Bring: Bezeichnungen werden dem Bring-Katalog zugeordnet', () => {
  const b = P.toBring(P.textToIngredients('200 ml Sahne\n2 große Zwiebeln\n1 kg Kartoffeln\n500 g Kartoffeln\n1 Granatapfel (die Kerne)'), 1, catalog);
  assert.equal(b[0].itemId, 'Rahm');
  assert.equal(b[1].label, 'Zwiebeln');
  assert.equal(b[2].spec, '1½ kg');
  assert.equal(b[3].label.startsWith('Granat'), true);
});

t('Richtigen Text auf der Seite wählen, nicht den verwandter Videos', () => {
  const full = 'Zutaten für den Vorteig: 200 ml Milch 1 Würfel Hefe 150 g Mehl und so weiter';
  assert.equal(P.pickText({ description: 'Zutaten für den Vorteig: 200 ml Milch 1 Würfel…', texts: ['Torte 3 Eier 200 g Zucker 400 g Mehl 5 EL Kakao viel länger als alles andere hier auf der Seite', full] }), full);
  assert.equal(P.pickText({ caption: 'A\nB' }), 'A\nB');
  assert.equal(P.pickText({ description: '2M views, 31K likes, 373 comments, 6.4K shares, Facebook Reels from Küche: Zutaten: 1 Ei', texts: [] }), 'Zutaten: 1 Ei');
  assert.equal(P.pickText({ description: '12 likes, 3 comments - koch on December 9, 2026: "Suppe\n1 l Wasser"', texts: [] }), 'Suppe\n1 l Wasser');
});
console.log(n + ' Tests bestanden, ' + bad + ' Fehler');
process.exit(bad ? 1 : 0);
