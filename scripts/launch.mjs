import { spawn } from 'node:child_process';
import fs from 'node:fs';

const bridge = spawn(process.execPath, ['bridge-server.mjs'], {
  stdio: 'inherit',
});

const vite = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

function findEdgeOrChrome() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

setTimeout(() => {
  const browserPath = findEdgeOrChrome();
  if (browserPath && !process.argv.includes('--no-window')) {
    spawn(browserPath, ['--app=http://localhost:5173', '--window-size=1340,860'], {
      detached: true,
      stdio: 'ignore',
    }).unref();
  } else {
    console.log('\n[VEIN] Open http://localhost:5173 in your browser\n');
  }
}, 1800);

function shutdown() {
  bridge.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
