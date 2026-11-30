/* 特效按需加载（2026-11-30）
 * ---------------------------------------------------------------------------
 * 雪花、萤火虫、点击涟漪默认关闭；只有 localStorage 里明确开启时才注入对应模块。
 * 这样首屏不再下载/执行三套特效脚本，设置面板里打开时再加载。
 *
 * 对外接口：window.FOMAL_EFFECTS.load(name, cb) / sync()
 * 设置面板的开关会调用 load()，模块加载完成后回调里再 setEnabled(true)。
 */
(function (w, d) {
  'use strict';

  var specs = {
    snow: { key: 'snow', value: 'block', src: '/js/modules/snow.js?v=20261130-lazy' },
    fireflies: { key: 'fireflies', value: '1', src: '/js/modules/fireflies.js?v=20261130-lazy' },
    ripple: { key: 'rippleOn', value: '1', src: '/js/modules/ripple.js?v=20261130-lazy' }
  };
  var done = Object.create(null);
  var pending = Object.create(null);

  function read(key) {
    try { return w.localStorage.getItem(key); } catch (e) { return null; }
  }

  function load(name, cb) {
    var spec = specs[name];
    if (!spec) { if (cb) cb(); return; }
    if (done[name]) { if (cb) cb(); return; }
    if (pending[name]) { if (cb) pending[name].push(cb); return; }
    pending[name] = cb ? [cb] : [];

    var s = d.createElement('script');
    s.src = spec.src;
    s.defer = true;
    s.onload = function () {
      done[name] = true;
      var cbs = pending[name] || [];
      delete pending[name];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) {} }
    };
    s.onerror = function () { delete pending[name]; };
    d.body.appendChild(s);
  }

  function sync() {
    for (var name in specs) {
      if (read(specs[name].key) === specs[name].value) load(name);
    }
  }

  w.FOMAL_EFFECTS = { load: load, sync: sync };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', sync);
  else sync();
  d.addEventListener('pjax:complete', sync);
})(window, document);