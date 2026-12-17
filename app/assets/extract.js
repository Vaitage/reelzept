(function () {
  function text(root, skip) {
    var out = '';
    (function walk(n) {
      if (n.nodeType === 3) { out += n.nodeValue.replace(/\s+/g, ' '); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.tagName) || (skip && n.matches(skip))) return;
      if (n.tagName === 'BR') { out += '\n'; return; }
      if (n.tagName === 'IMG') { out += n.alt && n.alt.length < 6 ? n.alt : ''; return; }
      var block = /^(DIV|P|LI|H1|H2|H3)$/.test(n.tagName);
      if (block && out && !/\n$/.test(out)) out += '\n';
      for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
      if (block && !/\n$/.test(out)) out += '\n';
    })(root);
    return out.trim();
  }
  function meta(p) { var m = document.querySelector('meta[property="' + p + '"],meta[name="' + p + '"]'); return m ? m.content || '' : ''; }
  var r = { title: meta('og:title') || document.title, description: meta('og:description') || meta('description'), image: meta('og:image'), author: '', caption: '', texts: [], selection: String(window.getSelection() || ''), videos: [], url: location.href, ready: false };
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
