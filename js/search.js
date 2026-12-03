/* 站内搜索面板（2026-12-03）
 * 顶栏按钮 → 覆盖层；首次打开才 fetch /search-index.json。
 * 索引由 scripts/search-index.js 生成，不依赖 Algolia。
 */
(function (w, d) {
  'use strict';

  var overlay = null;
  var input = null;
  var results = null;
  var status = null;
  var index = null;
  var loading = false;
  var lastFocus = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function build() {
    if (overlay) return;
    overlay = d.createElement('div');
    overlay.id = 'search-overlay';
    overlay.className = 'search-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'search-title');
    overlay.innerHTML =
      '<div class="search-panel" role="document">' +
        '<div class="search-head"><h2 id="search-title">搜索文章</h2>' +
          '<button type="button" class="search-close" aria-label="关闭搜索">×</button></div>' +
        '<input id="search-input" class="search-input" type="search" placeholder="输入标题、分类或关键词…" autocomplete="off" spellcheck="false">' +
        '<div class="search-status" id="search-status" role="status" aria-live="polite">输入关键词开始搜索</div>' +
        '<div class="search-results" id="search-results"></div>' +
      '</div>';
    d.body.appendChild(overlay);

    input = d.getElementById('search-input');
    results = d.getElementById('search-results');
    status = d.getElementById('search-status');

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('.search-close')) close();
    });
    input.addEventListener('input', function () {
      var q = input.value.trim();
      if (!q) {
        results.innerHTML = '';
        status.textContent = '输入关键词开始搜索';
        return;
      }
      if (!index) { status.textContent = '索引加载中…'; return; }
      render(q);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Enter') {
        var first = results.querySelector('.search-result');
        if (first) first.click();
      }
    });
  }

  function load() {
    if (index || loading) return;
    loading = true;
    status.textContent = '索引加载中…';
    fetch('/search-index.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        index = Array.isArray(data) ? data : [];
        loading = false;
        status.textContent = '输入关键词开始搜索';
        if (input.value.trim()) render(input.value.trim());
      })
      .catch(function () {
        loading = false;
        status.textContent = '索引加载失败，请刷新后再试';
      });
  }

  function reEscape(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(text, terms) {
    var safe = esc(text);
    if (!terms.length) return safe;
    var re = new RegExp('(' + terms.map(reEscape).join('|') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  function snippet(p, terms) {
    // 优先给正文命中处的文段；正文没有命中时才退回摘要。
    var text = p.content || '';
    if (!text) return p.description ? highlight(p.description, terms) : '';
    var low = text.toLowerCase();
    var pos = -1;
    for (var i = 0; i < terms.length; i++) {
      var at = low.indexOf(terms[i]);
      if (at !== -1 && (pos === -1 || at < pos)) pos = at;
    }
    if (pos === -1) {
      if (p.description && terms.some(function (t) { return p.description.toLowerCase().indexOf(t) !== -1; })) {
        return highlight(p.description, terms);
      }
      return '';
    }
    var start = Math.max(0, pos - 45);
    var end = Math.min(text.length, pos + 115);
    return (start > 0 ? '…' : '') + highlight(text.slice(start, end), terms) + (end < text.length ? '…' : '');
  }

  function render(q) {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return;
    var hits = [];
    for (var i = 0; i < index.length; i++) {
      var p = index[i];
      var title = (p.title || '').toLowerCase();
      var desc = (p.description || '').toLowerCase();
      var content = (p.content || '').toLowerCase();
      var cats = (p.categories || []).join(' ').toLowerCase();
      var tags = (p.tags || []).join(' ').toLowerCase();
      var score = 0;
      var all = true;
      for (var t = 0; t < terms.length; t++) {
        var term = terms[t];
        var hit = 0;
        if (title.indexOf(term) !== -1) hit += 10;
        if (tags.indexOf(term) !== -1 || cats.indexOf(term) !== -1) hit += 4;
        if (desc.indexOf(term) !== -1) hit += 3;
        if (content.indexOf(term) !== -1) hit += 1;
        if (!hit) all = false;
        score += hit;
      }
      if (!all || !score) continue;
      hits.push({ p: p, score: score });
    }
    hits.sort(function (a, b) { return b.score - a.score; });
    status.textContent = hits.length ? '找到 ' + hits.length + ' 篇' : '没有找到相关文章';
    if (!hits.length) { results.innerHTML = ''; return; }

    var html = '';
    for (var j = 0; j < Math.min(hits.length, 20); j++) {
      var x = hits[j].p;
      var meta = [x.date].concat(x.categories || []).filter(Boolean).join(' · ');
      var snip = snippet(x, terms);
      html += '<a class="search-result" href="' + esc(x.url) + '">' +
        '<div class="search-result-title">' + highlight(x.title, terms) + '</div>' +
        '<div class="search-result-meta">' + esc(meta) + '</div>' +
        (snip ? '<p class="search-result-desc">' + snip + '</p>' : '') +
      '</a>';
    }
    results.innerHTML = html;
  }

  function open() {
    build();
    lastFocus = d.activeElement;
    overlay.classList.add('is-open');
    d.documentElement.classList.add('search-open');
    input.focus();
    load();
  }

  function close() {
    if (!overlay) return;
    overlay.classList.remove('is-open');
    d.documentElement.classList.remove('search-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  d.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#search-toggle');
    if (btn) { e.preventDefault(); open(); }
  });

  d.addEventListener('keydown', function (e) {
    if (overlay && overlay.classList.contains('is-open')) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      return;
    }
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((d.activeElement && d.activeElement.tagName) || '');
    if (!typing && ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault(); open();
    }
  });
})(window, document);