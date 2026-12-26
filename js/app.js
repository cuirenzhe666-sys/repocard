/* ============================================================
 * RepoCard · 页面交互
 * ============================================================ */
(function () {
  'use strict';

  var D = window.RepoCardData;
  var RC = window.RepoCard;
  var API = 'https://api.github.com';
  var LS = { settings: 'repocard.settings.v1', token: 'repocard.token', history: 'repocard.history.v1' };
  var DEMO_REPO = 'cuirenzhe666-sys/github-hot-rank';
  var FIELD_KEYS = ['desc', 'topics', 'stars', 'forks', 'issues', 'license', 'updated'];

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    repo: null,
    svg: '',
    theme: D.DEFAULTS.theme,
    fields: Object.assign({}, D.DEFAULTS.fields),
    langAccent: true,
    token: '',
    history: []
  };

  /* ---------------- 存储 ---------------- */
  function lsGet(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, val); return true; } catch (e) { return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }

  function loadSettings() {
    var saved = {};
    try { saved = JSON.parse(lsGet(LS.settings, '{}')) || {}; } catch (e) { saved = {}; }
    if (saved.theme && D.THEMES[saved.theme]) state.theme = saved.theme;
    if (saved.fields && typeof saved.fields === 'object') {
      FIELD_KEYS.forEach(function (k) { if (typeof saved.fields[k] === 'boolean') state.fields[k] = saved.fields[k]; });
    }
    if (typeof saved.langAccent === 'boolean') state.langAccent = saved.langAccent;
    state.token = lsGet(LS.token, '') || '';
    try {
      var h = JSON.parse(lsGet(LS.history, '[]'));
      if (Array.isArray(h)) state.history = h.filter(function (x) { return typeof x === 'string'; }).slice(0, 5);
    } catch (e) { state.history = []; }
  }
  function saveSettings() {
    lsSet(LS.settings, JSON.stringify({ theme: state.theme, fields: state.fields, langAccent: state.langAccent }));
  }

  /* ---------------- Toast ---------------- */
  var toastTimer = null;
  function toast(msg, isErr) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  /* ---------------- URL 同步 ---------------- */
  function syncURL() {
    try {
      var p = new URLSearchParams();
      if (state.repo && state.repo.full_name) p.set('repo', state.repo.full_name);
      if (state.theme !== D.DEFAULTS.theme) p.set('theme', state.theme);
      var hidden = FIELD_KEYS.filter(function (k) { return !state.fields[k]; });
      if (hidden.length) p.set('hide', hidden.join(','));
      if (!state.langAccent) p.set('langColor', '0');
      var qs = p.toString();
      var url = location.pathname + (qs ? '?' + qs : '') + location.hash;
      history.replaceState(null, '', url);
    } catch (e) { /* 忽略 */ }
  }

  function readURL() {
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { return null; }
    var out = {};
    if (p.get('repo')) out.repo = p.get('repo');
    var th = p.get('theme');
    if (th && D.THEMES[th]) out.theme = th;
    if (p.get('hide')) {
      out.fields = {};
      p.get('hide').split(',').forEach(function (k) { if (FIELD_KEYS.indexOf(k) >= 0) out.fields[k] = false; });
    }
    if (p.get('langColor') === '0') out.langAccent = false;
    return (out.repo || out.theme || out.fields || out.langAccent === false) ? out : null;
  }

  /* ---------------- 仓库地址解析 ---------------- */
  function parseRepoInput(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    s = s.replace(/^git@github\.com:/i, '').replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    s = s.replace(/^github\.com\//i, '');
    s = s.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\.git$/i, '');
    /* 允许带多余路径，如 owner/repo/tree/main、owner/repo/blob/main/README.md */
    var m = s.match(/^([A-Za-z0-9][A-Za-z0-9_.-]*)\/([A-Za-z0-9_.-]+)(?:\/.*)?$/);
    if (!m) return null;
    if (m[1].length > 39 || m[2].length > 100) return null;
    return { owner: m[1], repo: m[2] };
  }

  /* ---------------- GitHub API ---------------- */
  function apiHeaders() {
    var h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (state.token) h['Authorization'] = 'Bearer ' + state.token;
    return h;
  }

  function fetchRepo(owner, repo) {
    var url = API + '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo);
    return fetch(url, { headers: apiHeaders(), cache: 'no-store' }).then(function (res) {
      if (res.ok) return res.json();
      return res.json().catch(function () { return {}; }).then(function (body) { throw makeApiError(res, body); });
    }, function () {
      var e = new Error('network'); e.kind = 'network'; throw e;
    });
  }

  function makeApiError(res, body) {
    var e = new Error('api'); e.status = res.status;
    var msg = (body && body.message) || '';
    if (res.status === 404) e.kind = state.token ? 'notfound-auth' : 'notfound';
    else if (res.status === 401) e.kind = 'badtoken';
    else if ((res.status === 403 || res.status === 429) && /rate limit/i.test(msg)) {
      e.kind = 'ratelimit';
      var reset = res.headers.get('x-ratelimit-reset');
      e.resetAt = reset ? Number(reset) * 1000 : 0;
    } else if (res.status === 403) { e.kind = 'forbidden'; e.detail = msg; }
    else if (res.status === 451) e.kind = 'dmca';
    else { e.kind = 'other'; e.detail = msg; }
    return e;
  }

  function friendlyError(err) {
    switch (err && err.kind) {
      case 'network':
        return { title: '网络请求失败', msg: '连不上 api.github.com，请检查网络或代理后重试。' };
      case 'ratelimit':
        var when = '';
        if (err.resetAt) {
          var d = new Date(err.resetAt);
          when = '（约 ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) + ' 重置）';
        }
        return { title: '触发 GitHub 匿名限流', msg: '未登录的请求每小时只有 60 次' + when + '。展开下方「使用 GitHub Token」填一个令牌，限额会提升到 5000 次/小时。' };
      case 'badtoken':
        return { title: 'Token 无效或已过期', msg: '请展开「使用 GitHub Token」重新填写，或点「清除」后匿名使用。' };
      case 'notfound':
        return { title: '找不到这个仓库', msg: '请检查 owner/repo 是否写对；如果它是私有仓库，需要在「使用 GitHub Token」里填入有 repo 权限的令牌。' };
      case 'notfound-auth':
        return { title: '找不到这个仓库', msg: '仓库可能不存在，或当前 Token 没有访问它的权限（私有仓库需要 repo 权限）。' };
      case 'dmca':
        return { title: '仓库已被 DMCA 下架', msg: 'GitHub 不提供该仓库的公开数据，换一个仓库试试。' };
      case 'forbidden':
        return { title: '没有访问权限', msg: 'GitHub 返回 403' + (err.detail ? '：' + err.detail : '') + '。可尝试在 Token 中补充权限。' };
      default:
        return { title: '生成失败', msg: 'GitHub API 返回异常' + (err && err.status ? '（HTTP ' + err.status + '）' : '') + '，请稍后重试。' };
    }
  }

  /* ---------------- 占位/错误显示 ---------------- */
  var ICON_CARD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3"/><circle cx="8.5" cy="11" r="1.6"/><path d="M5.5 16.2c.6-1.3 1.7-2 3-2s2.4.7 3 2M14 10h4.2M14 13.5h3"/></svg>';
  function showPlaceholder(title, msg, isErr) {
    var ph = $('placeholder');
    if (!ph) return;
    ph.hidden = false;
    ph.innerHTML = ICON_CARD + (title ? '<div class="ph-title' + (isErr ? ' ph-err' : '') + '">' + escapeHtml(title) + '</div>' : '') + (msg ? '<div>' + escapeHtml(msg) + '</div>' : '');
    var frame = $('card-frame');
    frame.hidden = true;
    frame.innerHTML = '';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- 生成流程 ---------------- */
  var busy = false;
  function generate(rawInput, opts) {
    opts = opts || {};
    if (busy) return;
    var parsed = parseRepoInput(rawInput);
    if (!parsed) {
      showPlaceholder('地址格式不太对', '可以填 owner/repo，或完整的 https://github.com/owner/repo 链接。', true);
      setActionsEnabled(false);
      $('preview-meta').textContent = '—';
      return;
    }
    busy = true;
    var stage = $('card-stage');
    stage.classList.add('is-loading');
    $('generate-btn').disabled = true;
    $('generate-btn').dataset.label = $('generate-btn').textContent;
    $('generate-btn').textContent = '生成中…';
    setActionsEnabled(false);

    fetchRepo(parsed.owner, parsed.repo).then(function (data) {
      state.repo = data;
      addHistory(data.full_name);
      render();
      updateMeta();
      syncURL();
      if (opts.scroll) {
        try { $('card-stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }
    }).catch(function (err) {
      var f = friendlyError(err);
      state.repo = null; state.svg = '';
      showPlaceholder(f.title, f.msg, true);
      $('preview-meta').textContent = '—';
      $('md-preview-wrap').hidden = true;
      renderHistory();
      if (err && (err.kind === 'ratelimit' || err.kind === 'badtoken' || err.kind === 'notfound' || err.kind === 'notfound-auth')) {
        var tb = $('token-box');
        if (tb && (err.kind === 'ratelimit' || err.kind === 'badtoken' || err.kind === 'notfound-auth')) tb.open = true;
      }
    }).then(function () {
      busy = false;
      stage.classList.remove('is-loading');
      var btn = $('generate-btn');
      btn.disabled = false;
      btn.textContent = '生成名片';
    });
  }

  function setActionsEnabled(on) {
    ['download-svg', 'download-png', 'copy-image', 'copy-md'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = !on;
    });
  }

  function updateMeta() {
    var r = state.repo;
    if (!r) { $('preview-meta').textContent = '—'; return; }
    var parts = [r.full_name];
    parts.push('★ ' + new Intl.NumberFormat('en-US').format(r.stargazers_count || 0));
    if (r.language) parts.push(r.language);
    var d = String(r.pushed_at || r.updated_at || '').slice(0, 10);
    if (d) parts.push('更新于 ' + d);
    if (r.private) parts.push('私有');
    $('preview-meta').textContent = parts.join(' · ');
  }

  function buildOpts() {
    return { theme: state.theme, fields: state.fields, langAccent: state.langAccent };
  }

  function render() {
    if (!state.repo) return;
    state.svg = RC.renderCard(state.repo, buildOpts());
    var frame = $('card-frame');
    var ph = $('placeholder');
    ph.hidden = true;
    ph.innerHTML = '';
    frame.hidden = false;
    frame.innerHTML = state.svg;
    frame.classList.remove('is-fresh');
    void frame.offsetWidth;
    frame.classList.add('is-fresh');
    setActionsEnabled(true);

    var snippet = '![{name} 仓库名片](./card.svg)'.replace('{name}', state.repo.full_name);
    $('md-preview').textContent = snippet;
    $('md-preview-wrap').hidden = false;
  }

  function rerender() {
    if (!state.repo) return;
    render();
    syncURL();
  }

  /* ---------------- 历史记录 ---------------- */
  function addHistory(fullName) {
    if (!fullName) return;
    state.history = [fullName].concat(state.history.filter(function (x) { return x !== fullName; })).slice(0, 5);
    lsSet(LS.history, JSON.stringify(state.history));
    renderHistory();
  }
  function renderHistory() {
    var wrap = $('history-wrap');
    if (!wrap) return;
    var items = state.history.filter(function (h) { return !state.repo || h !== state.repo.full_name; });
    if (!items.length) { wrap.hidden = true; wrap.innerHTML = ''; return; }
    wrap.hidden = false;
    wrap.innerHTML = '<span>最近：</span>';
    items.forEach(function (full) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.repo = full;
      b.textContent = full;
      wrap.appendChild(b);
    });
  }

  /* ---------------- 主题按钮 ---------------- */
  function buildThemes() {
    var host = $('themes');
    host.innerHTML = '';
    D.THEME_ORDER.forEach(function (key) {
      var t = D.THEMES[key];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-btn';
      b.dataset.theme = key;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', key === state.theme ? 'true' : 'false');
      b.setAttribute('aria-label', '主题：' + t.name);
      b.title = t.name;
      b.style.background = 'linear-gradient(135deg,' + t.bg[0] + ',' + t.bg[1] + ')';
      b.style.setProperty('--t-fg', t.fg);
      b.innerHTML =
        '<span class="t-preview">' +
          '<span class="t-dots"><span class="t-name">' + escapeHtml(t.name) + '</span>' +
          '<span class="t-dot" style="background:' + t.accent + '"></span>' +
          '<span class="t-dot" style="background:' + t.accent2 + '"></span></span>' +
          '<span class="t-line"></span><span class="t-line short"></span>' +
        '</span>' +
        '<span class="t-check" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg></span>';
      b.addEventListener('click', function () {
        if (state.theme === key) return;
        state.theme = key;
        updateThemeButtons();
        saveSettings();
        if (state.repo) rerender(); else syncURL();
      });
      host.appendChild(b);
    });
  }
  function updateThemeButtons() {
    var btns = $('themes').querySelectorAll('.theme-btn');
    Array.prototype.forEach.call(btns, function (b) {
      b.setAttribute('aria-checked', b.dataset.theme === state.theme ? 'true' : 'false');
    });
  }

  /* ---------------- 开关 ---------------- */
  function initToggles() {
    FIELD_KEYS.forEach(function (k) {
      var el = $('opt-' + k);
      if (!el) return;
      el.checked = !!state.fields[k];
      el.addEventListener('change', function () {
        state.fields[k] = el.checked;
        saveSettings();
        if (state.repo) rerender(); else syncURL();
      });
    });
    var la = $('opt-lang-accent');
    if (la) {
      la.checked = !!state.langAccent;
      la.addEventListener('change', function () {
        state.langAccent = la.checked;
        saveSettings();
        if (state.repo) rerender(); else syncURL();
      });
    }
  }

  /* ---------------- Token ---------------- */
  function updateTokenUI() {
    var st = $('token-state');
    var has = !!state.token;
    st.textContent = has ? '已启用' : '未设置';
    st.classList.toggle('on', has);
    var ti = $('token-input');
    if (ti && ti.value !== state.token) ti.value = state.token;
  }

  function validateToken(tok) {
    return fetch(API + '/user', { headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + tok }, cache: 'no-store' })
      .then(function (res) {
        if (res.ok) return res.json().then(function (u) { return { ok: true, login: u.login }; });
        return { ok: false, status: res.status };
      }, function () { return { ok: false, network: true }; });
  }

  function initToken() {
    updateTokenUI();
    $('token-save').addEventListener('click', function () {
      var tok = ($('token-input').value || '').trim();
      if (!tok) { toast('请先粘贴 Token', true); $('token-input').focus(); return; }
      if (!/^(gh[pousr]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+)$/.test(tok)) {
        toast('看起来不像 GitHub Token（应以 gh…_ 或 github_pat_ 开头）', true);
        return;
      }
      var btn = $('token-save');
      btn.disabled = true; btn.textContent = '校验中…';
      validateToken(tok).then(function (r) {
        btn.disabled = false; btn.textContent = '保存';
        if (r.ok) {
          state.token = tok;
          lsSet(LS.token, tok);
          updateTokenUI();
          toast('Token 已生效：@' + r.login + '（仅保存在本机浏览器）');
          $('token-input').blur();
        } else if (r.network) {
          toast('校验失败：连不上 api.github.com，请检查网络后重试', true);
        } else if (r.status === 401) {
          toast('Token 无效或已过期，未保存', true);
        } else {
          toast('Token 校验失败（HTTP ' + r.status + '），未保存', true);
        }
      });
    });
    $('token-clear').addEventListener('click', function () {
      state.token = '';
      lsDel(LS.token);
      $('token-input').value = '';
      updateTokenUI();
      toast('已清除 Token（本机浏览器中的记录已删除）');
    });
    $('token-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('token-save').click(); }
    });
  }

  /* ---------------- 导出 / 复制 ---------------- */
  function baseName() {
    return state.repo ? String(state.repo.full_name).replace(/[\/\\:*?"<>|\s]+/g, '-') : 'repo';
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, function () { fallbackCopy(text, okMsg); });
    } else fallbackCopy(text, okMsg);
  }
  function fallbackCopy(text, okMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      toast(ok ? okMsg : '复制失败，请手动复制', !ok);
    } catch (e) { toast('复制失败，请手动复制', true); }
  }

  function initActions() {
    $('download-svg').addEventListener('click', function () {
      if (!state.svg) return;
      RC.downloadBlob(RC.svgBlob(state.svg), baseName() + '-card.svg');
      toast('SVG 已开始下载');
    });
    $('download-png').addEventListener('click', function () {
      if (!state.svg) return;
      var btn = $('download-png');
      btn.disabled = true; var label = btn.textContent; btn.textContent = '生成 PNG…';
      RC.svgToPngBlob(state.svg, 2).then(function (blob) {
        RC.downloadBlob(blob, baseName() + '-card@2x.png');
        toast('PNG（1600×600）已开始下载');
      }, function () { toast('PNG 生成失败，请改用 SVG', true); })
      .then(function () { btn.disabled = false; btn.textContent = label; });
    });
    $('copy-image').addEventListener('click', function () {
      if (!state.svg) return;
      if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') {
        toast('当前浏览器不支持复制图片，请用「下载 PNG」', true); return;
      }
      RC.svgToPngBlob(state.svg, 2).then(function (blob) {
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      }).then(function () { toast('图片已复制到剪贴板，可直接粘贴'); }, function () {
        toast('复制图片失败（可能浏览器限制了剪贴板权限），请用下载', true);
      });
    });
    var md = function () {
      if (!state.repo) return;
      copyText($('md-preview').textContent, 'Markdown 片段已复制');
    };
    $('copy-md').addEventListener('click', md);
    $('copy-md2').addEventListener('click', md);
  }

  /* ---------------- 事件绑定 ---------------- */
  function initInputs() {
    var input = $('repo-input');
    $('generate-btn').addEventListener('click', function () { generate(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); generate(input.value); }
    });
    document.querySelectorAll('.chip[data-repo]').forEach(function (el) {
      if (el.closest('#history-wrap')) return;
      el.addEventListener('click', function () { input.value = el.dataset.repo; generate(input.value, { scroll: false }); });
    });
    $('history-wrap').addEventListener('click', function (e) {
      var b = e.target.closest('.chip[data-repo]');
      if (!b) return;
      input.value = b.dataset.repo;
      generate(input.value);
    });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    loadSettings();
    var fromURL = readURL();
    if (fromURL) {
      if (fromURL.theme) state.theme = fromURL.theme;
      if (fromURL.fields) FIELD_KEYS.forEach(function (k) { if (typeof fromURL.fields[k] === 'boolean') state.fields[k] = fromURL.fields[k]; });
      if (fromURL.langAccent === false) state.langAccent = false;
    }
    buildThemes();
    initToggles();
    initToken();
    initActions();
    initInputs();
    renderHistory();
    updateTokenUI();

    var input = $('repo-input');
    var initialRepo = (fromURL && fromURL.repo) || DEMO_REPO;
    input.value = initialRepo;
    showPlaceholder('', '输入仓库地址后点击「生成名片」，或直接点上面的示例试试。', false);
    generate(initialRepo);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
