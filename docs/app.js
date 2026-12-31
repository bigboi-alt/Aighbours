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

  // 3. Hand-Drawn Chalk/Brush VEIN Art with Changing Variants & Glitch Slices
  var brushStage = document.getElementById('brush-stage');
  var glyphDef = document.getElementById('vein-glyphs-def');
  var sliceTop = document.getElementById('art-slice-top');
  var sliceMid = document.getElementById('art-slice-mid');
  var sliceBot = document.getElementById('art-slice-bot');
  var ghostBlood = document.getElementById('art-ghost-blood');
  var chalkNoise = document.getElementById('chalk-noise');

  var VARIANTS = [
    [
      'M 88 38 C 99 76, 114 118, 128 158 C 136 125, 152 72, 174 28',
      'M 206 44 C 202 82, 198 118, 200 150 M 196 48 C 220 42, 244 38, 268 35 M 198 96 C 218 92, 236 89, 254 86 M 196 148 C 222 145, 246 140, 272 132',
      'M 318 32 C 314 74, 310 116, 308 156 M 294 38 C 310 34, 328 32, 342 32 M 288 154 C 306 153, 324 150, 340 147',
      'M 374 158 C 378 114, 384 68, 390 26 C 412 72, 434 114, 456 150 C 462 108, 470 64, 480 22',
    ],
    [
      'M 82 32 C 98 78, 115 122, 131 162 C 142 120, 158 68, 178 24',
      'M 210 38 C 204 78, 196 122, 196 154 M 192 42 C 218 36, 248 34, 272 32 M 196 94 C 220 90, 238 86, 258 84 M 192 152 C 220 148, 248 144, 276 138',
      'M 322 28 C 316 74, 310 118, 304 160 M 292 32 C 312 30, 332 28, 346 28 M 286 156 C 306 156, 326 152, 344 150',
      'M 370 162 C 376 112, 382 64, 392 22 C 414 70, 436 116, 454 154 C 464 108, 474 62, 486 20',
    ],
    [
      'M 92 42 C 102 80, 114 116, 126 154 C 138 122, 152 76, 170 32',
      'M 204 48 C 200 84, 198 116, 202 146 M 198 52 C 222 46, 242 42, 266 40 M 199 98 C 216 95, 234 92, 252 90 M 198 145 C 222 142, 246 136, 268 128',
      'M 316 36 C 313 76, 311 114, 310 152 M 298 40 C 312 38, 326 36, 338 36 M 290 150 C 308 149, 324 146, 336 144',
      'M 376 154 C 380 112, 386 72, 390 30 C 412 74, 432 112, 458 146 C 464 106, 470 66, 476 26',
    ],
  ];

  function applyVariant(idx) {
    var paths = glyphDef.querySelectorAll('path');
    var v = VARIANTS[idx % VARIANTS.length];
    for (var i = 0; i < paths.length; i++) {
      paths[i].setAttribute('d', v[i]);
    }
    var markup = glyphDef.innerHTML;
    sliceTop.innerHTML = markup;
    sliceMid.innerHTML = markup;
    sliceBot.innerHTML = markup;
    ghostBlood.innerHTML = markup;
  }

  var artVariant = 0;
  var artGlitchTicks = 0;
  applyVariant(0);

  function triggerArtGlitch(durationTicks) {
    artGlitchTicks = Math.max(artGlitchTicks, durationTicks || 6);
  }

  brushStage.addEventListener('mouseenter', function () {
    triggerArtGlitch(7);
  });
  brushStage.addEventListener('click', function () {
    artVariant = (artVariant + 1) % VARIANTS.length;
    applyVariant(artVariant);
    triggerArtGlitch(9);
  });

  var artClock = 0;
  setInterval(function () {
    artClock += 1;

    if (artClock % 34 === 0) {
      artVariant = (artVariant + 1) % VARIANTS.length;
      applyVariant(artVariant);
      chalkNoise.setAttribute('seed', String((artClock % 40) + 1));
      triggerArtGlitch(6);
    }

    if (artGlitchTicks > 0) {
      var txTop = (Math.random() - 0.5) * 14;
      var txMid = (Math.random() - 0.5) * 24;
      var txBot = (Math.random() - 0.5) * 12;
      sliceTop.setAttribute('transform', 'translate(' + txTop.toFixed(1) + ', 0)');
      sliceMid.setAttribute('transform', 'translate(' + txMid.toFixed(1) + ', 0)');
      sliceBot.setAttribute('transform', 'translate(' + txBot.toFixed(1) + ', 0)');
      ghostBlood.setAttribute('opacity', (0.35 + Math.random() * 0.45).toFixed(2));
      ghostBlood.setAttribute(
        'transform',
        'translate(' +
          ((Math.random() - 0.5) * 16).toFixed(1) +
          ', ' +
          ((Math.random() - 0.5) * 5).toFixed(1) +
          ')'
      );
      artGlitchTicks -= 1;
    } else {
      sliceTop.setAttribute('transform', 'translate(0, 0)');
      sliceMid.setAttribute('transform', 'translate(0, 0)');
      sliceBot.setAttribute('transform', 'translate(0, 0)');
      ghostBlood.setAttribute('opacity', '0');
    }
  }, 80);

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
          var d = c + r;
          var delta = front - d;
          if (delta > 0 && delta < 14) {
            var strength = Math.sin((delta / 14) * Math.PI);
            var swingX = Math.sin(t * 14 + r * 0.45) * 4 * strength;
            var swingY = Math.cos(t * 12 + c * 0.45) * 4 * strength;
            var size = Math.max(2, (cell - 2) * strength);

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

  // 5. GitHub Releases & Version History Auto-Sync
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

  function escapeText(str) {
    var div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  function pickAsset(assets, patterns) {
    for (var i = 0; i < patterns.length; i++) {
      for (var j = 0; j < assets.length; j++) {
        if (patterns[i].test(assets[j].name)) return assets[j];
      }
    }
    return null;
  }

  var KNOWN_NOTES = {
    'v0.1.2':
      'Fixed Windows installer to create a permanent Desktop & Start Menu shortcut, switched to clean Antigravity sans-serif typography, Cursor-style instant workspace entry, and inline LLM/Agent/Skills/MCP controls inside every chat.',
    'v0.1.1':
      'Redesigned the desktop app UI with quiet rounded hairlines, zero clutter, clean launcher, and streamlined Settings.',
    'v0.1.0':
      'Initial VEIN desktop release — multi-folder launcher, top role bar, OpenCode PTY terminal, local Ollama & BYOK streaming, Skills, MCPs, and encrypted key bundles.',
  };

  var repo = detectRepo();
  var selectedOs = detectOS();
  var releasesPage = 'https://github.com/' + repo + '/releases';
  var cachedAssets = [];
  var cachedTag = 'v0.1.1';

  document.getElementById('repo-link').href = 'https://github.com/' + repo;
  document.getElementById('all-releases-link').href = releasesPage;
  document.getElementById('detected-os').textContent = 'OS: ' + selectedOs.toUpperCase();

  function updatePrimaryCta(os) {
    selectedOs = os;
    document.querySelectorAll('.os-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-os') === os);
    });

    var winInst = pickAsset(cachedAssets, [/-setup\.exe$/i, /\.msi$/i, /\.exe$/i]);
    var winZip = pickAsset(cachedAssets, [/portable\.zip$/i, /windows.*\.zip$/i]);
    var macAsset = pickAsset(cachedAssets, [/\.dmg$/i, /darwin.*\.tar\.gz$/i, /\.app\.tar\.gz$/i]);
    var linuxAsset = pickAsset(cachedAssets, [/\.AppImage$/i, /\.deb$/i, /\.rpm$/i]);
    var target = os === 'macos' ? macAsset : os === 'linux' ? linuxAsset : winInst || winZip;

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

  fetch('https://api.github.com/repos/' + repo + '/releases?per_page=10')
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (releases) {
      var list = Array.isArray(releases) ? releases.filter(function (x) { return !x.draft; }) : [];
      if (list.length === 0) throw new Error('No releases');

      var latest = list[0];
      cachedAssets = latest.assets || [];
      cachedTag = latest.tag_name || 'v0.1.1';
      var date = latest.published_at ? latest.published_at.slice(0, 10) : 'latest';

      document.getElementById('nav-version').textContent = cachedTag;
      document.getElementById('release-badge').textContent = 'NEW RELEASE ' + cachedTag + ' · ' + date;
      document.getElementById('stat-version').textContent = cachedTag;
      document.getElementById('stat-date').textContent = date;
      document.getElementById('release-count').textContent = list.length + ' releases';

      updatePrimaryCta(selectedOs);

      // Populate live version history
      var historyEl = document.getElementById('version-history');
      historyEl.innerHTML = '';
      list.forEach(function (rel, idx) {
        var rTag = rel.tag_name || 'v0.1.0';
        var rDate = rel.published_at ? rel.published_at.slice(0, 10) : '';
        var rAssets = rel.assets || [];
        var rawBody = (rel.body || '').trim();
        var noteText = KNOWN_NOTES[rTag] || rawBody || 'Automated cross-platform desktop build.';
        if (noteText.length > 220) noteText = noteText.slice(0, 217) + '...';

        var row = document.createElement('div');
        row.className = 'version-row';
        row.innerHTML =
          '<div class="version-tag-col">' +
          '<span class="version-tag mono">' +
          escapeText(rTag) +
          '</span>' +
          (idx === 0 ? '<span class="version-pill mono">latest</span>' : '') +
          '<span class="version-date mono">' +
          escapeText(rDate) +
          '</span>' +
          '</div>' +
          '<div>' +
          '<div class="version-notes">' +
          escapeText(noteText) +
          '</div>' +
          '<div class="version-assets mono">' +
          rAssets.length +
          ' build assets attached</div>' +
          '</div>' +
          '<a class="quiet-link mono" href="' +
          rel.html_url +
          '" target="_blank" rel="noreferrer">view ↗</a>';

        historyEl.appendChild(row);
      });

      // Populate direct download rows for latest release
      var winZip = pickAsset(cachedAssets, [/portable\.zip$/i, /windows.*\.zip$/i]);
      var winExe = pickAsset(cachedAssets, [/-setup\.exe$/i, /\.exe$/i]);
      var winMsi = pickAsset(cachedAssets, [/\.msi$/i]);
      var macDmg = pickAsset(cachedAssets, [/\.dmg$/i]);
      var linuxApp = pickAsset(cachedAssets, [/\.AppImage$/i]);
      var linuxDeb = pickAsset(cachedAssets, [/\.deb$/i]);

      var rows = [
        { title: 'Windows Installer (.exe — Desktop + Start Menu)', asset: winExe },
        { title: 'Windows MSI (.msi)', asset: winMsi },
        { title: 'Windows Portable (.zip)', asset: winZip },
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
            : 'building or check github releases') +
          '</span></div><span class="release-row-dl mono">' +
          (row.asset ? 'download ↓' : 'open ↗') +
          '</span>';
        listEl.appendChild(a);
      });
    })
    .catch(function () {
      document.getElementById('primary-download').href = releasesPage;
      document.getElementById('release-count').textContent = 'github releases';
    });
})();
