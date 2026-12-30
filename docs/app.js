(function () {
  function detectRepo() {
    var params = new URLSearchParams(window.location.search);
    if (params.get('repo')) return params.get('repo');
    var host = window.location.hostname;
    if (host.endsWith('.github.io')) {
      var owner = host.split('.')[0];
      var parts = window.location.pathname.split('/').filter(Boolean);
      var repo = parts[0] || 'Aighbours';
      return owner + '/' + repo;
    }
    return 'bigboi-alt/Aighbours';
  }

  function detectOS() {
    var ua = navigator.userAgent.toLowerCase();
    if (ua.indexOf('win') !== -1) return 'windows';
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
      var re = patterns[i];
      for (var j = 0; j < assets.length; j++) {
        if (re.test(assets[j].name)) return assets[j];
      }
    }
    return null;
  }

  var repo = detectRepo();
  var userOs = detectOS();
  var releasesPage = 'https://github.com/' + repo + '/releases';

  document.getElementById('repo-link').href = 'https://github.com/' + repo;
  document.getElementById('all-releases-link').href = releasesPage;
  document.getElementById('detected-os').textContent = 'OS: ' + userOs.toUpperCase();

  fetch('https://api.github.com/repos/' + repo + '/releases/latest')
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (rel) {
      var assets = rel.assets || [];
      var tag = rel.tag_name || 'v0.1.0';
      var date = rel.published_at ? rel.published_at.slice(0, 10) : 'latest';

      document.getElementById('release-badge').textContent = 'LATEST RELEASE · ' + tag;
      document.getElementById('stat-version').textContent = tag;
      document.getElementById('stat-date').textContent = date;

      var winZip = pickAsset(assets, [/portable\.zip$/i, /windows.*\.zip$/i, /\.msi$/i, /\.exe$/i]);
      var winInst = pickAsset(assets, [/-setup\.exe$/i, /\.msi$/i, /\.exe$/i]);
      var macAsset = pickAsset(assets, [/\.dmg$/i, /darwin.*\.tar\.gz$/i, /\.app\.tar\.gz$/i]);
      var linuxAsset = pickAsset(assets, [/\.AppImage$/i, /\.deb$/i, /\.rpm$/i]);

      var primary =
        userOs === 'macos' ? macAsset : userOs === 'linux' ? linuxAsset : winZip || winInst;
      var primaryBtn = document.getElementById('primary-download');
      var primaryMeta = document.getElementById('primary-asset-meta');

      if (primary) {
        primaryBtn.href = primary.browser_download_url;
        primaryBtn.textContent = 'DOWNLOAD FOR ' + userOs.toUpperCase();
        primaryMeta.textContent =
          primary.name + ' · ' + formatBytes(primary.size) + ' · ' + tag;
      } else {
        primaryBtn.href = releasesPage;
        primaryBtn.textContent = 'VIEW RELEASES (' + tag + ')';
      }

      var rows = [
        {
          label: 'windows x64 (.zip)',
          asset: winZip,
          fallback: 'portable archive / installer',
        },
        {
          label: 'windows x64 (installer)',
          asset: winInst,
          fallback: '.msi / .exe setup',
        },
        {
          label: 'macos (universal)',
          asset: macAsset,
          fallback: '.dmg package',
        },
        {
          label: 'linux x64',
          asset: linuxAsset,
          fallback: '.AppImage / .deb',
        },
      ];

      var listEl = document.getElementById('platform-list');
      listEl.innerHTML = '';
      rows.forEach(function (row) {
        var a = document.createElement('a');
        a.className = 'dl-row';
        a.href = row.asset ? row.asset.browser_download_url : releasesPage;
        if (!row.asset) a.target = '_blank';
        a.innerHTML =
          '<div><div class="dl-name">' +
          row.label +
          '</div><div class="dl-meta">' +
          (row.asset
            ? row.asset.name + ' · ' + formatBytes(row.asset.size)
            : row.fallback + ' · check releases') +
          '</div></div><span class="dl-arrow">&gt;</span>';
        listEl.appendChild(a);
      });
    })
    .catch(function () {
      document.getElementById('release-badge').textContent =
        'RELEASES · GITHUB ACTIONS READY';
      document.getElementById('primary-download').href = releasesPage;
      document.getElementById('primary-download').textContent = 'OPEN GITHUB RELEASES';
    });
})();
