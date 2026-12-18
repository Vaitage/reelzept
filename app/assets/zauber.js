/* Designs „Sternenzelt“ und „Zauberwald“, selbst gezeichnet. Nutzt die Helfer aus wiese.js */
(function () {
  'use strict';
  var D = window.Deko, H = D.helfer, el = H.el, hide = H.hide, tier = H.tier;
  var BOW = ['#f2617a', '#ff9d5c', '#ffd35a', '#6fcf97', '#5ab4f0', '#a77be8'];
  function r1(x) { return Math.round(x * 10) / 10; }
  function star(x, y, r, c, extra) {
    var p = '', i, a, q;
    for (i = 0; i < 10; i++) { a = Math.PI * (i / 5 - .5); q = i % 2 ? r * .5 : r; p += (i ? 'L' : 'M') + r1(x + Math.cos(a) * q) + ' ' + r1(y + Math.sin(a) * q); }
    return '<path d="' + p + 'z" fill="' + c + '" stroke="' + c + '" stroke-width="' + r1(r * .28) + '" stroke-linejoin="round" ' + (extra || '') + '/>';
  }
  function glint(x, y, r, c, extra) { var k = r * .16; return '<path d="M' + x + ' ' + (y - r) + 'Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y + 'Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) + 'Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y + 'Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + 'z" fill="' + c + '" ' + (extra || '') + '/>'; }
  function cloud(x, y, s, c) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M8 24a9 9 0 0 1 1 -18 13 13 0 0 1 24 -1 10 10 0 0 1 17 6 7 7 0 0 1 0 13z" fill="' + c + '"/>'; }
  function tw(i) { return 'class="funkeln f' + i % 4 + '"'; }
  function pick(id, n) { var k = 0, i; for (i = 0; i < id.length; i++) k = (k * 31 + id.charCodeAt(i)) % 997; return k % n; }
  function rain(make, count) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var d = hide(el('party', '')), i, p;
    for (i = 0; i < count; i++) {
      p = el('blatt', '<svg viewBox="0 0 24 24">' + make(i) + '</svg>');
      p.style.left = (i * 37 % 100) + '%'; p.style.animationDelay = (i * 53 % 700) + 'ms'; p.style.animationDuration = 1900 + (i * 91 % 900) + 'ms';
      d.append(p);
    }
    document.body.append(d);
    setTimeout(function () { d.remove(); }, 3600);
  }

  /* ---------- Sternenzelt ---------- */
  var rays = '', i; for (i = 0; i < 12; i++) rays += '<path d="M36 4l5 11h-10z" transform="rotate(' + i * 30 + ' 36 36)" fill="' + (i % 2 ? '#ffb02e' : '#ffd35a') + '" stroke="' + (i % 2 ? '#ffb02e' : '#ffd35a') + '" stroke-width="2" stroke-linejoin="round"/>';
  var SUN = '<svg viewBox="0 0 72 72"><g class="strahlen">' + rays + '</g><circle cx="36" cy="36" r="19" fill="#ffc93c"/><circle cx="26" cy="41" r="3.500" fill="#ff9d5c"/><circle cx="46" cy="41" r="3.500" fill="#ff9d5c"/><circle cx="29.500" cy="34" r="2.300" fill="#4a2a10"/><circle cx="42.500" cy="34" r="2.300" fill="#4a2a10"/><path d="M30 41q6 6 12 0" stroke="#4a2a10" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg>';
  var MOON = '<svg viewBox="0 0 72 72"><path d="M44 8a29 29 0 1 0 20 42a25 25 0 0 1 -20 -42z" fill="#ffe9a8"/><circle cx="24" cy="50" r="3.600" fill="#f5d27c"/><circle cx="18" cy="34" r="2.500" fill="#f5d27c"/><path d="M27 33q3.500 3.500 7 0" stroke="#4a3a6b" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M31 44q4 3 8 1" stroke="#4a3a6b" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="27" cy="40" r="3" fill="#ffb9a0"/><path d="M15 24Q26 12 42 8Q24 -8 5 8q4 2 6 5 3 5 4 11z" fill="#6f7be0"/><path d="M15 24.500Q26 12.500 42 8.500" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="6" cy="9" r="4.500" fill="#fff"/></svg>';
  var ROCKET = '<svg viewBox="0 0 60 34"><path class="feuer" d="M13 11L1 17l12 6z" fill="#ffb02e"/><path d="M15 9l-7 -6h13zM15 25l-7 6h13z" fill="#e5484d"/><path d="M12 8h22q16 2 22 9q-6 7 -22 9H12q-4 -9 0 -18z" fill="#fff"/><path d="M43 10q8 2 13 7q-5 5 -13 7q3 -7 0 -14z" fill="#e5484d"/><circle cx="31" cy="17" r="5.500" fill="#6f7be0"/><circle cx="31" cy="17" r="3.300" fill="#cfe6ff"/></svg>';
  var UFO = '<svg viewBox="0 0 60 40"><path d="M17 17a13 14 0 0 1 26 0z" fill="#cfe6ff"/><circle cx="30" cy="12" r="5" fill="#7ed08a"/><circle cx="28.300" cy="11.500" r="1" fill="#17332a"/><circle cx="31.700" cy="11.500" r="1" fill="#17332a"/><path d="M28.500 14q1.500 1.300 3 0" stroke="#17332a" stroke-width="1" fill="none" stroke-linecap="round"/><ellipse cx="30" cy="21" rx="27" ry="8" fill="#a77be8"/><ellipse cx="30" cy="18.500" rx="20" ry="3.500" fill="#c7a6f5"/><circle cx="12" cy="22" r="2.200" fill="#ffd35a"/><circle cx="24" cy="25.500" r="2.200" fill="#ffd35a"/><circle cx="36" cy="25.500" r="2.200" fill="#ffd35a"/><circle cx="48" cy="22" r="2.200" fill="#ffd35a"/></svg>';
  function planet(x, y, r, c, c2, ring) {
    return (ring ? '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r * 1.75 + '" ry="' + r * .5 + '" fill="none" stroke="' + ring + '" stroke-width="' + r1(r * .2) + '" transform="rotate(-18 ' + x + ' ' + y + ')"/>' : '') +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/><circle cx="' + r1(x - r * .35) + '" cy="' + r1(y - r * .3) + '" r="' + r1(r * .24) + '" fill="' + c2 + '"/><circle cx="' + r1(x + r * .3) + '" cy="' + r1(y + r * .32) + '" r="' + r1(r * .3) + '" fill="' + c2 + '"/><circle cx="' + r1(x + r * .4) + '" cy="' + r1(y - r * .4) + '" r="' + r1(r * .13) + '" fill="' + c2 + '"/>' +
      (ring ? '<path d="M' + r1(x - r * 1.75) + ' ' + y + 'a' + r * 1.75 + ' ' + r * .5 + ' 0 0 0 ' + r * 3.5 + ' 0" fill="none" stroke="' + ring + '" stroke-width="' + r1(r * .2) + '" transform="rotate(-18 ' + x + ' ' + y + ')"/>' : '');
  }
  function sky(kind) {
    var id = kind + Math.floor(Math.random() * 1e6), s = '<defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset=".3" stop-color="#ffc7a8"/><stop offset=".52" stop-color="#8d6bc4"/><stop offset=".72" stop-color="#2d2f74"/><stop offset="1" stop-color="#171a4a"/></linearGradient></defs>';
    var P, k;
    if (kind === 'kopf') {
      s += '<path d="M0 0h390v132H0z" fill="url(#' + id + ')"/>' + cloud(86, 22, .8, '#fff') + cloud(4, 80, .9, '#ffffffcc') + cloud(120, 70, .6, '#ffe3d4');
      P = [[196, 26, 3.5], [226, 58, 5], [214, 94, 3], [252, 20, 4.5], [262, 84, 4], [286, 46, 3], [372, 18, 4], [376, 78, 5], [352, 112, 3], [246, 116, 3], [296, 108, 5]];
      for (k = 0; k < P.length; k++) s += k % 3 ? star(P[k][0], P[k][1], P[k][2], '#ffe27a', tw(k)) : glint(P[k][0], P[k][1], P[k][2] * 1.5, '#fff', tw(k));
    } else {
      s += '<path d="M0 40q100 -34 200 -10t190 -8v110H0z" fill="#20235c"/><path d="M0 108q60 -22 140 -8t140 -2 110 -2v36H0z" fill="#3a3d8f"/><path d="M0 120q90 -16 190 -2t200 -4v18H0z" fill="#4d51ad"/>';
      s += '<path d="M60 112l26 -38 26 38z" fill="#ffb02e"/><path d="M86 74l-10 38h20z" fill="#7a3d12"/><path d="M86 74v-9" stroke="#ffe9a8" stroke-width="2.500"/><path d="M86 64l11 3.500-11 3.500z" fill="#e5484d"/>' + planet(330, 68, 14, '#ff9d7a', '#e77f5e', '#ffe27a');
      P = [[30, 64, 4], [132, 52, 5], [168, 78, 3.5], [214, 60, 5], [252, 82, 3], [286, 52, 4], [372, 50, 3.5], [196, 40, 3]];
      for (k = 0; k < P.length; k++) s += k % 2 ? star(P[k][0], P[k][1], P[k][2], '#ffe27a', tw(k)) : glint(P[k][0], P[k][1], P[k][2] * 1.5, '#fff', tw(k));
    }
    return '<svg class="bild" viewBox="0 0 390 132" preserveAspectRatio="xMidYMax slice">' + s + '</svg>';
  }
  D.sterne = {
    words: { home: 'Rezepthimmel', empty: 'Hier ist noch Platz für Sternstunden', read: 'Die Rakete holt dein Rezept …', video: 'Die Sterne schauen das Video …', saved: 'Steht in den Sternen!' },
    header: function (toast) {
      var d = el('wiese kopf', sky('kopf')); hide(d.firstChild);
      d.append(tier('sonne', SUN, 'Sonne', ['Guten Morgen!', 'Heute wird gebrutzelt!', 'Sonnige Grüße aus der Küche!'], toast, 'huepf'), tier('mond', MOON, 'Mond', ['Chrrr … pssst!', 'Nur noch fünf Minuten …', 'Mitternachtssnack?'], toast, 'huepf'),
        tier('rakete', ROCKET, 'Rakete', ['3, 2, 1 … Essen fassen!', 'Zisch!'], toast), hide(el('schnuppe', '')));
      return d;
    },
    footer: function (toast) { var d = el('wiese fuss', sky('fuss')); hide(d.firstChild); d.append(tier('ufo', UFO, 'Ufo', ['Wir kommen in Hunger!', 'Bitte einmal Erdbeeren.', 'Piep, piep!'], toast)); return d; },
    pot: function (id) {
      var C = [['#ff9d7a', '#e77f5e', '#ffe27a'], ['#7fb2f0', '#5f93d6', ''], ['#b795f0', '#9674d6', '#ffc7d9'], ['#7ed0a0', '#5fb384', ''], ['#ffc93c', '#eba91f', '#8fd0ff']], c = C[pick(id, 5)];
      return hide(el('pic topf', '<svg viewBox="0 0 72 72">' + star(12, 16, 4, '#ffc93c') + star(60, 58, 3.5, '#ffc93c') + glint(58, 14, 5, '#8d8fe0') + planet(36, 37, c[2] ? 16 : 20, c[0], c[1], c[2]) + '</svg>', 'span'));
    },
    spinner: function () { return hide(el('blumenrad', SUN)); },
    preview: function () { return '<svg class="bild" viewBox="0 0 154 92" preserveAspectRatio="xMidYMid slice"><g transform="scale(.7)">' + sky('kopf').replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('M0 0h390', 'M-60 0h390') + '</g><g transform="translate(4 8) scale(.72)">' + SUN.replace(/<\/?svg[^>]*>/g, '') + '</g><g transform="translate(96 14) scale(.68)">' + MOON.replace(/<\/?svg[^>]*>/g, '') + '</g></svg>'; },
    party: function () { rain(function (i) { return i % 3 ? star(12, 12, 8, i % 2 ? '#ffc93c' : '#ffe27a') : glint(12, 12, 11, '#8d8fe0'); }, 24); }
  };

  /* ---------- Zauberwald ---------- */
  var UNI = '<svg viewBox="0 0 84 74"><path d="M15 38q-13 -2 -12 13 0 8 -3 12 10 0 11 -11 1 -8 8 -8z" fill="#ff9fc4"/><path d="M14 42q-8 1 -7 11 0 7 -3 11 8 -2 8 -11 0 -5 5 -6z" fill="#8fd0ff"/>' +
    '<g class="hufe"><path d="M20 50v17M30 52v15M45 52v15M54 50v17" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/><path d="M20 66.500v1.500M30 66.500v1.500M45 66.500v1.500M54 66.500v1.500" stroke="#c9a6ee" stroke-width="7.500" stroke-linecap="round"/></g>' +
    '<path d="M16 46q0 -13 15 -13h13q6 0 8 -8l2 -8q2 -8 11 -8 7 0 9 6l6 9q3 6 -3 8 -5 1 -10 -2 -6 -1 -7 5l-1 9q-1 12 -14 12H30Q16 56 16 46z" fill="#fff"/><path d="M72 30q3 4 8 1 3 -2 1 -6l-2 -3q-7 1 -7 8z" fill="#ffd9e6"/>' +
    '<path d="M65 10l8 -13 1 15z" fill="#ffc93c" transform="translate(0 3)"/><path d="M67 9l6 2M69 5l4.500 1.500" stroke="#e79a1f" stroke-width="1.300"/><path d="M57 11l-1 -9 7 6z" fill="#fff"/><path d="M58 9l-.5 -4 3.500 3z" fill="#ffb9d2"/>' +
    '<path d="M64 8q-9 -3 -12 5 -6 2 -5 9 -6 3 -4 10 -3 4 0 8 7 0 8 -7 5 -3 3 -8 6 -3 4 -8 5 -3 6 -9z" fill="#b98cf0"/><path d="M62 9q-7 0 -8 6 -5 3 -3 8 -5 4 -3 10 5 -2 4 -7 5 -4 3 -8 5 -3 7 -9z" fill="#ff9fc4"/>' +
    '<circle cx="69" cy="19" r="2" fill="#3a2150"/><path d="M67 15.800l-1.500 -1.300M69.500 15.500v-1.800" stroke="#3a2150" stroke-width="1.100" stroke-linecap="round"/><circle cx="68" cy="25" r="2.300" fill="#ffb9d2"/><path d="M75 29q2 1 3.500 -.5" stroke="#3a2150" stroke-width="1.200" fill="none" stroke-linecap="round"/></svg>';
  var FAIRY = '<svg viewBox="0 0 64 70"><g class="fluegelchen" fill="#cfeeff" stroke="#8fc7ee" stroke-width="1.300"><path d="M30 32Q12 4 4 14t24 22z"/><path d="M34 32Q52 4 60 14T36 36z"/><path d="M30 36Q8 40 13 50t17 -10z"/><path d="M34 36q22 4 17 14t-17 -10z"/></g>' +
    '<path d="M28 54l-3 11M36 54l3 11" stroke="#ffd7bd" stroke-width="3.500" stroke-linecap="round"/><path d="M24.500 65.500h-2M39.500 65.500h2" stroke="#b45fd0" stroke-width="3.500" stroke-linecap="round"/>' +
    '<path d="M28 34L18 41M36 34l11 -6" stroke="#ffd7bd" stroke-width="3.500" stroke-linecap="round"/><path d="M28 30h8l8 22 -5 3 -3.500 -3 -3.500 4 -3.500 -4 -3.500 3 -5 -3z" fill="#f27ab5"/><path d="M28 30h8l1.500 5h-11z" fill="#ffb3d6"/>' +
    '<circle cx="32" cy="8" r="5.500" fill="#e8873c"/><circle cx="32" cy="20" r="10.500" fill="#ffd7bd"/><path d="M21.500 22Q19 8 32 8.500T42.500 22Q41 15 34 14.500 25 15 21.500 22z" fill="#e8873c"/><circle cx="28" cy="20.500" r="1.500" fill="#3a2150"/><circle cx="36" cy="20.500" r="1.500" fill="#3a2150"/><circle cx="25.500" cy="24" r="1.900" fill="#ffb0a8"/><circle cx="38.500" cy="24" r="1.900" fill="#ffb0a8"/><path d="M29.500 24.500q2.500 2.500 5 0" stroke="#3a2150" stroke-width="1.300" fill="none" stroke-linecap="round"/>' +
    '<path d="M47 28l7 -9" stroke="#b98cf0" stroke-width="2.200" stroke-linecap="round"/>' + star(56, 16, 5.5, '#ffc93c', 'class="funkeln f1"') + '</svg>';
  function bow(x, y, r, w) { return BOW.map(function (c, n) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r1(r - n * w) + '" fill="none" stroke="' + c + '" stroke-width="' + (w + .4) + '"/>'; }).join(''); }
  function tree(x, y, s, c, c2) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-4 0l1.500 -18h5L4 0z" fill="#a9744f"/><circle cx="0" cy="-34" r="17" fill="' + c + '"/><circle cx="-11" cy="-24" r="11" fill="' + c + '"/><circle cx="11" cy="-24" r="11" fill="' + c + '"/><circle cx="-6" cy="-38" r="4" fill="' + c2 + '"/><circle cx="8" cy="-28" r="3.500" fill="' + c2 + '"/></g>'; }
  function castle(x, y, s) {
    function t(a, w, h, c) { return '<path d="M' + a + ' 0v-' + h + 'h' + w + 'v' + h + 'z" fill="#fff3fb"/><path d="M' + (a - 2) + ' -' + h + 'l' + (w / 2 + 2) + ' -17 ' + (w / 2 + 2) + ' 17z" fill="' + c + '"/><path d="M' + (a + w / 2 - 2.2) + ' -' + (h - 13) + 'v-4a2.200 2.600 0 0 1 4.400 0v4z" fill="#a77be8"/>'; }
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + t(-9, 18, 44, '#a77be8') + t(-26, 14, 28, '#f27ab5') + t(12, 14, 32, '#5ab4f0') + '<path d="M-26 0v-16h52V0z" fill="#ffe3f2"/><path d="M-6 0v-7a6 7 0 0 1 12 0v7z" fill="#a9744f"/></g>';
  }
  function wood(kind) {
    var s = '', P, k;
    if (kind === 'kopf') {
      s = bow(168, 122, 108, 8.5) + castle(168, 104, .95) + cloud(20, 98, 1.15, '#fff') + cloud(232, 98, 1.25, '#fff') + cloud(318, 14, .8, '#ffffffcc');
      s += '<path class="wald2" d="M0 112q70 -20 150 -8t130 -4 110 4v28H0z"/>' + tree(362, 116, .9, '#f7a8d0', '#fff') + tree(330, 118, .62, '#9fd8c0', '#ffd35a') + tree(16, 118, .7, '#b79cf0', '#fff');
      s += '<path class="wald1" d="M0 122q90 -14 190 -3t200 -3v16H0z"/>';
      P = [[60, 26, 5], [26, 52, 4], [290, 60, 5], [226, 10, 4], [376, 52, 5], [96, 12, 3.5]];
    } else {
      s = bow(318, 126, 66, 6) + cloud(226, 102, .95, '#fff') + cloud(356, 104, .9, '#fff') + '<path class="wald2" d="M0 108q80 -22 170 -8t220 -2v34H0z"/>' + tree(34, 114, .95, '#9fd8c0', '#ffd35a') + tree(70, 117, .7, '#f7a8d0', '#fff') + H.mushroom(112, 118, .95) + H.mushroom(136, 119, .6) + '<path class="wald1" d="M0 120q90 -14 190 -3t200 -3v18H0z"/>';
      P = [[104, 62, 5], [150, 84, 4], [196, 54, 5], [20, 44, 4]];
    }
    for (k = 0; k < P.length; k++) s += glint(P[k][0], P[k][1], P[k][2] * 1.4, k % 2 ? '#ffc93c' : '#f27ab5', tw(k));
    return '<svg class="bild" viewBox="0 0 390 132" preserveAspectRatio="xMidYMax slice">' + s + '</svg>';
  }
  function heart(c) { return '<path d="M12 21Q1 12 4 6.500t8 1q5 -6 8 -1T12 21z" fill="' + c + '"/>'; }
  D.feen = {
    words: { home: 'Zauberküche', empty: 'Noch kein Zaubertrank im Buch', read: 'Die Feen holen dein Rezept …', video: 'Das Einhorn schaut das Video …', saved: 'Simsalabim, gespeichert!' },
    header: function (toast) {
      var d = el('wiese kopf', wood('kopf')); hide(d.firstChild);
      d.append(tier('einhorn', UNI, 'Einhorn', ['Wieherzauber!', 'Glitzer macht satt. Fast.', 'Gibt es das auch mit Streuseln?', 'Hüpf!'], toast, 'huepf'), tier('fee', FAIRY, 'Fee', ['Simsalabim!', 'Drei Wünsche: Pizza, Pasta, Pudding.', 'Pling!', 'Eine Prise Feenstaub dazu!'], toast));
      return d;
    },
    footer: function (toast) { var d = el('wiese fuss', wood('fuss')); hide(d.firstChild); d.append(tier('trab', UNI, 'Einhorn', ['Trab, trab, trab …', 'Ich rieche Kuchen!'], toast, 'huepf')); return d; },
    pot: function (id) {
      var c = BOW[pick(id, 6)];
      return hide(el('pic topf', '<svg viewBox="0 0 72 72">' + glint(14, 18, 6, '#ffc93c') + glint(60, 28, 5, '#f27ab5') + '<path d="M30 14h12v14q15 7 15 21 0 15 -21 15T15 49q0 -14 15 -21z" fill="#fff" stroke="#d9c6f2" stroke-width="2"/><path d="M19 44h34q5 17 -17 17.500T19 44z" fill="' + c + '"/><circle cx="30" cy="51" r="2.500" fill="#fff" opacity=".7"/><circle cx="41" cy="55" r="2" fill="#fff" opacity=".7"/><circle cx="38" cy="47" r="1.600" fill="#fff" opacity=".7"/><path d="M28 8h16v7H28z" fill="#a9744f"/></svg>', 'span'));
    },
    spinner: function () { return hide(el('blumenrad', '<svg viewBox="0 0 64 64">' + BOW.map(function (c, n) { return '<path d="M32 32L32 3A29 29 0 0 1 57.100 17.500z" fill="' + c + '" transform="rotate(' + n * 60 + ' 32 32)"/>'; }).join('') + star(32, 32, 11, '#fff') + '</svg>')); },
    preview: function () { return '<svg class="bild" viewBox="60 6 170 102" preserveAspectRatio="xMidYMid slice">' + wood('kopf').replace(/^<svg[^>]*>|<\/svg>$/g, '') + '<g transform="translate(70 52) scale(.82)">' + UNI.replace(/<\/?svg[^>]*>/g, '') + '</g></svg>'; },
    party: function () { rain(function (i) { return i % 3 === 0 ? heart(BOW[i % 6]) : i % 3 === 1 ? star(12, 12, 8, BOW[i % 6]) : glint(12, 12, 11, BOW[(i + 2) % 6]); }, 26); }
  };
})();
