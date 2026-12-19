(function () {
  'use strict';
  var P = window.Parser, view = document.getElementById('view'), sheet = document.getElementById('sheet'), toastEl = document.getElementById('toast');
  var db = { recipes: [] }, info = { version: '', versionCode: 0, bring: false }, stack = [], query = '', update = null;

  /* ---------- Verbindung zum Android-Teil ---------- */
  var calls = {}, nr = 0;
  function nat(method, args) {
    return new Promise(function (ok, fail) {
      var id = ++nr;
      calls[id] = [ok, fail];
      window.Native.call(id, method, JSON.stringify(args || {}));
    });
  }
  window.App = {
    cb: function (id, ok, data) { var c = calls[id]; delete calls[id]; if (c) c[ok ? 0 : 1](ok ? data : new Error(String(data))); },
    shared: function () { takeShared(); },
    progress: function (t) { var e = document.getElementById('progress'); if (e) e.textContent = t; },
    toast: toast,
    dark: setDark,
    back: function () {
      if (!sheet.hidden) { closeSheet(); return true; }
      if (stack.length > 1) { if (top().leave && !top().leave()) return true; stack.pop(); render(); return true; }
      return false;
    }
  };
  function setDark(d) { if (d) document.documentElement.setAttribute('data-dark', ''); else document.documentElement.removeAttribute('data-dark'); }

  /* ---------- Design ---------- */
  var theme = '';
  function setTheme(t) { theme = window.Deko[t] && t !== 'helfer' ? t : ''; if (theme) document.documentElement.setAttribute('data-theme', theme); else document.documentElement.removeAttribute('data-theme'); }
  setTheme((location.search.match(/[?&]t=([a-z]+)/) || [])[1]);
  setDark(/[?&]dark/.test(location.search));
  function say(normal, key) { return theme ? window.Deko[theme].words[key] : normal; }
  function party() { if (theme) window.Deko[theme].party(); }
  function spinner() { return theme ? window.Deko[theme].spinner() : h('div', { class: 'spin' }); }

  /* ---------- kleine Helfer ---------- */
  function h(tag, attrs) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) {
      if (k === 'on') e.addEventListener('click', attrs.on);
      else if (k === 'value') e.value = attrs.value;
      else if (attrs[k] === true) e.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    for (var i = 2; i < arguments.length; i++) (Array.isArray(arguments[i]) ? arguments[i] : [arguments[i]]).forEach(function (c) {
      if (c != null && c !== false) e.append(c);
    });
    return e;
  }
  var ICONS = {
    back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6', cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
    share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', pot: 'M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h20M9 6V4M15 6V4'
  };
  function icon(n) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[n]); s.append(p); return s;
  }
  function iconBtn(n, label, on) { return h('button', { class: 'icon', 'aria-label': label, on: on }, icon(n)); }
  function btn(label, on, cls, ic) { return h('button', { class: 'btn ' + (cls || ''), on: on }, ic && icon(ic), label); }
  var tt;
  function toast(t) { toastEl.textContent = t; toastEl.className = 'on'; clearTimeout(tt); tt = setTimeout(function () { toastEl.className = ''; }, 3800); }
  function errText(e) {
    var m = String(e && e.message || e);
    if (m === 'offline') return 'Keine Internetverbindung.';
    if (m === 'timeout') return 'Die Seite hat nicht rechtzeitig geantwortet.';
    if (m === 'login') return 'E-Mail oder Passwort stimmt nicht.';
    if (m === 'geminikey') return 'Google nimmt den Gemini-Schlüssel nicht an. Prüfe ihn in den Einstellungen.';
    if (m.indexOf('novideo') === 0) return 'An das Video selbst komme ich bei diesem Beitrag nicht heran' + m.slice(7) + '.';
    if (m === 'relogin') return 'Bitte neu bei Bring anmelden.';
    return m;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function save() { return nat('save', { data: JSON.stringify(db) }).catch(function (e) { toast('Speichern hat nicht geklappt: ' + errText(e)); throw e; }); }
  function find(id) { return db.recipes.find(function (r) { return r.id === id; }); }
  function img(r, cls) { return h('img', { class: cls, src: 'img/' + r.image + '.jpg', alt: '' }); }
  function grow(t) { function f() { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; } t.addEventListener('input', f); setTimeout(f, 0); return t; }

  /* ---------- Navigation ---------- */
  function top() { return stack[stack.length - 1]; }
  function push(s) { stack.push(s); render(); }
  function replace(s) { stack[stack.length - 1] = s; render(); }
  function render() { closeSheet(); view.textContent = ''; top().draw(); if (theme && top() !== home) view.append(window.Deko[theme].footer(toast)); window.scrollTo(0, 0); }
  function goHome() { stack = [home]; }
  function openSheet() { var d = h('div', { role: 'dialog', 'aria-modal': 'true' }); sheet.textContent = ''; sheet.append(d); sheet.hidden = false; return d; }
  function closeSheet() { sheet.hidden = true; sheet.textContent = ''; }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  function back() { window.App.back(); }

  /* ---------- Übersicht ---------- */
  var home = {
    draw: function () {
      view.append(h('div', { class: 'top' }, h('h1', {}, say('Rezepte', 'home')), iconBtn('gear', 'Einstellungen', function () { push(settings); })));
      if (theme) view.append(window.Deko[theme].header(toast));
      if (update) view.append(h('div', { class: 'note' }, h('b', {}, 'Version ' + update.versionName + ' ist da'), update.notes ? h('p', { class: 'small' }, update.notes) : null, btn('Jetzt aktualisieren', install)));
      var list = h('div');
      if (!db.recipes.length) {
        view.append(h('div', { class: 'empty' }, h('h2', {}, say('Hol dir das erste Rezept', 'empty')),
          h('ol', {}, h('li', {}, 'In Instagram, Facebook oder auf einer Rezeptseite im Browser auf „Teilen“ tippen.'), h('li', {}, 'In der App-Liste „Reelzept“ wählen.'), h('li', {}, 'Zutaten kurz prüfen und speichern.')),
          h('p', { class: 'dim' }, 'Du kannst auch einen Link oder einen Rezepttext einfügen.')));
      } else {
        var s = h('input', { type: 'search', placeholder: 'Rezept oder Zutat suchen', 'aria-label': 'Suchen', value: query });
        s.addEventListener('input', function () { query = s.value; fill(); });
        view.append(s, list);
        fill();
      }
      view.append(h('button', { class: 'fab', on: addSheet }, icon('plus'), 'Rezept'));
      function fill() {
        list.textContent = '';
        var q = query.trim().toLowerCase();
        var hits = db.recipes.filter(function (r) {
          return !q || (r.title + ' ' + (r.tags || []).join(' ') + ' ' + r.ingredients.map(function (i) { return i.name; }).join(' ')).toLowerCase().indexOf(q) >= 0;
        });
        hits.forEach(function (r) {
          list.append(h('button', { class: 'item', on: function () { push(detail(r.id)); } },
            r.image ? img(r, 'pic') : theme ? window.Deko[theme].pot(r.id) : h('span', { class: 'pic' }, icon('pot')),
            h('span', {}, h('b', {}, r.title), h('span', { class: 'dim small' }, r.ingredients.length + (r.ingredients.length === 1 ? ' Zutat' : ' Zutaten') + (r.author ? ' · ' + r.author : '')))));
        });
        if (!hits.length) list.append(h('p', { class: 'dim', style: null }, 'Nichts gefunden.'));
      }
    }
  };

  function addSheet() {
    var d = openSheet(), t = grow(h('textarea', { rows: 4, placeholder: 'Link zum Reel oder zur Rezeptseite, oder der ganze Rezepttext', 'aria-label': 'Link oder Rezepttext' }));
    d.append(h('h2', {}, 'Rezept hinzufügen'), t, btn('Übernehmen', function () { if (t.value.trim()) { closeSheet(); intake(t.value); } }),
      btn('Leer anlegen', function () { closeSheet(); push(editor(blank())); }, 'alt'));
    t.focus();
  }

  /* ---------- Geteiltes verarbeiten ---------- */
  function blank() { return { id: uid(), title: '', description: '', servings: null, ingredients: [], steps: [], notes: '', tags: [], url: '', author: '', image: '', created: Date.now() }; }
  function cleanUrl(u) {
    u = u.replace(/[)\].,"'»“]+$/, '');
    if (/instagram\.com/i.test(u)) return u.replace(/[?#].*$/, '');
    u = u.replace(/#:~:text=.*$/, '');
    return u.replace(/([?&])(?:gclid|srsltid|mibextid|fbclid|igsh|utm_[a-z]+)=[^&#]*/g, '$1').replace(/[?&]+$/, '');
  }
  function takeShared() { nat('takeShared').then(function (t) { if (t) { goHome(); intake(t); } }); }
  function intake(text) {
    if (text === 'video:') return watch({}, null);
    var m = text.match(/https?:\/\/[^\s]+/), rest = text.replace(/https?:\/\/[^\s]+/g, '').trim();
    var parsed = rest.length > 40 ? P.parse(rest) : null;
    if (parsed && (parsed.ingredients.length >= 2 || !m)) return review(parsed, { url: m ? cleanUrl(m[0]) : '' });
    if (!m) return review(P.parse(text), {});
    var url = cleanUrl(m[0]), have = db.recipes.find(function (r) { return r.url === url; });
    if (have) { goHome(); push(detail(have.id)); toast('Dieses Rezept hast du schon.'); return; }
    read(url);
  }
  function review(p, meta) {
    var r = Object.assign(blank(), p, meta);
    r.isNew = true;
    push(editor(r));
  }
  function read(url) {
    var stop = false, screen = {
      leave: function () { stop = true; nat('cancelPost'); return true; },
      draw: function () {
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Abbrechen', back)), h('div', { class: 'empty' }, spinner(), h('h2', {}, say(social(url) ? 'Ich lese den Beitrag …' : 'Ich lese die Seite …', 'read')), h('p', { class: 'dim' }, 'Das dauert meist nur ein paar Sekunden.')));
      }
    };
    push(screen);
    nat('readPost', { url: url }).then(function (f) { if (!stop) take(f, url); }, function (e) { if (!stop) replace(failed(url, errText(e))); });
  }
  function social(u) { return /^https?:\/\/(?:[^\/]+\.)?(?:instagram\.com|facebook\.com|fb\.watch|fb\.me)(?:\/|$)/i.test(u || ''); }
  /* Rezept von einer Internetseite */
  function takePage(found, url) {
    var p = P.fromPage(found), real = /^https?:/.test(found.url || '') ? cleanUrl(found.url) : url;
    if (!p.ingredients.length) return replace(failed(url, '', p));
    var have = db.recipes.find(function (r) { return r.url === real; });
    if (have) { goHome(); push(detail(have.id)); toast('Dieses Rezept hast du schon.'); return; }
    var r = Object.assign(blank(), p, { url: real, author: found.site, isNew: true });
    replace(editor(r));
    picture(r, found);
  }
  function take(found, url) {
    if (found.site) return takePage(found, url);
    var p = P.parse(P.pickText(found), { author: found.author });
    if (found.url && !/\/login|\/embed\/|checkpoint/.test(found.url)) found.real = found.url.replace(/[?&](?:mibextid|fbclid|igsh|rdid|share_url)=[^#]*/, '');
    found.link = url;
    if (!p.ingredients.length) return info.gemini ? watch(found, p, true) : replace(failed(url, '', p, found));
    var r = Object.assign(blank(), p, { url: url, author: found.author || '', isNew: true });
    replace(editor(r, found));
    picture(r, found);
  }
  function picture(r, found) {
    if (found.image) nat('saveImage', { url: found.image, id: r.id }).then(function () {
      r.image = r.id;
      var kept = find(r.id);
      if (kept) { kept.image = r.id; save(); if (top().id === r.id) render(); } else if (top().recipe === r) top().showImage();
      else nat('deleteImage', { id: r.id });
    }, function () { });
  }
  /* Video ansehen lassen: entweder aus dem Beitrag oder ein direkt geteiltes Video */
  function watch(found, p, instead) {
    if (!info.gemini) return keyForm(openSheet(), function () { watch(found, p, instead); });
    var stop = false, screen = {
      leave: function () { stop = true; nat('cancelPost'); return true; },
      draw: function () {
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Abbrechen', back)), h('div', { class: 'empty' }, spinner(), h('h2', {}, say('Ich werte das Video aus …', 'video')),
          h('p', { class: 'dim', id: 'progress', role: 'status' }, found.link ? 'Ich suche das Video im Beitrag …' : 'Ich öffne das Video …'), h('p', { class: 'dim small' }, 'Das kann eine Minute dauern. Lass die App so lange offen.')));
      }
    };
    if (instead) replace(screen); else push(screen);
    var caption = found.link ? P.pickText(found) : '';
    (found.link ? nat('findVideo', { url: found.real || found.link }) : Promise.resolve(null)).then(function (v) {
      if (stop) throw new Error('abgebrochen');
      return nat('analyse', { videos: v || undefined, prompt: P.videoPrompt(caption) });
    }).then(function (answer) {
      if (stop) return;
      var q = P.fromVideo(answer);
      if (!q) return replace(failed(found.link || '', '', p, found, 'In diesem Video hat Gemini kein Rezept erkannt.'));
      var r = Object.assign(blank(), q, { tags: p && p.tags || [], url: found.link || '', author: found.author || '', isNew: true });
      delete r.missing;
      replace(editor(r, null, q));
      picture(r, found);
    }).catch(function (e) { if (!stop) replace(failed(found.link || '', errText(e), p, found, '', true)); });
  }
  function keyForm(d, done) {
    var k = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Schlüssel einfügen', 'aria-label': 'Gemini-Schlüssel' }), err = h('p', { class: 'small', role: 'alert' });
    var b = btn('Prüfen und speichern', function () {
      if (!k.value.trim()) return;
      b.disabled = true; err.textContent = '';
      nat('geminiKey', { key: k.value.trim() }).then(function () { info.gemini = true; k.value = ''; closeSheet(); done(); }, function (e) { b.disabled = false; err.textContent = e.message === 'geminikey' ? 'Google nimmt diesen Schlüssel nicht an. Kopiere ihn noch einmal vollständig.' : errText(e); });
    });
    d.textContent = '';
    d.append(h('h2', {}, 'Videos auswerten lassen'), h('p', {}, 'Google Gemini hört sich das Video an und schreibt das Rezept auf. Dafür brauchst du einmalig einen kostenlosen Schlüssel.'),
      btn('Schlüssel bei Google holen', function () { nat('openUrl', { url: 'https://aistudio.google.com/apikey' }).catch(function (e) { toast(errText(e)); }); }, 'alt'), h('div', { class: 'gap' }), k, err, b,
      h('div', { class: 'gap' }), h('p', { class: 'dim small' }, 'Das Video wird zu Google hochgeladen und nach der Auswertung gelöscht. In der Gratis-Stufe darf Google Inhalte zur Verbesserung seiner Produkte nutzen. Teile also keine privaten Videos. Der Schlüssel bleibt verschlüsselt auf dem Handy.'));
  }
  function failed(url, why, p, found, title, tried) {
    var page = url && !social(url);
    return {
      draw: function () {
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Zurück', back)), h('div', { class: 'empty' },
          h('h2', {}, title || (tried ? 'Das Video ließ sich nicht auswerten' : why ? (page ? 'Die Seite ließ sich nicht lesen' : 'Der Beitrag ließ sich nicht lesen') : page ? 'Kein Rezept auf dieser Seite erkannt' : 'Keine Zutaten im Beitragstext')),
          h('p', {}, why || (title ? 'Vielleicht steht es in den Kommentaren.' : page ? 'Vielleicht ist es eine Übersicht mit mehreren Rezepten, oder die Seite zeigt das Rezept erst nach einer Anmeldung.' : 'Vielleicht wird das Rezept nur im Video gesagt.')),
          found ? btn(tried || title ? 'Noch einmal versuchen' : 'Video auswerten', function () { watch(found, p, true); }) : null,
          tried ? h('p', { class: 'note small' }, 'Ausweg: Nimm das Reel mit der Bildschirmaufnahme samt Ton auf und teile die Aufnahme mit Reelzept.') : null,
          page ? h('p', { class: 'dim' }, 'Siehst du das Rezept auf der Seite? Öffne sie, markiere Zutaten und Zubereitung mit dem Finger und tippe oben auf „Text übernehmen“.') : url ? h('p', { class: 'dim' }, 'Steht das Rezept doch im Text? Öffne den Beitrag, klappe den Text mit „mehr“ auf und tippe oben auf „Text übernehmen“. Du kannst auch nur das Rezept markieren.') : null,
          url && btn(page ? 'Seite öffnen' : 'Beitrag öffnen', function () {
            nat('openPost', { url: url }).then(function (f) {
              if (!f) return;
              if (f.site && !f.selection) { var w = P.fromPage(f); if (w.ingredients.length) return takePage(f, url); }
              var q = f.selection ? P.parse(f.selection, { author: f.author }) : P.parse(P.pickText(f), { author: f.author });
              if (!q.ingredients.length && !f.selection) return toast('Auch hier keine Zutaten gefunden. Markiere das Rezept und versuche es noch einmal.');
              var r = Object.assign(blank(), q, { url: url, author: f.author || '', isNew: true });
              replace(editor(r));
            }, function (e) { toast(errText(e)); });
          }, found ? 'alt' : ''),
          btn('Text einfügen', addSheet, 'alt'),
          btn('Von Hand eintragen', function () { replace(editor(Object.assign(blank(), p || {}, { url: url, isNew: true }))); }, 'alt')));
      }
    };
  }

  /* ---------- Bearbeiten ---------- */
  function editor(r, found, vid) {
    var title = h('input', { value: r.title, placeholder: 'Name des Rezepts', id: 'f1' }),
      desc = grow(h('textarea', { rows: 2, value: r.description, id: 'f2' })),
      serv = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 99, value: r.servings || '', placeholder: 'z. B. 4', id: 'f3' }),
      ing = grow(h('textarea', { rows: 4, value: P.ingredientsToText(r.ingredients), placeholder: '200 g Mehl\n2 Eier\nSalz', id: 'f4' })),
      steps = grow(h('textarea', { rows: 3, value: r.steps.join('\n\n'), id: 'f5' })),
      notes = grow(h('textarea', { rows: 2, value: r.notes || '', id: 'f6' })),
      pic = h('div'), dirty = false;
    var s = {
      recipe: r,
      showImage: function () { pic.textContent = ''; if (r.image) pic.append(img(r, 'hero')); },
      leave: function () {
        if (!dirty && !r.isNew) return true;
        var d = openSheet();
        d.append(h('h2', {}, r.isNew ? 'Rezept verwerfen?' : 'Änderungen verwerfen?'), btn('Weiter bearbeiten', closeSheet),
          btn('Verwerfen', function () { closeSheet(); if (r.isNew && r.image) nat('deleteImage', { id: r.image }); stack.pop(); render(); }, 'bad'));
        return false;
      },
      draw: function () {
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Zurück', back)), pic, h('h1', {}, r.isNew ? 'Kurz prüfen' : 'Bearbeiten'));
        s.showImage();
        if (vid && vid.missing) {
          var box = h('div', { class: 'note' }, h('p', {}, vid.missing === 1 ? 'Bei einer Zutat nennt das Video keine Menge.' : 'Bei ' + vid.missing + ' Zutaten nennt das Video keine Menge.'), btn('Übliche Mengen einsetzen', function () {
            ing.value = P.ingredientsToText(P.withUsual(P.textToIngredients(ing.value).map(function (i) {
              var o = i.qty == null && r.ingredients.find(function (x) { return x.name === i.name && x.usual; });
              if (o) i.usual = o.usual;
              return i;
            }))); ing.dispatchEvent(new Event('input', { bubbles: true })); box.textContent = 'Die geschätzten Mengen sind mit „(geschätzt)“ markiert.';
          }, 'alt'));
          view.append(box);
        }
        if (found && found.link) view.append(btn('Stattdessen das Video auswerten', function () { watch(found, r, true); }, 'alt'));
        function f(id, label, el, hint) { view.append(h('label', { class: 'f', for: id }, label)); if (hint) view.append(h('p', { class: 'small dim' }, hint)); view.append(el); }
        f('f1', 'Name', title);
        f('f4', 'Zutaten', ing, 'Eine Zutat pro Zeile. Zwischenüberschriften enden mit Doppelpunkt.');
        f('f3', 'Portionen', serv);
        f('f5', 'Zubereitung', steps, 'Leerzeile trennt die Schritte.');
        f('f2', 'Beschreibung', desc);
        f('f6', 'Notizen', notes);
        view.append(h('div', { class: 'foot' }, btn('Speichern', store)));
        view.addEventListener('input', function () { dirty = true; }, { once: true });
      }
    };
    function store() {
      var name = title.value.trim();
      if (!name) { toast('Gib dem Rezept noch einen Namen.'); title.focus(); return; }
      var isNew = r.isNew || !find(r.id), n = Object.assign({}, r, {
        title: name, description: desc.value.trim(), servings: parseInt(serv.value, 10) || null, ingredients: P.textToIngredients(ing.value),
        steps: steps.value.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean), notes: notes.value.trim()
      });
      delete n.isNew;
      if (isNew) db.recipes.unshift(n); else db.recipes[db.recipes.indexOf(find(r.id))] = n;
      save().then(function () {
        toast(say('Gespeichert', 'saved')); party();
        if (isNew) { goHome(); push(detail(n.id)); } else { stack.pop(); render(); }
      }, function () { if (isNew) db.recipes.shift(); });
    }
    return s;
  }

  /* ---------- Rezept ansehen ---------- */
  function detail(id) {
    var factor = 1;
    return {
      id: id,
      draw: function () {
        var r = find(id), list = h('div'), lab = h('span'), n = r.servings || 1, base = r.servings || 1;
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Zurück', back), h('div', { class: 'row' },
          iconBtn('share', 'Als Text teilen', function () { nat('shareText', { text: asText(r, factor), title: r.title }); }),
          iconBtn('edit', 'Bearbeiten', function () { push(editor(r)); }), iconBtn('trash', 'Löschen', ask))));
        if (r.image) view.append(img(r, 'hero'));
        view.append(h('h1', {}, r.title));
        if (r.author || r.url) view.append(h('p', { class: 'dim small' }, r.author || ''));
        if (r.description) view.append(h('p', { class: 'text' }, r.description));
        if (r.ingredients.length) {
          n = Math.round(base * factor);
          view.append(h('div', { class: 'row' }, h('h2', {}, 'Zutaten'), h('div', { class: 'step' }, iconBtn('minus', 'Weniger', function () { if (n > 1) { n--; show(); } }), lab, iconBtn('plus', 'Mehr', function () { if (n < 99) { n++; show(); } }))), list);
          show();
        }
        if (r.steps.length) view.append(h('h2', {}, 'Zubereitung'), h('ol', { class: 'steps' }, r.steps.map(function (s) { return h('li', { class: 'text' }, s); })));
        if (r.notes) view.append(h('h2', {}, 'Notizen'), h('p', { class: 'text' }, r.notes));
        if (r.url) view.append(btn('Originalbeitrag öffnen', function () { nat('openUrl', { url: r.url }).catch(function (e) { toast(errText(e)); }); }, 'alt'));
        if (r.ingredients.length) view.append(h('div', { class: 'foot' }, btn('Zutaten zu Bring', function () { bringSheet(r, factor); }, 'bring', 'cart')));
        function show() {
          factor = n / base;
          lab.textContent = r.servings ? n + (n === 1 ? ' Portion' : ' Portionen') : n + '× Menge';
          list.textContent = '';
          var g = null, ul;
          r.ingredients.forEach(function (i) {
            if (i.group !== g) { g = i.group; if (g) list.append(h('h3', {}, g)); ul = h('ul', { class: 'ing' }); list.append(ul); }
            ul.append(h('li', {}, h('span', { class: 'q' }, P.fmtQty(i, factor)), h('span', { class: 'n' }, i.name)));
          });
        }
        function ask() {
          var d = openSheet();
          d.append(h('h2', {}, '„' + r.title + '“ löschen?'), h('p', { class: 'dim' }, 'Das lässt sich nicht rückgängig machen.'), btn('Behalten', closeSheet),
            btn('Löschen', function () {
              var at = db.recipes.indexOf(r);
              db.recipes.splice(at, 1);
              save().then(function () { if (r.image) nat('deleteImage', { id: r.image }); goHome(); render(); toast('Gelöscht'); }, function () { db.recipes.splice(at, 0, r); });
            }, 'bad'));
        }
      }
    };
  }
  function asText(r, f) {
    var g = null, o = [r.title, ''];
    r.ingredients.forEach(function (i) { if (i.group !== g) { g = i.group; if (g) o.push(g + ':'); } o.push((P.fmtQty(i, f) + ' ' + i.name).trim()); });
    if (r.steps.length) o.push('', 'Zubereitung:', r.steps.join('\n'));
    if (r.url) o.push('', r.url);
    return o.join('\n');
  }

  /* ---------- Bring ---------- */
  function loginForm(d, done) {
    var m = h('input', { type: 'email', autocomplete: 'username', placeholder: 'E-Mail', 'aria-label': 'E-Mail' }), p = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Passwort', 'aria-label': 'Passwort' });
    var err = h('p', { class: 'small', role: 'alert' }), b = btn('Anmelden', function () {
      if (!m.value.trim() || !p.value) return;
      b.disabled = true; err.textContent = '';
      nat('bringLogin', { email: m.value.trim(), password: p.value }).then(function () { info.bring = true; p.value = ''; done(); }, function (e) { b.disabled = false; err.textContent = errText(e); });
    });
    d.textContent = '';
    d.append(h('h2', {}, 'Mit Bring verbinden'), h('p', { class: 'dim small' }, 'Einmal mit deinem Bring-Konto anmelden. Das Passwort wird nur zur Anmeldung an Bring geschickt und nicht gespeichert. Wer sich bei Bring über Google oder Apple anmeldet, muss dort zuerst ein Passwort festlegen.'), m, h('div', { class: 'gap' }), p, err, b);
  }
  function bringSheet(r, factor) {
    var d = openSheet();
    if (!info.bring) return loginForm(d, function () { bringSheet(r, factor); });
    var items = P.toBring(r.ingredients, factor, window.BRING_CATALOG), boxes = [];
    d.append(h('h2', {}, 'Auf die Einkaufsliste'));
    var sel = h('select', { 'aria-label': 'Bring-Liste' }, h('option', {}, 'Listen werden geladen …')), go = btn('', send, 'bring', 'cart');
    var txt = document.createTextNode(''); go.append(txt); go.disabled = true;
    d.append(sel);
    items.forEach(function (it) {
      var c = h('input', { type: 'checkbox' }); c.checked = !it.basic; c.addEventListener('change', count); boxes.push(c);
      d.append(h('label', { class: 'check' }, c, h('span', {}, it.label), h('span', { class: 'dim small' }, it.spec)));
    });
    d.append(h('div', { class: 'stick' }, go));
    count();
    function count() { var n = boxes.filter(function (b) { return b.checked; }).length; txt.data = n === 1 ? '1 Zutat hinzufügen' : n + ' Zutaten hinzufügen'; go.disabled = !n || !sel.dataset.ok; }
    nat('bringLists').then(function (ls) {
      sel.textContent = '';
      ls.forEach(function (l) { sel.append(h('option', { value: l.listUuid }, l.name)); });
      if (db.list && ls.some(function (l) { return l.listUuid === db.list; })) sel.value = db.list;
      if (ls.length) sel.dataset.ok = '1';
      count();
    }, fail);
    function fail(e) {
      if (e.message === 'relogin') { info.bring = false; loginForm(d, function () { bringSheet(r, factor); }); return; }
      if (!sel.dataset.ok) sel.options[0].textContent = 'Listen nicht geladen';
      toast(errText(e)); count();
    }
    function send() {
      go.disabled = true;
      var pick = items.filter(function (_, i) { return boxes[i].checked; }).map(function (i) { return { itemId: i.itemId, spec: i.spec }; });
      nat('bringAdd', { list: sel.value, items: pick }).then(function () {
        db.list = sel.value; save();
        d.textContent = ''; party();
        d.append(h('h2', {}, pick.length === 1 ? '1 Zutat steht auf der Liste' : pick.length + ' Zutaten stehen auf der Liste'), btn('Bring öffnen', function () { closeSheet(); nat('openBring').catch(function (e) { toast(errText(e)); }); }, 'bring', 'cart'), btn('Fertig', closeSheet, 'alt'));
      }, fail);
    }
  }

  /* ---------- Einstellungen ---------- */
  var settings = {
    draw: function () {
      view.append(h('div', { class: 'bar' }, iconBtn('back', 'Zurück', back)), h('h1', {}, 'Einstellungen'), h('h2', {}, 'Design'), designs(), h('h2', {}, 'Bring'));
      if (info.bring) view.append(h('p', { class: 'dim' }, 'Verbunden' + (info.bringMail ? ' als ' + info.bringMail : '') + '.'), btn('Abmelden', function () { nat('bringLogout').then(function () { info.bring = false; render(); }); }, 'alt'));
      else view.append(h('p', { class: 'dim' }, 'Noch nicht verbunden.'), btn('Mit Bring verbinden', function () { loginForm(openSheet(), function () { nat('info').then(function (i) { info = i; render(); toast('Mit Bring verbunden'); }); }); }));
      view.append(h('h2', {}, 'Videos auswerten'));
      if (info.gemini) view.append(h('p', { class: 'dim' }, 'Gemini ist eingerichtet. Reels ohne Rezept im Text werden automatisch ausgewertet.'), btn('Schlüssel entfernen', function () { nat('geminiKey', { key: '' }).then(function () { info.gemini = false; render(); }); }, 'alt'));
      else view.append(h('p', { class: 'dim' }, 'Für Reels, in denen das Rezept nur gesagt wird.'), btn('Gemini einrichten', function () { keyForm(openSheet(), function () { render(); toast('Gemini ist eingerichtet'); }); }));
      view.append(h('h2', {}, 'Sicherung'), h('p', { class: 'dim' }, db.recipes.length + (db.recipes.length === 1 ? ' Rezept' : ' Rezepte') + ' auf diesem Handy. Die Sicherung ist eine Datei, die du überall ablegen kannst.'),
        btn('Sicherung speichern', function () { nat('exportBackup').then(function (ok) { if (ok) toast('Sicherung gespeichert'); }, function (e) { toast(errText(e)); }); }, 'alt'),
        btn('Sicherung einlesen', restore, 'alt'));
      view.append(h('h2', {}, 'Version ' + info.version), update ? h('p', {}, 'Version ' + update.versionName + ' ist verfügbar.') : h('p', { class: 'dim' }, 'Updates kommen von GitHub.'),
        update ? btn('Jetzt aktualisieren', install) : btn('Nach Update suchen', function (e) { var b = e.currentTarget; b.disabled = true; b.textContent = 'Ich frage bei GitHub nach …'; check(true).then(function () { b.disabled = false; b.textContent = 'Nach Update suchen'; }); }, 'alt'));
    }
  };
  function designs() {
    function card(name, label, hint, art) {
      var on = theme === name, p = h('span', { class: 'probe ' + (name || 'klassisch'), 'aria-hidden': 'true' });
      if (art) p.innerHTML = art; else p.append(h('i'), h('i'), h('i'));
      return h('button', { class: 'design', role: 'radio', 'aria-checked': on ? 'true' : 'false', on: function () {
        if (theme === name) return;
        nat('theme', { name: name }).then(function () { setTheme(name); info.theme = name; render(); party(); }, function (e) { toast(errText(e)); });
      } }, p, h('b', {}, label), h('span', { class: 'small dim' }, hint));
    }
    return h('div', { class: 'designs', role: 'radiogroup', 'aria-label': 'Design' },
      card('', 'Klassisch', 'Grün und schlicht'), card('blume', 'Blümchenwiese', 'Rosa mit Käferlis', window.Deko.blume.preview()),
      card('sterne', 'Sternenzelt', 'Sonne, Mond und Sterne', window.Deko.sterne.preview()), card('feen', 'Zauberwald', 'Einhörner und Feen', window.Deko.feen.preview()));
  }
  function restore() {
    nat('importBackup').then(function (t) {
      if (!t) return;
      var add = 0;
      (t.recipes || []).forEach(function (r) {
        if (!r || typeof r.id !== 'string' || !/^[a-z0-9]{6,40}$/.test(r.id) || typeof r.title !== 'string' || !Array.isArray(r.ingredients) || !Array.isArray(r.steps) || find(r.id)) return;
        r.image = r.image === r.id ? r.id : '';
        r.ingredients = r.ingredients.filter(function (i) { return i && typeof i.name === 'string'; });
        db.recipes.push(r); add++;
      });
      db.recipes.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
      return save().then(function () { render(); toast(add ? add + (add === 1 ? ' Rezept' : ' Rezepte') + ' übernommen' : 'Alle Rezepte waren schon da.'); });
    }, function (e) { toast(errText(e)); });
  }
  function check(loud) {
    return nat('checkUpdate').then(function (u) {
      if (u && u.versionCode > info.versionCode) { update = u; if (top() === home || top() === settings) render(); }
      else if (loud) toast('Du hast die neueste Version.');
    }, function (e) { if (loud) toast(errText(e)); });
  }

  /* ---------- Update sichtbar machen ---------- */
  function size(b) { return b >= 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(b ? 1 : 0, Math.round(b / 1e3)) + ' KB'; }
  function secs(ms) { return (ms / 1000).toFixed(1).replace('.', ',') + ' s'; }
  function install() {
    if (top().updating) return;
    var names = { connect: 'Verbindung zu GitHub', load: 'Herunterladen', check: 'Datei prüfen', install: 'Installieren' }, order = Object.keys(names);
    var rows, bar, fill, signal, foot, st, ticker, dead = false;
    var screen = {
      updating: true,
      leave: function () { dead = true; clearInterval(ticker); nat('cancelUpdate'); return true; },
      draw: function () {
        rows = {};
        var list = h('ol', { class: 'ablauf' });
        order.forEach(function (k) {
          var note = h('span', { class: 'small dim' }), li = h('li', {}, h('span', { class: 'punkt', 'aria-hidden': 'true' }), h('div', {}, h('b', {}, names[k]), note));
          if (k === 'load') { fill = h('i'); bar = h('div', { class: 'balken', role: 'progressbar', 'aria-label': 'Fortschritt', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill); li.lastChild.append(bar); }
          rows[k] = { li: li, note: note }; list.append(li);
        });
        signal = h('p', { class: 'note small', role: 'status', 'aria-live': 'polite', hidden: true }); foot = h('div');
        view.append(h('div', { class: 'bar' }, iconBtn('back', 'Zurück', back)), h('h1', {}, 'Update' + (update ? ' auf ' + update.versionName : '')), list, signal, foot);
        begin();
      }
    };
    function mark(k, state, text) { rows[k].li.className = state; if (text != null) rows[k].note.textContent = text; }
    function warn(t) { signal.hidden = !t; signal.textContent = t || ''; }
    function buttons() { foot.textContent = ''; foot.append.apply(foot, arguments); }
    function begin() {
      st = { now: 'connect', last: Date.now(), from: 0, net: '', got: 0, total: 0 };
      order.forEach(function (k) { mark(k, '', ''); });
      width(0); warn(''); mark('connect', 'an', 'Wird aufgebaut …');
      buttons(btn('Abbrechen', back, 'alt'));
      clearInterval(ticker); ticker = setInterval(tick, 500);
      nat('installUpdate').catch(function (e) { if (!dead) stopped(e); });
    }
    function width(p) { fill.style.width = p + '%'; bar.setAttribute('aria-valuenow', Math.round(p)); }
    function tick() {
      if (dead || (st.now !== 'connect' && st.now !== 'load')) return;
      var quiet = Date.now() - st.last;
      if (st.net === 'aus') warn('Kein Internet. Schalte WLAN oder mobile Daten ein, ich versuche es weiter.');
      else if (quiet > 3000) warn('Seit ' + Math.round(quiet / 1000) + ' Sekunden kommt nichts an. Wahrscheinlich ist der Empfang gerade schlecht.');
      else if (st.speed && st.speed < 30000 && st.total - st.got > 60000) warn('Schwacher Empfang, es geht nur langsam voran.');
      else if (!st.again) warn('');
    }
    window.App.update = function (u) {
      if (dead || top() !== screen) return;
      if (u.net) st.net = u.net;
      if (u.phase !== 'retry') { st.last = Date.now(); if (u.phase !== 'connect') st.again = false; }
      if (u.phase === 'connect') mark('connect', 'an', u.net === 'aus' ? 'Kein Internet' : 'Wird aufgebaut über ' + u.net + ' …');
      else if (u.phase === 'retry') { st.again = true; st.last = Date.now(); st.from = 0; warn((st.net === 'aus' ? 'Kein Internet.' : 'Die Verbindung ist abgerissen.') + ' Versuch ' + u.attempt + ' von ' + u.of + ' …' + (st.got ? ' Schon geladene Daten bleiben erhalten.' : '')); }
      else if (u.phase === 'connected') { mark('connect', 'ok', (u.net === 'aus' ? 'Verbunden' : u.net) + ' · Antwort nach ' + secs(u.ms)); st.now = 'load'; mark('load', 'an', u.size ? 'Noch ' + size(u.size) : 'Startet …'); warn(''); }
      else if (u.phase === 'load') {
        var now = Date.now();
        if (!st.begin) st.begin = now;
        if (!st.from) { st.from = now; st.base = u.got; }
        st.got = u.got; st.total = u.total;
        var t = now - st.from; st.speed = t > 400 ? (u.got - st.base) / t * 1000 : 0;
        var left = u.total - u.got;
        width(u.total ? Math.min(100, u.got / u.total * 100) : 0);
        mark('load', 'an', size(u.got) + (u.total ? ' von ' + size(u.total) : '') + (st.speed ? ' · ' + size(st.speed) + '/s' : '') + (left > 0 ? ' · noch ' + size(left) + (st.speed > 1 && left / st.speed >= 2 ? ', etwa ' + Math.ceil(left / st.speed) + ' s' : '') : ''));
      }
      else if (u.phase === 'check') { st.now = 'check'; warn(''); width(100); mark('load', 'ok', u.have ? size(u.size) + ' · war schon geladen' : size(u.size) + ' geladen' + (st.begin ? ' in ' + secs(Date.now() - st.begin) : '')); mark('check', 'an', 'Läuft …'); }
      else if (u.phase === 'install') { st.now = 'install'; mark('check', 'ok', 'Vollständig und unverändert'); mark('install', 'an', 'Wird an Android übergeben …'); buttons(); }
      else if (u.phase === 'ask') {
        mark('install', 'an', 'Android fragt dich jetzt, ob du aktualisieren willst.');
        warn('Nach dem Bestätigen schließt sich Reelzept kurz. Öffne es danach einfach wieder, deine Rezepte bleiben erhalten.');
        buttons(btn('Frage noch einmal öffnen', begin, 'alt'));
      }
      else if (u.phase === 'declined') { mark('install', 'fehler', 'Nicht bestätigt'); warn('Die Installation wurde abgebrochen. Das Update ist schon geladen, du kannst es jederzeit nachholen.'); buttons(btn('Jetzt installieren', begin)); }
      else if (u.phase === 'refused') { mark('install', 'fehler', 'Von Android abgelehnt'); warn(u.why || 'Android nennt keinen Grund.'); buttons(btn('Noch einmal versuchen', begin)); }
    };
    function stopped(e) {
      clearInterval(ticker);
      mark(st.now, 'fehler', st.got && st.now === 'load' ? 'Bei ' + size(st.got) + (st.total ? ' von ' + size(st.total) : '') + ' abgebrochen' : 'Nicht geklappt');
      var m = String(e.message);
      warn(m === 'offline' ? 'Keine Verbindung zu GitHub. Prüfe WLAN oder mobile Daten.' : m === 'timeout' ? 'GitHub antwortet nicht. Der Empfang ist wahrscheinlich zu schlecht, versuche es an einer besseren Stelle.' : errText(e));
      buttons(btn('Noch einmal versuchen', begin));
    }
    push(screen);
  }

  /* ---------- Start ---------- */
  stack = [home];
  nat('info').then(function (i) { info = i; setDark(i.dark); setTheme(i.theme); return nat('load'); }).then(function (d) {
    if (d && Array.isArray(d.recipes)) db = d;
    render(); if (info.updated) { toast('Update fertig. Du hast jetzt Version ' + info.version + '.'); party(); } takeShared(); check(false);
  }, function (e) { view.append(h('div', { class: 'empty' }, h('h2', {}, 'Die Rezepte ließen sich nicht laden'), h('p', {}, errText(e)))); });
})();
