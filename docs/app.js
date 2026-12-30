(function () {
  // 1. Paper / Obsidian mode toggle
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

  // 3. Changing & Glitching Editorial ASCII Art (no frame, no buttons)
  var artEl = document.getElementById('ascii-art');

  var SCENES = [
    [
      '               .         *            .        .          .      ',
      '        .           /\\         .          /\\         .           ',
      '               .   /  \\    .     /\\      /  \\             .      ',
      '          /\\      / /\\ \\        /  \\    / /\\ \\      /\\           ',
      '     ____/  \\____/ /  \\ \\______/ /\\ \\__/ /  \\ \\____/  \\____      ',
      '         \\  /    \\ \\  / /      \\ \\/ /  \\ \\  / /    \\  /          ',
      '          \\/      \\ \\/ /        \\  /    \\ \\/ /      \\/           ',
      '               .   \\  /    .     \\/      \\  /             .      ',
      '        .           \\/          .         \\/          .          ',
      '               *         .            *        .                 ',
    ],
    [
      '                 |                    |                    |     ',
      '           .----(+)------------------(+)------------------(+).   ',
      '          /      |         /\\         |         /\\         | \\   ',
      '         |   ___ | ___    /  \\   ___  |  ___   /  \\   ___  |  |  ',
      '         |  |   \\|/   |  / /\\ \\ |   \\ | /   | / /\\ \\ |   | |  |  ',
      '         |  |   (+)   |  \\ \\/ / |   (+)     | \\ \\/ / |   | |  |  ',
      '         |  |___/|\\___|   \\  /  |___/ | \\___|  \\  /  |___| |  |  ',
      '          \\      |         \\/         |         \\/         | /   ',
      '           `----(+)------------------(+)------------------(+)\'   ',
      '                 |                    |                    |     ',
    ],
    [
      '                        .       |       .                        ',
      '                   .     \\      |      /     .                   ',
      '              .           \\  .--+--.  /           .              ',
      '         `----.____        \\/   |   \\/        ____.----\'         ',
      '                   `---.___/   (+)   \\___---\'                    ',
      '                   .---\'   \\   /|\\   /   `---.                   ',
      '         .----\'             \\ / | \\ /             `----.         ',
      '              `             / `--+--\' \\             \'            ',
      '                   `       /     |     \\       \'                 ',
      '                          \'      |      `                        ',
    ],
    [
      '          _   _     _____     ___     _   _                      ',
      '         | | | |   | ____|   |_ _|   | \\ | |                     ',
      '         | | | |   |  _|      | |    |  \\| |                     ',
      '         | |_| |   | |___     | |    | |\\  |                     ',
      '          \\___/    |_____|   |___|   |_| \\_|                     ',
      '         ───────┬──────────┬──────────┬───────                   ',
      '                │          │          │                          ',
      '             [cli]      [local]     [byok]                       ',
      '                └──────────┼──────────┘                          ',
      '                           ▼                                     ',
    ],
  ];

  var GLITCH_CHARS = '!@#$%^&*+=-~?/\\|░▒▓█<>{}[]';
  var sceneIdx = 0;
  var nextSceneIdx = 1;
  var frameTick = 0;
  var glitchBurst = 0;
  var mouseCol = -1;
  var mouseRow = -1;

  artEl.addEventListener('mousemove', function (e) {
    var rect = artEl.getBoundingClientRect();
    mouseCol = Math.floor(((e.clientX - rect.left) / rect.width) * 66);
    mouseRow = Math.floor(((e.clientY - rect.top) / rect.height) * 10);
    glitchBurst = Math.max(glitchBurst, 5);
  });

  artEl.addEventListener('mouseleave', function () {
    mouseCol = -1;
    mouseRow = -1;
  });

  function escHtml(ch) {
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '&') return '&amp;';
    return ch;
  }

  function renderArt() {
    var cur = SCENES[sceneIdx];
    var nxt = SCENES[nextSceneIdx];
    var rows = cur.length;
    var cols = cur[0].length;
    var morphing = frameTick % 68 > 54;
    var morphProgress = morphing ? ((frameTick % 68) - 54) / 14 : 0;

    if (frameTick % 68 === 0 && frameTick > 0) {
      sceneIdx = nextSceneIdx;
      nextSceneIdx = (nextSceneIdx + 1) % SCENES.length;
      glitchBurst = 8;
    }

    if (frameTick % 23 === 0) {
      glitchBurst = 4;
    }

    var rowShift = {};
    if (glitchBurst > 0) {
      var r1 = Math.floor(Math.random() * rows);
      var r2 = Math.floor(Math.random() * rows);
      rowShift[r1] = Math.random() > 0.5 ? 2 : -2;
      rowShift[r2] = Math.random() > 0.5 ? 1 : -1;
      glitchBurst -= 1;
    }

    var htmlLines = [];
    for (var y = 0; y < rows; y++) {
      var shift = rowShift[y] || 0;
      var lineOut = '';
      for (var x = 0; x < cols; x++) {
        var sx = x - shift;
        var curLine = cur[y] || '';
        var nxtLine = nxt[y] || '';
        var baseChar = sx >= 0 && sx < curLine.length ? curLine[sx] : ' ';
        var targetChar = x < nxtLine.length ? nxtLine[x] : ' ';
        var ch = baseChar;

        if (morphing) {
          var diag = (x / cols + y / rows) * 0.5;
          if (morphProgress > diag) {
            ch = Math.abs(morphProgress - diag) < 0.08 ? GLITCH_CHARS[(x + y + frameTick) % GLITCH_CHARS.length] : targetChar;
          }
        }

        var nearPointer = mouseCol >= 0 && Math.abs(x - mouseCol) <= 3 && Math.abs(y - mouseRow) <= 1;
        var isGlitchCell =
          (shift !== 0 && ch !== ' ' && Math.random() < 0.24) ||
          (nearPointer && Math.random() < 0.38);

        if (isGlitchCell) {
          var gc = GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
          lineOut += '<span class="b">' + escHtml(gc) + '</span>';
        } else if (ch === '+' || ch === '*' || ch === '▼') {
          lineOut += '<span class="b">' + escHtml(ch) + '</span>';
        } else if (ch === '(' || ch === ')' || ch === '|' || ch === '█') {
          lineOut += '<span class="w">' + escHtml(ch) + '</span>';
        } else if (ch === '.' || ch === '·') {
          lineOut += '<span class="d">' + escHtml(ch) + '</span>';
        } else {
          lineOut += escHtml(ch);
        }
      }
      htmlLines.push(lineOut);
    }
    artEl.innerHTML = htmlLines.join('\n');
    frameTick += 1;
  }

  renderArt();
  setInterval(renderArt, 95);

  // 4. Arya Creator Mark Card + Top-Left to Bottom-Right Pixel Tidal Wave
  var triggerBtn = document.getElementById('creator-trigger');
  var modal = document.getElementById('creator-modal');
  var card = document.getElementById('creator-card');
  var closeBtn = document.getElementById('creator-close');
  var waveCanvas = document.getElementById('pixel-wave-canvas');
  var waveAnimId = null;

  function triggerPixelTidalWave() {
    var rect = card.getBoundingClientRect();
    var w = Math.max(300, Math.floor(rect.width));
    var h = Math.max(200, Math.floor(rect.height));
    waveCanvas.width = w;
    waveCanvas.height = h;

    var ctx = waveCanvas.getContext('2d');
    if (!ctx) return;

    if (waveAnimId) cancelAnimationFrame(waveAnimId);

    var cell = 10;
    var cols = Math.ceil(w / cell);
    var rows = Math.ceil(h / cell);
    var maxDist = cols + rows;
    var start = performance.now();
    var duration = 1050;

    function step(now) {
      var t = (now - start) / duration;
      ctx.clearRect(0, 0, w, h);

      if (t >= 1.15) {
        waveAnimId = null;
        return;
      }

      var front = t * (maxDist + 16) - 6;

      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          // Top-left (0,0) -> Bottom-right (cols,rows) diagonal tidal crest
          var d = c + r;
          var delta = front - d;
          if (delta > 0 && delta < 14) {
            var strength = Math.sin((delta / 14) * Math.PI);
            var swingX = Math.sin(t * 14 + r * 0.45) * 4 * strength;
            var swingY = Math.cos(t * 12 + c * 0.45) * 4 * strength;
            var size = Math.max(2, (cell - 2) * strength);

            // Alternating crisp white, matte silver, and razor blood-red crest pixels
            var n = (c * 31 + r * 17) % 19;
            if (n === 0) {
              ctx.fillStyle = 'rgba(217, 38, 56, ' + (0.85 * strength).toFixed(2) + ')';
            } else if (n < 7) {
              ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.55 * strength).toFixed(2) + ')';
            } else {
              ctx.fillStyle = 'rgba(130, 130, 130, ' + (0.28 * strength).toFixed(2) + ')';
            }

            ctx.fillRect(
              c * cell + swingX + (cell - size) * 0.5,
              r * cell + swingY + (cell - size) * 0.5,
              size,
              size
            );
          }
        }
      }

      waveAnimId = requestAnimationFrame(step);
    }

    waveAnimId = requestAnimationFrame(step);
  }

  function openCreatorCard() {
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    card.classList.remove('open');
    void card.offsetWidth;
    card.classList.add('open');
    triggerPixelTidalWave();
  }

  function closeCreatorCard() {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    card.classList.remove('open');
    if (waveAnimId) {
      cancelAnimationFrame(waveAnimId);
      waveAnimId = null;
    }
  }

  triggerBtn.addEventListener('click', openCreatorCard);
  closeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    closeCreatorCard();
  });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeCreatorCard();
  });

  // Touching / clicking / hovering the card fires the top-left -> bottom-right pixel tidal wave
  var lastWaveAt = 0;
  function maybeWave() {
    var now = Date.now();
    if (now - lastWaveAt > 420) {
      lastWaveAt = now;
      triggerPixelTidalWave();
    }
  }
  card.addEventListener('mouseenter', maybeWave);
  card.addEventListener('touchstart', maybeWave, { passive: true });
  card.addEventListener('click', function (e) {
    if (e.target.closest('a') || e.target.closest('button')) return;
    triggerPixelTidalWave();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeCreatorCard();
    }
  });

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
    document.querySelectorAll('.os-tab').forEach(function (t) {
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
      label.textContent =
        'Download for ' + os.charAt(0).toUpperCase() + os.slice(1) + ' (' + cachedTag + ')';
      meta.textContent =
        target.name + ' · ' + formatBytes(target.size) + ' · direct github release';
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
      document.getElementById('release-badge').textContent = cachedTag + ' · ' + date;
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
          (row.asset
            ? row.asset.name + ' · ' + formatBytes(row.asset.size)
            : 'view on github releases') +
          '</span></div><span class="release-row-dl mono">' +
          (row.asset ? 'download ↓' : 'open ↗') +
          '</span>';
        listEl.appendChild(a);
      });
    })
    .catch(function () {
      document.getElementById('primary-download').href = releasesPage;
    });
})();
