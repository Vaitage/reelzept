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
  var r = { title: meta('og:title') || document.title, description: meta('og:description') || meta('description'), image: meta('og:image'), author: '', caption: '', texts: [], selection: String(window.getSelection() || ''), ready: false };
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
  return r;
})()
