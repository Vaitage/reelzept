/* Design „Blümchenwiese“: alles selbst gezeichnet, keine Bilder von außen */
(function () {
  'use strict';
  var PINK = ['#f27aa5', '#ff9fbf', '#e0578c', '#ffc2d6', '#c98be0', '#ffb199', '#ffffff'];
  function n(x) { return Math.round(x * 10) / 10; }
  function petals(x, y, r, color, count, mid) {
    var s = '', i, a;
    for (i = 0; i < count; i++) {
      a = i * 360 / count;
      s += '<ellipse cx="' + n(x) + '" cy="' + n(y - r * .62) + '" rx="' + n(r * (count > 6 ? .24 : .4)) + '" ry="' + n(r * .5) + '" fill="' + color + '" transform="rotate(' + n(a) + ' ' + n(x) + ' ' + n(y) + ')"/>';
    }
    return s + '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r * .3) + '" fill="' + (mid || '#ffcf4d') + '"/>';
  }
  function leaf(x, y, l, deg, c) {
    return '<path d="M' + n(x) + ' ' + n(y) + 'q' + n(l * .5) + ' ' + n(-l * .42) + ' ' + n(l) + ' 0q' + n(-l * .5) + ' ' + n(l * .42) + ' ' + n(-l) + ' 0z" fill="' + c + '" transform="rotate(' + deg + ' ' + n(x) + ' ' + n(y) + ')"/>';
  }
  function stem(x, y, h, bend) { return '<path d="M' + x + ' ' + y + 'q' + bend + ' ' + n(-h / 2) + ' 0 ' + (-h) + '" stroke="#4f9d63" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; }
  function flower(x, y, h, r, color, count, bend) { return stem(x, y, h, bend || 4) + leaf(x + 1, y - h * .35, r * .9, -28, '#5fb274') + leaf(x - 1, y - h * .25, r * .8, 208, '#6fc184') + petals(x, y - h, r, color, count); }
  function tulip(x, y, h, color) {
    return stem(x, y, h, -3) + leaf(x, y - 3, h * .5, -68, '#5fb274') + leaf(x, y - 3, h * .42, 246, '#6fc184') +
      '<path transform="translate(' + x + ' ' + (y - h) + ')" d="M-9 -13l5 5 4 -8 4 8 5 -5q3 18 -9 18t-9 -18z" fill="' + color + '"/>';
  }
  function grass(x, y) { return '<path d="M' + x + ' ' + y + 'q-2 -9 -6 -12M' + x + ' ' + y + 'q0 -10 1 -15M' + x + ' ' + y + 'q2 -8 7 -11" stroke="#58a86c" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; }
  function mushroom(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-5 0q2 -8 0 -14h10q-2 6 0 14z" fill="#fff4e6"/><path d="M-15 -12q2 -16 15 -16t15 16q-15 5 -30 0z" fill="#e0476f"/><circle cx="-6" cy="-18" r="2.6" fill="#fff"/><circle cx="4" cy="-22" r="2.9" fill="#fff"/><circle cx="8.500" cy="-14.500" r="2" fill="#fff"/></g>';
  }
  var FACE = '<circle cx="34" cy="12.500" r="1.8" fill="#fff"/><circle cx="34.500" cy="12.700" r=".8" fill="#2b1420"/>';
  var BUG = '<svg viewBox="0 0 40 28"><g class="beine" stroke="#2b1420" stroke-width="2" stroke-linecap="round"><path d="M11 20l-3 5M19 21v5M26 20l3 5"/></g><path d="M33 8q1 -5 5 -5M31 8q-1 -4 1 -7" stroke="#2b1420" stroke-width="1.500" fill="none" stroke-linecap="round"/><circle cx="31" cy="14" r="6.500" fill="#2b1420"/><path d="M2 21.500c0 -11 5.500 -17.500 14 -17.500s14 6.500 14 17.500z" fill="#e5344e"/><path d="M16 4.600v16.400" stroke="#2b1420" stroke-width="1.500"/><circle cx="10" cy="11" r="2.300" fill="#2b1420"/><circle cx="7.500" cy="17.500" r="2" fill="#2b1420"/><circle cx="21.500" cy="10.500" r="2.300" fill="#2b1420"/><circle cx="23" cy="17.500" r="2" fill="#2b1420"/>' + FACE + '</svg>';
  var BEE = '<svg viewBox="0 0 40 30"><g class="fluegel" fill="#fff" stroke="#f2b7cd" stroke-width="1"><ellipse cx="17" cy="8" rx="6" ry="8" transform="rotate(-18 17 8)"/><ellipse cx="24" cy="8" rx="5" ry="7" transform="rotate(14 24 8)"/></g><ellipse cx="20" cy="19" rx="13" ry="9" fill="#ffcb45"/><path d="M14 13v12M20 11.700v14.600M26 13v12" stroke="#3a2230" stroke-width="3.200"/><circle cx="32" cy="18" r="6" fill="#3a2230"/><circle cx="34" cy="17" r="1.700" fill="#fff"/><path d="M34 13q1 -5 4 -5" stroke="#3a2230" stroke-width="1.500" fill="none" stroke-linecap="round"/></svg>';
  var SNAIL = '<svg viewBox="0 0 48 32"><path d="M4 30q2 -6 12 -6h16q4 0 4 -8 0 -6 5 -6t5 6q0 14 -10 14z" fill="#f6c79b"/><path d="M39 11l-2 -7M43 11l2 -7" stroke="#f6c79b" stroke-width="2" stroke-linecap="round"/><circle cx="37" cy="3.500" r="1.800" fill="#4a2036"/><circle cx="45" cy="3.500" r="1.800" fill="#4a2036"/><path d="M40 19q2 2 4 0" stroke="#4a2036" stroke-width="1.300" fill="none" stroke-linecap="round"/><circle cx="20" cy="16" r="12" fill="#d9679a"/><path d="M20 16q3 -3 4 1t-5 4 -6 -6 8 -7 9 9" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg>';
  var BUTTERFLY = '<svg viewBox="0 0 40 34"><g class="falter"><path d="M19 17Q8 -3 3 7t16 12Q4 18 7 27t12 -6z" fill="#c98be0"/><path d="M21 17Q32 -3 37 7T21 19q15 -1 12 8t-12 -6z" fill="#ff9fbf"/><circle cx="9" cy="10" r="2" fill="#fff"/><circle cx="31" cy="10" r="2" fill="#fff"/></g><path d="M20 12v14M20 12q-1 -5 -4 -6M20 12q1 -5 4 -6" stroke="#4a2036" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

  function el(cls, html, tag) { var e = document.createElement(tag || 'div'); e.className = cls; e.innerHTML = html; return e; }
  function hide(e) { e.setAttribute('aria-hidden', 'true'); return e; }

  function scene(kind) {
    var g = '<path class="huegel2" d="M0 96q70 -38 150 -18t130 -10 110 14v68H0z"/><path class="huegel1" d="M0 116q90 -26 190 -8t200 -6v48H0z"/>';
    var f = kind === 'kopf' ? [
      tulip(24, 118, 34, '#e0578c'), flower(52, 116, 52, 15, PINK[1], 5), grass(74, 114), flower(98, 112, 34, 12, PINK[6], 9, -4), mushroom(128, 114, 1),
      grass(158, 112), flower(184, 113, 46, 14, PINK[4], 5, -5), tulip(212, 115, 30, '#ffb199'), grass(238, 116), flower(264, 116, 60, 17, PINK[0], 5, 6), flower(296, 115, 36, 12, PINK[3], 8),
      tulip(322, 114, 40, '#c98be0'), mushroom(346, 114, .75), flower(370, 112, 50, 14, PINK[6], 9, -4)
    ] : [
      grass(20, 118), flower(46, 116, 40, 13, PINK[6], 9), tulip(76, 114, 32, '#ffb199'), mushroom(108, 114, .9), flower(252, 115, 48, 15, PINK[0], 5), grass(280, 116),
      tulip(306, 115, 36, '#e0578c'), flower(336, 114, 34, 12, PINK[4], 5, -4), flower(366, 112, 52, 14, PINK[1], 5, 5)
    ];
    return '<svg class="bild" viewBox="0 0 390 132" preserveAspectRatio="xMidYMax slice">' + g + f.join('') + '</svg>';
  }

  // Tierchen zum Antippen. Mit how = 'huepf' bleibt es da und hüpft, sonst fliegt es kurz weg.
  function tier(cls, html, label, says, toast, how) {
    var b = el('tier ' + cls, html, 'button'), n = 0, go = how || 'weg';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', function () {
      if (b.classList.contains(go)) return;
      b.classList.add(go);
      toast(says[n++ % says.length]);
      setTimeout(function () { b.classList.remove(go); }, how ? 900 : 5200);
    });
    return b;
  }

  window.Deko = { helfer: { el: el, hide: hide, tier: tier, mushroom: mushroom } };
  window.Deko.blume = {
    words: { home: 'Rezeptwiese', empty: 'Hier ist noch Platz zum Pflanzen', read: 'Die Bienen holen dein Rezept …', video: 'Die Käfer schauen das Video …', saved: 'Eingepflanzt!' },
    header: function (toast) {
      var d = el('wiese kopf', scene('kopf'));
      hide(d.firstChild);
      d.append(tier('kaefer', BUG, 'Marienkäfer', ['Krabbel, krabbel!', 'Huch, der kitzelt!', 'Punkt, Punkt, Punkt … alle noch da.', 'Der Käfer hat auch Hunger.', 'Bringt Glück beim Kochen!'], toast), tier('biene', BEE, 'Biene', ['Summ, summ!'], toast), hide(el('falterweg', BUTTERFLY)));
      return d;
    },
    footer: function (toast) {
      var d = el('wiese fuss', scene('fuss'));
      hide(d.firstChild);
      d.append(tier('schnecke', SNAIL, 'Schnecke', ['Nur keine Eile …'], toast));
      return d;
    },
    // Platzhalter ohne Foto: jedes Rezept bekommt seine eigene Blume im Topf
    pot: function (id) {
      var k = 0, i; for (i = 0; i < id.length; i++) k = (k * 31 + id.charCodeAt(i)) % 997;
      var top = k % 3 === 0 ? tulip(36, 48, 24, PINK[k % 6]) : flower(36, 48, 25, 13, PINK[k % 7], k % 3 === 1 ? 5 : 9, 3);
      return hide(el('pic topf', '<svg viewBox="0 0 72 72">' + top + '<path d="M22 46h28l-4 19H26z" fill="#d9825f"/><path d="M19 42h34v7H19z" fill="#e79a78"/></svg>', 'span'));
    },
    spinner: function () { return hide(el('blumenrad', '<svg viewBox="0 0 64 64">' + petals(32, 32, 28, '#f27aa5', 6) + '</svg>')); },
    preview: function () { return '<svg class="bild" viewBox="200 30 130 102" preserveAspectRatio="xMidYMax slice">' + scene('kopf').replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</svg>'; },
    party: function () {
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      var d = hide(el('party', '')), i, p;
      for (i = 0; i < 22; i++) {
        p = el('blatt', '<svg viewBox="0 0 24 24">' + (i % 4 ? '<path d="M12 2q9 8 0 20q-9 -12 0 -20z" fill="' + PINK[i % 5] + '"/>' : petals(12, 12, 11, PINK[i % 7], 5)) + '</svg>');
        p.style.left = (i * 37 % 100) + '%';
        p.style.animationDelay = (i * 53 % 700) + 'ms';
        p.style.animationDuration = 1900 + (i * 91 % 900) + 'ms';
        d.append(p);
      }
      document.body.append(d);
      setTimeout(function () { d.remove(); }, 3600);
    }
  };
})();
