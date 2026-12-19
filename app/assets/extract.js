(function () {
  function text(root, skip) {
    var out = '';
    (function walk(n) {
      if (n.nodeType === 3) { out += n.nodeValue.replace(/\s+/g, ' '); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|BUTTON|SELECT|IFRAME|NAV|FOOTER|FORM)$/.test(n.tagName) || (skip && n.matches(skip))) return;
      if (n.tagName === 'BR') { out += '\n'; return; }
      if (n.tagName === 'IMG') { out += n.alt && n.alt.length < 6 ? n.alt : ''; return; }
      if (/^(TD|TH|SPAN|DD)$/.test(n.tagName) && out && !/\s$/.test(out)) out += ' ';
      var block = /^(DIV|P|LI|H[1-6]|TR|UL|OL|SECTION|ARTICLE|DT|LABEL)$/.test(n.tagName);
      if (block && out && !/\n$/.test(out)) out += '\n';
      for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
      if (block && !/\n$/.test(out)) out += '\n';
    })(root);
    return out.trim();
  }
  function meta(p) { var m = document.querySelector('meta[property="' + p + '"],meta[name="' + p + '"]'); return m ? m.content || '' : ''; }
  var r = { title: meta('og:title') || document.title, description: meta('og:description') || meta('description'), image: meta('og:image'), author: '', caption: '', texts: [], selection: String(window.getSelection() || ''), videos: [], url: location.href, ready: false };
  var social = /(^|\.)(instagram\.com|facebook\.com|fb\.watch)$/.test(location.hostname);

  /* ---------- Rezeptseiten im Internet ---------- */
  function plain(s) { // Rezeptdaten enthalten oft HTML und Zeichenkürzel wie &amp;
    if (s == null || typeof s === 'object') return '';
    s = String(s).replace(/<\s*(?:br|\/p|\/li|\/div)[^>]*>/gi, '\n');
    for (var k = 0; k < 2 && /[<&]/.test(s); k++) s = new DOMParser().parseFromString(s, 'text/html').body.textContent;
    return s.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n\s*/g, '\n').trim();
  }
  function list(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
  function kind(o, t) { return list(o && o['@type']).some(function (k) { return String(k).replace(/^.*[\/#:]/, '') === t; }); }
  function findRecipe(o, deep) {
    if (!o || typeof o !== 'object' || deep > 6) return null;
    if (kind(o, 'Recipe') && (o.recipeIngredient || o.ingredients)) return o;
    var v = Array.isArray(o) ? o : ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'hasPart'].map(function (k) { return o[k]; });
    for (var k = 0; k < v.length; k++) { var f = findRecipe(v[k], deep + 1); if (f) return f; }
    return null;
  }
  function steps(x, out) {
    list(x).forEach(function (s) {
      if (typeof s === 'string') plain(s).split('\n').forEach(function (l) { if (l.trim()) out.push(l.trim()); });
      else if (s && s.itemListElement) { if (s.name && kind(s, 'HowToSection')) out.push(plain(s.name).replace(/:?$/, ':')); steps(s.itemListElement, out); }
      else if (s && (s.text || s.name || s.description)) steps(plain(s.text || s.description || s.name), out);
    });
    return out;
  }
  function picUrl(x) { x = list(x)[0]; if (x && typeof x === 'object') x = x.url || x.contentUrl || x['@id']; x = list(x)[0]; try { return x ? new URL(x, location.href).href : ''; } catch (e) { return ''; } }
  function pageRecipe() {
    var found = null;
    [].forEach.call(document.querySelectorAll('script[type*="ld+json"]'), function (s) {
      if (found) return;
      var t = s.textContent.trim().replace(/^<!--|-->$/g, '').replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, ''), j;
      try { j = JSON.parse(t); } catch (e) { try { j = JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')); } catch (e2) { return; } }
      found = findRecipe(j, 0);
    });
    if (found) return {
      name: plain(found.name), description: plain(found.description), yield: list(found.recipeYield).concat(list(found.yield)).map(plain).join(' | '),
      ingredients: list(found.recipeIngredient || found.ingredients).map(plain).filter(Boolean), steps: steps(found.recipeInstructions, []),
      time: plain(found.totalTime) || plain(found.cookTime), image: picUrl(found.image) || r.image
    };
    var box = document.querySelector('[itemtype*="schema.org/Recipe"]');
    if (!box) return null;
    function all(p) { return [].slice.call(box.querySelectorAll('[itemprop~="' + p + '"]')); }
    function one(p) { var e = all(p)[0]; return e ? (e.getAttribute('content') || e.getAttribute('datetime') || text(e)) : ''; }
    var ing = all('recipeIngredient').concat(all('ingredients')).map(function (e) { return (e.getAttribute('content') || text(e)).replace(/\s+/g, ' ').trim(); }).filter(Boolean), im = all('image')[0];
    if (!ing.length) return null;
    return { name: one('name').split('\n')[0], description: one('description'), yield: one('recipeYield'), ingredients: ing, steps: all('recipeInstructions').reduce(function (a, e) { return steps(text(e), a); }, []), time: one('totalTime'), image: im ? picUrl(im.content || im.src || im.href) : r.image };
  }
  // Seiten ohne Rezeptdaten: Bereich rund um die sichtbare Überschrift „Zutaten“ nehmen
  function pageText() {
    var h = document.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,p,div,span,th'), num = /(?:^|\s)(?:\d|½|¼|¾)/g;
    for (var k = 0; k < h.length && k < 15000; k++) {
      var t = h[k].textContent.trim();
      if (t.length > 60 || !/^(?:die )?(?:zutaten|ingredients)(?![a-zäöü])/i.test(t)) continue;
      var e = h[k], best = null;
      while ((e = e.parentElement) && e !== document.documentElement) {
        var x = text(e);
        if (x.length > 15000) break;
        if (!best && (x.match(num) || []).length >= 2 && x.split('\n').length >= 3) best = x;
        if (best && /(?:^|\n)\s*(?:zubereitung|anleitung|und so|instructions|directions|method|so geht)/i.test(x)) { best = x; break; }
      }
      if (best) return best.slice(best.search(/(?:die )?(?:zutaten|ingredients)/i));
    }
    return '';
  }
  if (!social) {
    var h1 = document.querySelector('h1');
    r.site = location.hostname.replace(/^www\./, '');
    r.heading = (h1 && h1.textContent.replace(/\s+/g, ' ').trim()) || r.title;
    r.recipe = pageRecipe();
    if (r.recipe) { r.image = r.recipe.image || r.image; r.ready = document.readyState !== 'loading'; return r; }
    if (document.readyState === 'loading') return r;
    r.page = pageText();
    var now = Date.now(); // manche Seiten bauen das Rezept erst nach dem Laden auf
    window.reelzeptSince = window.reelzeptSince || now;
    r.ready = document.readyState === 'complete' && now - window.reelzeptSince > (r.page ? 2000 : 7000);
    return r;
  }

  var insta = /(^|\.)instagram\.com$/.test(location.hostname);
  var cap = insta && document.querySelector('.Caption');
  if (cap) {
    r.caption = text(cap, '.CaptionUsername,.CaptionComments');
    var u = document.querySelector('.CaptionUsername,.UsernameText'); r.author = u ? u.textContent.trim() : '';
    var i = document.querySelector('.EmbeddedMediaImage'); r.image = i ? i.src : r.image;
    r.ready = !!r.caption;
  } else {
    var qty = /\d\s*(?:g|gr|gram|gramm|kg|ml|l|el|tl|stück|prise|pck|päckchen|packung|cup|tbsp|tsp)(?![a-zäöüß])/gi, best = [];
    var all = document.querySelectorAll('div,span,h1,p');
    for (var k = 0; k < all.length && k < 8000; k++) {
      var t = all[k].textContent;
      if (t.length < 30 || t.length > 6000 || (t.match(qty) || []).length < 2) continue;
      if (best.length && best[best.length - 1].contains(all[k])) best[best.length - 1] = all[k]; else best.push(all[k]);
      if (best.length > 30) break;
    }
    // Beiträge mit einzelnen Zeilen-Elementen: gemeinsamen Behälter statt der letzten Zeile nehmen
    r.texts = best.map(function (e) {
      var p = e;
      while (p.parentElement && p.parentElement.textContent.length <= e.textContent.length * 4 + 200 && p.parentElement.textContent.length < 6000 && p.parentElement.children.length > 1 && !/^(ARTICLE|MAIN|BODY)$/.test(p.parentElement.tagName) && p === e) p = p.parentElement;
      var a = text(e), b = p === e ? a : text(p);
      return b.indexOf(a.slice(0, 20)) === 0 ? b : a;
    });
    var m = r.title.match(/^(.{2,60}?) (?:on|auf|bei) (?:Instagram|Facebook)/); if (m) r.author = m[1];
    r.ready = document.readyState === 'complete' && (r.description.length > 60 || r.texts.length > 0);
  }
  // Eingeklappten Facebook-Text einmal aufklappen und danach neu lesen
  if (/(^|\.)facebook\.com$/.test(location.hostname) && !window.reelzeptOpen) {
    var more = [].filter.call(document.querySelectorAll('[role=button]'), function (b) { return /^(mehr anzeigen|mehr ansehen|see more)$/i.test(b.textContent.trim()); });
    if (more.length) { window.reelzeptOpen = true; more.slice(0, 3).forEach(function (b) { b.click(); }); r.ready = false; }
  }
  // Videoadressen: aus den Seitendaten (am nächsten zur Beitragsnummer zuerst) und aus dem Videoelement
  var id = (location.pathname.match(/(?:reels?|videos|p|tv)\/(?:[^\/]+\/)?([\w-]{5,})/) || location.search.match(/[?&]v=(\d+)/) || [])[1], hits = [], ids = [];
  [].forEach.call(document.scripts, function (s, n) {
    var t = s.textContent, m, re = /\\*"(browser_native_sd_url|browser_native_hd_url|playable_url_quality_hd|playable_url|video_url|contentUrl)\\*"\s*:\s*\\*"(https?:.+?)\\*"/g;
    if (t.indexOf('.mp4') < 0) return;
    var at = [], p = -1;
    if (id) while ((p = t.indexOf(id, p + 1)) >= 0 && at.length < 500) at.push(p);
    while ((m = re.exec(t))) {
      var d = at.reduce(function (a, x) { return Math.min(a, Math.abs(x - m.index)); }, 1e9);
      hits.push({ u: m[2].replace(/\\+u0026/g, '&').replace(/\\+u0025/g, '%').replace(/\\+\//g, '/').replace(/&amp;/g, '&'), d: d, n: n * 1e7 + m.index, hd: /hd/.test(m[1]) ? 1 : 0 });
    }
  });
  hits.sort(function (a, b) { return Math.abs(a.d - b.d) > 3000 ? a.d - b.d : a.hd - b.hd || a.n - b.n; });
  hits.forEach(function (x) { if (/^https:\/\/[^\\"]+$/.test(x.u) && r.videos.indexOf(x.u) < 0) r.videos.push(x.u); });
  var v = document.querySelector('video');
  [].forEach.call(document.querySelectorAll('video'), function (e) { e.muted = true; });
  if (v && /^https:/.test(v.currentSrc || v.src)) r.videos.push(v.currentSrc || v.src);
  r.videos = r.videos.slice(0, 2);
  if (r.videos.length && document.readyState === 'complete' && !r.caption && (!window.reelzeptOpen || r.description)) r.ready = true;
  return r;
})()
