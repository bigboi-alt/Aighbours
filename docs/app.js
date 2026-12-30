(function () {
  // 1. Theme toggle (Bloodline Dark <-> Notion Warm Paper)
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  var savedMode = localStorage.getItem('vein_site_mode') || 'dark';
  root.setAttribute('data-mode', savedMode);
  themeBtn.textContent = savedMode === 'dark' ? 'paper' : 'obsidian';

  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-mode') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-mode', next);
    localStorage.setItem('vein_site_mode', next);
    themeBtn.textContent = next === 'dark' ? 'paper' : 'obsidian';
  });

  // 2. Razor-thin bloodline scroll progress
  var scrollBar = document.getElementById('scroll-bar');
  window.addEventListener(
    'scroll',
    function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? (doc.scrollTop / max) * 100 : 0;
      scrollBar.style.width = pct.toFixed(2) + '%';
    },
    { passive: true }
  );

  // 3. Interactive ASCII Vein Field + VEIN Block Wordmark
  var canvasEl = document.getElementById('ascii-canvas');
  var toggleEl = document.getElementById('ascii-toggle');
  var fpsEl = document.getElementById('ascii-fps');

  var WORD = [
    '██╗   ██╗███████╗██╗███╗   ██╗',
    '██║   ██║██╔════╝██║████╗  ██║',
    '██║   ██║█████╗  ██║██╔██╗ ██║',
    '╚██╗ ██╔╝██╔══╝  ██║██║╚██╗██║',
    ' ╚████╔╝ ███████╗██║██║ ╚████║',
    '  ╚═══╝  ╚══════╝╚═╝╚═╝  ╚═══╝',
  ];

  var COLS = 74;
  var ROWS = 12;
  var GLYPHS = [' ', ' ', '·', '·', '─', '┼', '░', '▒'];
  var pointer = { x: -10, y: -10, active: false };
  var running = true;
  var tick = 0;

  canvasEl.addEventListener('mousemove', function (e) {
    var rect = canvasEl.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * COLS;
    pointer.y = ((e.clientY - rect.top) / rect.height) * ROWS;
    pointer.active = true;
  });

  canvasEl.addEventListener('mouseleave', function () {
    pointer.active = false;
  });

  toggleEl.addEventListener('click', function () {
    running = !running;
    toggleEl.textContent = running ? 'ascii: live' : 'ascii: paused';
    fpsEl.textContent = running ? 'STREAM // ACTIVE' : 'STREAM // PAUSED';
  });

  function esc(ch) {
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '&') return '&amp;';
    return ch;
  }

  function renderAscii() {
    var wordTop = Math.floor((ROWS - WORD.length) / 2);
    var wordLeft = Math.floor((COLS - WORD[0].length) / 2);
    var pulseX = ((tick * 0.75) % (COLS + 16)) - 8;
    var lines = [];

    for (var y = 0; y < ROWS; y++) {
      var line = '';
      var wordRow = y - wordTop;
      var wordStr = wordRow >= 0 && wordRow < WORD.length ? WORD[wordRow] : null;

      for (var x = 0; x < COLS; x++) {
        var wc = wordStr && x >= wordLeft && x < wordLeft + wordStr.length ? wordStr[x - wordLeft] : ' ';
        var dx = x - pointer.x;
        var dy = (y - pointer.y) * 1.9;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var ripple = pointer.active && dist < 5.5 ? Math.sin(dist * 1.6 - tick * 0.35) : 0;

        if (wc !== ' ') {
          var isPulse = Math.abs(x - pulseX) < 3 || (pointer.active && dist < 4.2);
          line += isPulse ? '<span class="hot">' + esc(wc) + '</span>' : '<span class="hi">' + esc(wc) + '</span>';
        } else if (pointer.active && dist < 4.8 && ripple > 0.15) {
          line += '<span class="hot">+</span>';
        } else {
          var wave =
            Math.sin(x * 0.22 + tick * 0.12) +
            Math.cos(y * 0.75 - tick * 0.08) +
            Math.sin((x + y) * 0.18 - tick * 0.1);
          var idx = Math.floor(((wave + 3) / 6) * GLYPHS.length);
          idx = Math.max(0, Math.min(GLYPHS.length - 1, idx));
          var ch = GLYPHS[idx];
          if (Math.abs(x - pulseX) < 1.2 && y % 2 === 0) {
            line += '<span class="hot">─</span>';
          } else {
            line += ch;
          }
        }
      }
      lines.push(line);
    }

    canvasEl.innerHTML = lines.join('\n');
  }

  renderAscii();
  setInterval(function () {
    if (!running) return;
    tick += 1;
    renderAscii();
  }, 85);

  // 4. Live ASCII Peer Context Bus Simulation
  var pipeEl = document.getElementById('ascii-pipeline');
  var pipeStep = 0;
  var frames = [
    '  [opencode] ──(diff: src/lib.rs)──▶  [peer bus]  ··············▶  [atlas]   idle',
    '  [opencode] ·····················▶  [peer bus]  ──(context)──▶  [atlas]   reviewing',
    '  [opencode] ·····················▶  [peer bus]  ◀─(handoff)───  [atlas]   verified',
    '  [opencode] ──(tests pass 100%)──▶  [peer bus]  ──(sync ok)──▶  [drift]   ollama ready',
  ];
  function renderPipe() {
    var cur = frames[pipeStep % frames.length];
    pipeEl.textContent =
      'WORKSPACE: ./aiboughers   ROLE BAR: [OpenCode:cli] [Atlas:architect] [Drift:local]\n' +
      '─────────────────────────────────────────────────────────────────────────────────\n' +
      cur;
    pipeStep += 1;
  }
  renderPipe();
  setInterval(renderPipe, 1800);

  // 5. GitHub Releases Auto-Sync
  function detectRepo() {
    var params = new URLSearchParams(window.location.search);
    if (params.get('repo')) return params.get('repo');
    var host = window.location.hostname;
    if (host.endsWith('.github.io')) {
      var owner = host.split('.')[0];
      var parts = window.location.pathname.split('/').filter(Boolean);
      return owner + '/' + (parts[0] || 'Aighbours');
    }
    return 'bigboi-alt/Aighbours';
  }

  function detectOS() {
    var ua = navigator.userAgent.toLowerCase();
    if (ua.indexOf('mac') !== -1) return 'macos';
    if (ua.indexOf('linux') !== -1) return 'linux';
    return 'windows';
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function pickAsset(assets, patterns) {
    for (var i = 0; i < patterns.length; i++) {
      for (var j = 0; j < assets.length; j++) {
        if (patterns[i].test(assets[j].name)) return assets[j];
      }
    }
    return null;
  }

  var repo = detectRepo();
  var selectedOs = detectOS();
  var releasesPage = 'https://github.com/' + repo + '/releases';
  var cachedAssets = [];
  var cachedTag = 'v0.1.0';

  document.getElementById('repo-link').href = 'https://github.com/' + repo;
  document.getElementById('all-releases-link').href = releasesPage;
  document.getElementById('detected-os').textContent = 'OS: ' + selectedOs.toUpperCase();

  function updatePrimaryCta(os) {
    selectedOs = os;
    var tabs = document.querySelectorAll('.os-tab');
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-os') === os);
    });

    var winZip = pickAsset(cachedAssets, [/portable\.zip$/i, /windows.*\.zip$/i, /\.msi$/i, /\.exe$/i]);
    var macAsset = pickAsset(cachedAssets, [/\.dmg$/i, /darwin.*\.tar\.gz$/i, /\.app\.tar\.gz$/i]);
    var linuxAsset = pickAsset(cachedAssets, [/\.AppImage$/i, /\.deb$/i, /\.rpm$/i]);
    var target = os === 'macos' ? macAsset : os === 'linux' ? linuxAsset : winZip;

    var btn = document.getElementById('primary-download');
    var label = document.getElementById('primary-cta-label');
    var meta = document.getElementById('primary-asset-meta');

    if (target) {
      btn.href = target.browser_download_url;
      label.textContent = 'Download for ' + os.charAt(0).toUpperCase() + os.slice(1) + ' (' + cachedTag + ')';
      meta.textContent = target.name + ' · ' + formatBytes(target.size) + ' · direct github release';
    } else {
      btn.href = releasesPage;
      label.textContent = 'Download Latest (' + cachedTag + ')';
    }
  }

  document.querySelectorAll('.os-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      updatePrimaryCta(tab.getAttribute('data-os'));
    });
  });

  fetch('https://api.github.com/repos/' + repo + '/releases/latest')
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (rel) {
      cachedAssets = rel.assets || [];
      cachedTag = rel.tag_name || 'v0.1.0';
      var date = rel.published_at ? rel.published_at.slice(0, 10) : 'latest';

      document.getElementById('nav-version').textContent = cachedTag;
      document.getElementById('release-badge').textContent = 'LATEST ' + cachedTag + ' · ' + date;
      document.getElementById('stat-version').textContent = cachedTag;
      document.getElementById('stat-date').textContent = date;

      updatePrimaryCta(selectedOs);

      var winZip = pickAsset(cachedAssets, [/portable\.zip$/i, /windows.*\.zip$/i]);
      var winExe = pickAsset(cachedAssets, [/-setup\.exe$/i, /\.exe$/i]);
      var winMsi = pickAsset(cachedAssets, [/\.msi$/i]);
      var macDmg = pickAsset(cachedAssets, [/\.dmg$/i]);
      var linuxApp = pickAsset(cachedAssets, [/\.AppImage$/i]);
      var linuxDeb = pickAsset(cachedAssets, [/\.deb$/i]);

      var rows = [
        { title: 'Windows Portable (.zip)', asset: winZip },
        { title: 'Windows Installer (.exe)', asset: winExe },
        { title: 'Windows MSI (.msi)', asset: winMsi },
        { title: 'macOS Universal (.dmg)', asset: macDmg },
        { title: 'Linux AppImage (.AppImage)', asset: linuxApp },
        { title: 'Linux Debian/Ubuntu (.deb)', asset: linuxDeb },
      ];

      var listEl = document.getElementById('platform-list');
      listEl.innerHTML = '';
      rows.forEach(function (row) {
        var a = document.createElement('a');
        a.className = 'release-row';
        a.href = row.asset ? row.asset.browser_download_url : releasesPage;
        if (!row.asset) a.target = '_blank';
        a.innerHTML =
          '<div class="release-row-left"><span class="release-row-title">' +
          row.title +
          '</span><span class="release-row-meta mono">' +
          (row.asset ? row.asset.name + ' · ' + formatBytes(row.asset.size) : 'view on github releases') +
          '</span></div><span class="release-row-dl mono">' +
          (row.asset ? 'download ↓' : 'open ↗') +
          '</span>';
        listEl.appendChild(a);
      });
    })
    .catch(function () {
      document.getElementById('release-badge').textContent = 'GITHUB RELEASES READY';
      document.getElementById('primary-download').href = releasesPage;
    });
})();
