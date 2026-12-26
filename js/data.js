/* ============================================================
 * RepoCard · 数据：主题与 GitHub 语言配色
 * 语言颜色取自 GitHub linguist（常用语言精简版）
 * ============================================================ */
(function (global) {
  'use strict';

  var THEMES = {
    midnight: {
      name: '暗夜', font: 'sans', deco: 'blobs',
      bg: ['#0d1117', '#18202e'], border: '#30363d',
      fg: '#e6edf3', muted: '#8b949e', accent: '#58a6ff', accent2: '#bc8cff',
      pill: 'rgba(110,118,129,0.24)'
    },
    paper: {
      name: '素纸', font: 'sans', deco: 'rings',
      bg: ['#ffffff', '#e9eef6'], border: '#c9d1d9',
      fg: '#1f2328', muted: '#59636e', accent: '#0969da', accent2: '#8250df',
      pill: 'rgba(175,184,193,0.28)'
    },
    neon: {
      name: '霓虹', font: 'sans', deco: 'grid',
      bg: ['#0b0d1a', '#1c0b2e'], border: 'rgba(167,139,250,0.72)',
      fg: '#f1f3ff', muted: '#9aa4c7', accent: '#22d3ee', accent2: '#f472b6',
      pill: 'rgba(34,211,238,0.14)'
    },
    sunset: {
      name: '日落', font: 'sans', deco: 'sun',
      bg: ['#ff9f6e', '#ffd27a'], border: 'rgba(124,45,18,0.42)',
      fg: '#3a1a0e', muted: 'rgba(58,26,14,0.76)', accent: '#b91c1c', accent2: '#fff7ed',
      pill: 'rgba(255,255,255,0.38)'
    },
    terminal: {
      name: '终端', font: 'mono', deco: 'scanlines',
      bg: ['#07100a', '#0e1c12'], border: '#1f4a2e',
      fg: '#b9f6ca', muted: '#5f9375', accent: '#22c55e', accent2: '#facc15',
      pill: 'rgba(34,197,94,0.12)'
    },
    aurora: {
      name: '极光', font: 'sans', deco: 'waves',
      bg: ['#061019', '#0c2736'], border: '#1c4258',
      fg: '#e6f6ff', muted: '#7ea6bc', accent: '#34d399', accent2: '#60a5fa',
      pill: 'rgba(96,165,250,0.16)'
    }
  };
  var THEME_ORDER = ['midnight', 'paper', 'neon', 'sunset', 'terminal', 'aurora'];

  /* GitHub linguist 语言配色 */
  var LANG_COLORS = {
    'JavaScript': '#f1e05a', 'TypeScript': '#3178c6', 'Python': '#3572A5', 'Java': '#b07219',
    'Go': '#00ADD8', 'Rust': '#dea584', 'C': '#555555', 'C++': '#f34b7d', 'C#': '#178600',
    'Ruby': '#701516', 'PHP': '#4F5D95', 'Swift': '#F05138', 'Kotlin': '#A97BFF',
    'Dart': '#00B4AB', 'Shell': '#89e051', 'PowerShell': '#012456', 'HTML': '#e34c26',
    'CSS': '#563d7c', 'SCSS': '#c6538c', 'Vue': '#41b883', 'Svelte': '#ff3e00',
    'Astro': '#ff5a03', 'Lua': '#000080', 'R': '#198CE7', 'Scala': '#c22d40',
    'Elixir': '#6e4a7e', 'Erlang': '#B83998', 'Haskell': '#5e5086', 'Zig': '#ec915c',
    'Objective-C': '#438eff', 'Perl': '#0298c3', 'Julia': '#a270ba', 'Clojure': '#db5855',
    'OCaml': '#ef7a08', 'Nix': '#7e7eff', 'HCL': '#844FBA', 'Solidity': '#AA6746',
    'Jupyter Notebook': '#DA5B0B', 'Dockerfile': '#384d54', 'Makefile': '#427819',
    'Assembly': '#6E4C13', 'TeX': '#3D6117', 'MDX': '#fcb32c', 'GDScript': '#355570',
    'CoffeeScript': '#244776', 'Elm': '#60B5CC', 'F#': '#b845fc', 'Groovy': '#4298b8',
    'MATLAB': '#e16737', 'Racket': '#3c5caa', 'Scheme': '#1e4aec', 'Vim Script': '#199f4b',
    'WebAssembly': '#04133b', 'Blade': '#f7523f', 'EJS': '#a91e50', 'Handlebars': '#f7931e',
    'Pug': '#a86454', 'Twig': '#c1d026', 'Nim': '#ffc200', 'Crystal': '#000100',
    'Fortran': '#4d41b1', 'COBOL': '#005ca5', 'Pascal': '#E3F171', 'Prolog': '#74283c',
    'Smalltalk': '#596706', 'Tcl': '#e4cc98', 'Verilog': '#b2b7f8', 'VHDL': '#adb2cb',
    'Rich Text Format': '#9c9c9c', 'Visual Basic .NET': '#945db7', 'Batchfile': '#C1F12E',
    'QML': '#44a51c', 'Haxe': '#df7900', 'Cuda': '#3A4E3A', 'Cap\u2019n Proto': '#c42727'
  };

  /* 供页面逻辑复用：把仓库名/字段统一成可读格式 */
  var DEFAULTS = {
    theme: 'midnight',
    fields: {
      desc: true, topics: true, stars: true, forks: true,
      issues: true, license: true, updated: true
    },
    langAccent: true,
    mdFile: 'card.svg'
  };

  global.RepoCardData = {
    THEMES: THEMES,
    THEME_ORDER: THEME_ORDER,
    LANG_COLORS: LANG_COLORS,
    DEFAULTS: DEFAULTS
  };
})(window);
