/* APlayer / Meting 按页懒加载（2026-11-29）
 * ---------------------------------------------------------------------------
 * 以前主题在 additional-js.pug 里全局 include aplayer.pug：所有页面都会下载
 * APlayer.min.js + Meting.min.js + APlayer.min.css，哪怕只有 /life/music/ 用得到。
 *
 * 现在改为：全局只加载本文件（<1KB），检测到 .aplayer 节点才注入三件套。
 * - 首次进入音乐页：DOMContentLoaded 后注入；
 * - pjax 切到音乐页：pjax:complete 后注入（pjax 会先销毁旧播放器）；
 * - 非音乐页：零请求。
 *
 * 依赖 window.__APLAYER_ASSETS__（由 additional-js.pug 注入当前 CDN 地址）。
 */
(function () {
  'use strict';

  var loading = false;
  var loaded = false;

  function addCss(href) {
    if (!href || document.querySelector('link[data-aplayer-lazy]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.media = 'print';
    link.onload = function () { link.media = 'all'; };
    link.setAttribute('data-aplayer-lazy', '');
    document.head.appendChild(link);
  }

  function addScript(src, next) {
    if (!src) return next && next();
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = function () { next && next(); };
    s.onerror = function () { loading = false; };
    document.body.appendChild(s);
  }

  function ensureMeting() {
    if (typeof window.loadMeting === 'function') {
      window.loadMeting();
      return;
    }
    var assets = window.__APLAYER_ASSETS__ || {};
    addScript(assets.meting, function () {
      if (typeof window.loadMeting === 'function') window.loadMeting();
    });
  }

  function load() {
    if (loading || loaded) return;
    if (!document.querySelector('.aplayer')) return;
    var assets = window.__APLAYER_ASSETS__;
    if (!assets || !assets.js) return;

    loading = true;
    addCss(assets.css);

    if (window.APlayer) {
      loaded = true;
      loading = false;
      ensureMeting();
      return;
    }

    addScript(assets.js, function () {
      loaded = true;
      loading = false;
      ensureMeting();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
  document.addEventListener('pjax:complete', load);
})();