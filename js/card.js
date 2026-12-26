/* ============================================================
 * RepoCard · 卡片渲染与导出
 * renderCard(repo, opts) -> 独立 SVG 字符串（800 x 300）
 * ============================================================ */
(function (global) {
  'use strict';

  var D = global.RepoCardData;
  var W = 800, H = 300, PAD = 36, RIGHT = W - PAD;
  var SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif";
  var MONO = "'Cascadia Code', ui-monospace, 'SF Mono', Consolas, 'Courier New', monospace";

  var seq = 0;
  var mctx = null;

  function uid() { seq += 1; return 'rc' + seq + Math.random().toString(36).slice(2, 6); }
  function n2(v) { return Math.round(v * 100) / 100; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(n) { return new Intl.NumberFormat('en-US').format(Number(n) || 0); }
  function measure(text, fontCss) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = fontCss;
    return mctx.measureText(text).width;
  }
  function isCJK(ch) { return /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/.test(ch); }

  /* ---------- 颜色对比度修正：语言色过暗/过亮时自动混合，保证图标与装饰可见 ---------- */
  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) return null;
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function relLum(rgb) {
    var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function rgbToHex(rgb) {
    return '#' + rgb.map(function (v) {
      var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length < 2 ? '0' + s : s;
    }).join('');
  }
  function mixToward(rgb, target, ratio) {
    return rgb.map(function (v, i) { return v + (target[i] - v) * ratio; });
  }
  function readableAccent(hex, theme) {
    var rgb = hexToRgb(hex);
    if (!rgb) return hex;
    var fgRgb = hexToRgb(theme.fg);
    var darkTheme = fgRgb ? relLum(fgRgb) > 0.45 : true;
    var L = relLum(rgb);
    if (darkTheme && L < 0.30) {
      var r = Math.min(0.62, (0.34 - L) / (1 - L));
      return rgbToHex(mixToward(rgb, [255, 255, 255], r));
    }
    if (!darkTheme && L > 0.52) {
      var r2 = Math.min(0.55, (L - 0.46) / L);
      return rgbToHex(mixToward(rgb, [18, 18, 18], r2));
    }
    return rgb;
  }

  /* ---------- 文本折行（中英文混排，最多 maxLines 行，超出加省略号） ---------- */
  function wrapText(text, fontCss, maxWidth, maxLines) {
    var chars = Array.from(String(text).replace(/\s+/g, ' ').trim());
    var lines = [], line = '', lastSpace = -1;
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var cand = line + ch;
      if (measure(cand, fontCss) <= maxWidth) {
        line = cand;
        if (ch === ' ') lastSpace = line.length;
      } else {
        if (line) {
          if (lastSpace > 0 && ch !== ' ' && !isCJK(ch) && lastSpace < line.length) {
            var carry = line.slice(lastSpace);
            lines.push(line.slice(0, lastSpace).replace(/\s+$/, ''));
            line = carry.replace(/^\s+/, '');
            lastSpace = -1;
            if (measure(line + ch, fontCss) <= maxWidth) { line += ch; }
            else { lines.push(line); line = ch; }
          } else {
            lines.push(line.replace(/\s+$/, ''));
            line = ch === ' ' ? '' : ch;
            lastSpace = -1;
          }
        } else {
          line = ch;
        }
      }
    }
    if (line) lines.push(line.replace(/\s+$/, ''));
    if (!lines.length) lines = [''];
    if (lines.length > maxLines) {
      lines.length = maxLines;
      var last = lines[maxLines - 1];
      while (last.length > 1 && measure(last + '…', fontCss) > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = last.replace(/\s+$/, '') + '…';
    }
    return lines;
  }

  /* ---------- 图标（24 网格） ---------- */
  function iconStar(x, y, s, color, op) {
    return '<path transform="translate(' + n2(x) + ',' + n2(y) + ') scale(' + n2(s / 24) + ')" d="M12 2.6l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.62 6.12 20.71l1.12-6.55L2.48 9.52l6.58-.96L12 2.6z" fill="' + color + '"' + (op ? ' fill-opacity="' + op + '"' : '') + '/>';
  }
  function iconFork(x, y, s, color) {
    return '<g transform="translate(' + n2(x) + ',' + n2(y) + ') scale(' + n2(s / 24) + ')" fill="none" stroke="' + color + '" stroke-width="2.1" stroke-linecap="round">' +
      '<circle cx="6" cy="5" r="2.4"/><circle cx="18" cy="5" r="2.4"/><circle cx="12" cy="19" r="2.4"/>' +
      '<path d="M6 7.4v1.9c0 2.4 1.9 4.3 4.3 4.3h3.4c2.4 0 4.3-1.9 4.3-4.3V7.4"/><path d="M12 13.6v3"/></g>';
  }
  function iconIssue(x, y, s, color) {
    return '<g transform="translate(' + n2(x) + ',' + n2(y) + ') scale(' + n2(s / 24) + ')">' +
      '<circle cx="12" cy="12" r="9" fill="none" stroke="' + color + '" stroke-width="2"/><circle cx="12" cy="12" r="2.8" fill="' + color + '"/></g>';
  }
  function iconScale(x, y, s, color) {
    return '<g transform="translate(' + n2(x) + ',' + n2(y) + ') scale(' + n2(s / 24) + ')" fill="none" stroke="' + color + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-2.7 6.3a3.9 3.9 0 0 0 5.4 0L5 7z"/><path d="M19 7l-2.7 6.3a3.9 3.9 0 0 0 5.4 0L19 7z"/></g>';
  }
  function iconClock(x, y, s, color) {
    return '<g transform="translate(' + n2(x) + ',' + n2(y) + ') scale(' + n2(s / 24) + ')" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="9"/><path d="M12 7.2v5l3.3 2"/></g>';
  }

  /* ---------- 主题装饰（全部裁剪在圆角内，低透明度，避开主要文字区） ---------- */
  function decoMarkup(type, t, uidStr) {
    var a = t.accent, b = t.accent2, out = '';
    if (type === 'blobs') {
      out += '<circle cx="700" cy="30" r="230" fill="url(#' + uidStr + '-g1)"/>';
      out += '<circle cx="70" cy="330" r="200" fill="url(#' + uidStr + '-g2)"/>';
      out += '<circle cx="726" cy="236" r="66" fill="none" stroke="' + a + '" stroke-opacity="0.20" stroke-width="1.5"/>';
      out += '<circle cx="726" cy="236" r="44" fill="none" stroke="' + b + '" stroke-opacity="0.18" stroke-width="1.5"/>';
    } else if (type === 'rings') {
      out += '<g fill="none" stroke="' + b + '">' +
        '<circle cx="668" cy="150" r="210" stroke-opacity="0.08" stroke-width="1.5"/>' +
        '<circle cx="668" cy="150" r="160" stroke-opacity="0.10" stroke-width="1.5"/>' +
        '<circle cx="668" cy="150" r="110" stroke-opacity="0.12" stroke-width="1.5"/>' +
        '<circle cx="668" cy="150" r="60" stroke-opacity="0.16" stroke-width="1.5"/></g>' +
        '<circle cx="668" cy="150" r="26" fill="' + a + '" fill-opacity="0.14"/>' +
        '<circle cx="90" cy="290" r="120" fill="' + a + '" fill-opacity="0.05"/>';
    } else if (type === 'grid') {
      var g = '<g stroke="' + a + '" stroke-width="1">';
      for (var x = 8; x < W; x += 40) g += '<path d="M' + x + ' 0V' + H + '" stroke-opacity="' + (x % 80 === 8 ? 0.08 : 0.045) + '"/>';
      for (var y = 20; y < H; y += 40) g += '<path d="M0 ' + y + 'H' + W + '" stroke-opacity="0.06"/>';
      g += '</g>';
      out += g + '<circle cx="700" cy="40" r="220" fill="url(#' + uidStr + '-g1)"/>' +
        '<circle cx="720" cy="250" r="90" fill="' + b + '" fill-opacity="0.10"/>';
    } else if (type === 'sun') {
      out += '<circle cx="646" cy="112" r="102" fill="' + b + '" fill-opacity="0.80"/>' +
        '<g stroke="url(#' + uidStr + '-bgu)" stroke-width="7">' +
        '<path d="M520 138H772"/><path d="M520 156H772"/><path d="M520 174H772"/><path d="M520 192H772"/></g>' +
        '<path d="M0 300V262C120 226 250 264 390 248S650 268 800 236V300Z" fill="' + a + '" fill-opacity="0.20"/>' +
        '<path d="M0 300V282C160 258 320 288 470 274S690 286 800 268V300Z" fill="' + a + '" fill-opacity="0.22"/>';
    } else if (type === 'scanlines') {
      var s = '<g stroke="' + a + '" stroke-width="1">';
      for (var ly = 3; ly < H; ly += 6) s += '<path d="M0 ' + ly + 'H' + W + '" stroke-opacity="0.045"/>';
      s += '</g>';
      out += s + '<circle cx="700" cy="30" r="200" fill="url(#' + uidStr + '-g1)"/>' +
        '<g fill="none" stroke="' + a + '" stroke-opacity="0.55" stroke-width="2" stroke-linecap="square">' +
        '<path d="M14 30V14H30"/><path d="M770 14H786V30"/><path d="M14 270V286H30"/><path d="M786 270V286H770"/></g>';
    } else if (type === 'waves') {
      out += '<g fill="none" stroke-linecap="round">' +
        '<path d="M-30 214C120 150 280 256 450 196S730 124 850 196" stroke="' + a + '" stroke-opacity="0.16" stroke-width="52"/>' +
        '<path d="M-30 160C140 110 320 200 480 150S740 96 850 150" stroke="' + b + '" stroke-opacity="0.14" stroke-width="40"/>' +
        '<path d="M-30 262C150 214 300 288 470 240S720 204 850 248" stroke="' + a + '" stroke-opacity="0.12" stroke-width="34"/>' +
        '<circle cx="706" cy="52" r="190" fill="url(#' + uidStr + '-g1)"/></g>';
    }
    return out;
  }

  /* ---------- 主渲染 ---------- */
  function renderCard(repo, opts) {
    opts = opts || {};
    var themeKey = D.THEMES[opts.theme] ? opts.theme : 'midnight';
    var t = D.THEMES[themeKey];
    var fields = Object.assign({}, D.DEFAULTS.fields, opts.fields || {});
    var langColor = repo.language ? D.LANG_COLORS[repo.language] : null;
    var useLang = opts.langAccent !== false && !!langColor;
    var accent = useLang ? readableAccent(langColor, t) : t.accent;
    var accent2 = t.accent2;
    var font = t.font === 'mono' ? MONO : SANS;
    var id = uid();
    var ff = esc(font);

    var owner = (repo.owner && repo.owner.login) || String(repo.full_name || '').split('/')[0] || '';
    var name = repo.name || String(repo.full_name || '').split('/')[1] || '';
    var fullName = owner + '/' + name;
    var desc = (repo.description || '').replace(/\s+/g, ' ').trim();
    var lang = repo.language || '';
    var stars = Number(repo.stargazers_count) || 0;
    var forks = Number(repo.forks_count) || 0;
    var issues = Number(repo.open_issues_count) || 0;
    var lic = repo.license ? (repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : (repo.license.name || '')) : '';
    var pushed = String(repo.pushed_at || repo.updated_at || '').slice(0, 10);
    var topics = Array.isArray(repo.topics) ? repo.topics.filter(Boolean).slice(0, 6) : [];
    var archived = !!repo.archived;

    var o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(fullName) + ' 仓库名片">');
    o.push('<title>' + esc(fullName) + '</title>');

    /* defs */
    o.push('<defs>');
    o.push('<linearGradient id="' + id + '-bg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + t.bg[0] + '"/><stop offset="1" stop-color="' + t.bg[1] + '"/></linearGradient>');
    o.push('<linearGradient id="' + id + '-bgu" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="' + W + '" y2="' + H + '">' +
      '<stop offset="0" stop-color="' + t.bg[0] + '"/><stop offset="1" stop-color="' + t.bg[1] + '"/></linearGradient>');
    o.push('<radialGradient id="' + id + '-g1" cx="0.5" cy="0.5" r="0.5">' +
      '<stop offset="0" stop-color="' + accent + '" stop-opacity="0.30"/><stop offset="0.6" stop-color="' + accent + '" stop-opacity="0.10"/><stop offset="1" stop-color="' + accent + '" stop-opacity="0"/></radialGradient>');
    o.push('<radialGradient id="' + id + '-g2" cx="0.5" cy="0.5" r="0.5">' +
      '<stop offset="0" stop-color="' + accent2 + '" stop-opacity="0.26"/><stop offset="1" stop-color="' + accent2 + '" stop-opacity="0"/></radialGradient>');
    o.push('<clipPath id="' + id + '-clip"><rect x="0" y="0" width="' + W + '" height="' + H + '" rx="24"/></clipPath>');
    o.push('</defs>');

    /* 背景 + 装饰 */
    o.push('<g clip-path="url(#' + id + '-clip)">');
    o.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + id + '-bg)"/>');
    o.push(decoMarkup(t.deco, t, id));
    o.push('</g>');
    o.push('<rect x="1.5" y="1.5" width="' + (W - 3) + '" height="' + (H - 3) + '" rx="22.5" fill="none" stroke="' + t.border + '" stroke-width="3"/>');

    /* 左上角标签 */
    o.push(iconStar(PAD, 43, 14, accent));
    o.push('<text x="' + (PAD + 21) + '" y="55.5" font-family="' + ff + '" font-size="12" font-weight="700" letter-spacing="2.2" fill="' + t.muted + '">GITHUB REPOSITORY</text>');

    /* 右上角：语言胶囊（+ 归档徽标） */
    var rx = RIGHT;
    if (lang) {
      var pillFont = '600 13px ' + font;
      var pillTextW = measure(lang, pillFont);
      var pillW = 14 + 9 + 7 + pillTextW + 15;
      var px = rx - pillW, py = 37, ph = 28, pcy = py + ph / 2;
      o.push('<rect x="' + n2(px) + '" y="' + py + '" width="' + n2(pillW) + '" height="' + ph + '" rx="14" fill="' + t.pill + '" stroke="' + t.border + '" stroke-width="1"/>');
      o.push('<circle cx="' + n2(px + 18.5) + '" cy="' + pcy + '" r="4.5" fill="' + (langColor || accent) + '"/>');
      o.push('<text x="' + n2(px + 30) + '" y="' + n2(pcy + 4.6) + '" font-family="' + ff + '" font-size="13" font-weight="600" fill="' + t.fg + '">' + esc(lang) + '</text>');
      rx = px - 8;
    }
    if (archived) {
      var aw = measure('已归档', '600 12px ' + font) + 22;
      var ax = rx - aw;
      o.push('<rect x="' + n2(ax) + '" y="38" width="' + n2(aw) + '" height="26" rx="13" fill="' + accent2 + '" fill-opacity="0.20" stroke="' + t.border + '" stroke-width="1"/>');
      o.push('<text x="' + n2(ax + aw / 2) + '" y="55.2" text-anchor="middle" font-family="' + ff + '" font-size="12" font-weight="700" fill="' + t.fg + '">已归档</text>');
    }

    /* 仓库名：owner / name，自适应字号 */
    var sep = ' / ';
    var nameMaxW = W - PAD * 2;
    var nameSize = 34;
    var wWhole = function (sz, nm) {
      return measure(owner, '600 ' + sz + 'px ' + font) + measure(sep, '500 ' + sz + 'px ' + font) + measure(nm, '800 ' + sz + 'px ' + font);
    };
    while (nameSize > 22 && wWhole(nameSize, name) > nameMaxW) nameSize -= 1;
    var shownName = name;
    if (wWhole(nameSize, name) > nameMaxW) {
      var base = name;
      for (var cut = base.length - 1; cut >= 1; cut--) {
        var candName = base.slice(0, cut).replace(/\s+$/, '') + '…';
        shownName = candName;
        if (wWhole(nameSize, candName) <= nameMaxW) break;
      }
    }
    o.push('<text x="' + PAD + '" y="110" font-family="' + ff + '" font-size="' + nameSize + '">' +
      '<tspan fill="' + t.muted + '" font-weight="600">' + esc(owner) + '</tspan>' +
      '<tspan fill="' + t.muted + '" font-weight="500" fill-opacity="0.62">' + esc(sep) + '</tspan>' +
      '<tspan fill="' + t.fg + '" font-weight="800">' + esc(shownName) + '</tspan></text>');

    /* 描述（最多两行） */
    if (fields.desc) {
      var descFont = '400 15px ' + font;
      if (desc) {
        var dl = wrapText(desc, descFont, 700, 2);
        for (var i = 0; i < dl.length; i++) {
          o.push('<text x="' + PAD + '" y="' + (144 + i * 24) + '" font-family="' + ff + '" font-size="15" fill="' + t.muted + '">' + esc(dl[i]) + '</text>');
        }
      } else {
        o.push('<text x="' + PAD + '" y="144" font-family="' + ff + '" font-size="14.5" font-style="italic" fill="' + t.muted + '" fill-opacity="0.85">（这个仓库还没有填写简介）</text>');
      }
    }

    /* Topics 标签（最多 4 个） */
    if (fields.topics && topics.length) {
      var tf = '600 12px ' + font;
      var tx = PAD, ty = 185, th = 25;
      for (var k = 0; k < topics.length && k < 4; k++) {
        var label = '#' + topics[k];
        var tw = measure(label, tf) + 20;
        if (tx + tw > RIGHT) break;
        o.push('<rect x="' + n2(tx) + '" y="' + ty + '" width="' + n2(tw) + '" height="' + th + '" rx="12.5" fill="' + accent + '" fill-opacity="0.14" stroke="' + accent + '" stroke-opacity="0.42" stroke-width="1"/>');
        o.push('<text x="' + n2(tx + 10) + '" y="' + n2(ty + 17.2) + '" font-family="' + ff + '" font-size="12" font-weight="600" fill="' + t.fg + '">' + esc(label) + '</text>');
        tx += tw + 8;
      }
    }

    /* 底部统计栏 */
    var stats = [];
    if (fields.stars) stats.push({ icon: 'star', text: fmt(stars), color: t.fg, weight: 700, iconColor: accent });
    if (fields.forks) stats.push({ icon: 'fork', text: fmt(forks), color: t.fg, weight: 600, iconColor: t.muted });
    if (fields.issues) stats.push({ icon: 'issue', text: fmt(issues), color: t.fg, weight: 600, iconColor: t.muted });
    if (fields.license && lic) stats.push({ icon: 'scale', text: lic.length > 16 ? lic.slice(0, 15) + '…' : lic, color: t.fg, weight: 600, iconColor: t.muted });
    if (fields.updated && pushed) stats.push({ icon: 'clock', text: '更新于 ' + pushed, color: t.muted, weight: 500, iconColor: t.muted, size: 12.5 });

    if (stats.length) {
      o.push('<path d="M' + PAD + ' 224H' + RIGHT + '" stroke="' + t.border + '" stroke-width="1" stroke-opacity="0.6"/>');
      var sx = PAD, baseY = 258, iconS = 16, gapIcon = 5.5, gapItem = 20;
      for (var s = 0; s < stats.length; s++) {
        var it = stats[s];
        var fs = it.size || 13.5;
        var tw2 = measure(it.text, it.weight + ' ' + fs + 'px ' + font);
        var itemW = iconS + gapIcon + tw2;
        if (sx + itemW > RIGHT) break;
        var iy = baseY - 5.2 - iconS / 2;
        if (it.icon === 'star') o.push(iconStar(sx, iy, iconS, it.iconColor));
        else if (it.icon === 'fork') o.push(iconFork(sx, iy, iconS, it.iconColor));
        else if (it.icon === 'issue') o.push(iconIssue(sx, iy, iconS, it.iconColor));
        else if (it.icon === 'scale') o.push(iconScale(sx, iy, iconS, it.iconColor));
        else o.push(iconClock(sx, iy, iconS, it.iconColor));
        o.push('<text x="' + n2(sx + iconS + gapIcon) + '" y="' + baseY + '" font-family="' + ff + '" font-size="' + fs + '" font-weight="' + it.weight + '" fill="' + it.color + '">' + esc(it.text) + '</text>');
        sx += itemW + gapItem;
      }
    }

    /* 水印 */
    o.push('<text x="' + RIGHT + '" y="285" text-anchor="end" font-family="' + esc(MONO) + '" font-size="10" letter-spacing="1.6" fill="' + t.muted + '" fill-opacity="0.5">REPOCARD</text>');

    o.push('</svg>');
    return o.join('');
  }

  /* ---------- 导出 ---------- */
  function svgBlob(svg) {
    return new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml;charset=utf-8' });
  }

  function svgToPngBlob(svg, scale) {
    scale = scale || 2;
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      var img = new Image();
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = W * scale;
          canvas.height = H * scale;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob); else reject(new Error('PNG 生成失败'));
          }, 'image/png');
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('无法渲染 SVG 为 PNG')); };
      img.src = url;
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1200);
  }

  global.RepoCard = {
    renderCard: renderCard,
    svgBlob: svgBlob,
    svgToPngBlob: svgToPngBlob,
    downloadBlob: downloadBlob,
    WIDTH: W,
    HEIGHT: H
  };
})(window);
