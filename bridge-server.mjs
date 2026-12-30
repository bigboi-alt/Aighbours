import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { WebSocketServer } from 'ws';
import pty from '@lydell/node-pty';

const PORT = Number(process.env.VEIN_BRIDGE_PORT || 4190);
const ptys = new Map();

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function pickWindowsFolder() {
  return new Promise((resolve) => {
    const psScript = `
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = "Select a workspace folder for VEIN"
$dialog.UseDescriptionForTitle = $true
$dialog.ShowNewFolderButton = $true
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
  Write-Output $dialog.SelectedPath
}
`;
    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', psScript], {
      windowsHide: true,
    });
    let out = '';
    child.stdout.on('data', (d) => {
      out += d.toString();
    });
    child.on('close', () => {
      const trimmed = out.trim();
      resolve(trimmed || null);
    });
    child.on('error', () => resolve(null));
  });
}

function runStdioMcp({ command, args = [], env = {}, toolName = null, toolArgs = {} }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: { ...process.env, ...env },
      shell: process.platform === 'win32',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let buffer = '';
    let settled = false;
    const reqId = 2;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error('MCP server timed out after 15s'));
      }
    }, 15000);

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed.id === reqId && !settled) {
            settled = true;
            clearTimeout(timer);
            child.kill();
            resolve(parsed);
          }
        } catch {
          // Ignore non-JSON log lines
        }
      }
    });

    let errOut = '';
    child.stderr.on('data', (d) => {
      errOut += d.toString('utf8');
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(errOut.trim() || `MCP server exited with code ${code}`));
      }
    });

    const initMsg = {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'vein', version: '0.1.0' },
      },
    };
    const notifMsg = { jsonrpc: '2.0', method: 'notifications/initialized' };
    const actionMsg = toolName
      ? {
          jsonrpc: '2.0',
          id: reqId,
          method: 'tools/call',
          params: { name: toolName, arguments: toolArgs },
        }
      : {
          jsonrpc: '2.0',
          id: reqId,
          method: 'tools/list',
          params: {},
        };

    child.stdin.write(JSON.stringify(initMsg) + '\n');
    child.stdin.write(JSON.stringify(notifMsg) + '\n');
    child.stdin.write(JSON.stringify(actionMsg) + '\n');
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    if (req.url === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, runtime: 'node-bridge', platform: process.platform });
    }

    if (req.url === '/api/pick-folder' && req.method === 'POST') {
      const folder = await pickWindowsFolder();
      return sendJson(res, 200, { path: folder });
    }

    if (req.url === '/api/list-dir' && req.method === 'POST') {
      const { path: targetPath } = await readBody(req);
      if (!targetPath || !fs.existsSync(targetPath)) {
        return sendJson(res, 404, { error: 'Path does not exist' });
      }
      const entries = fs
        .readdirSync(targetPath, { withFileTypes: true })
        .filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== 'target')
        .slice(0, 120)
        .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
        .sort();
      return sendJson(res, 200, { entries });
    }

    if (req.url === '/api/http-json' && req.method === 'POST') {
      const { url, method = 'GET', headers = {}, body } = await readBody(req);
      const upstream = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await upstream.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
      return sendJson(res, 200, { status: upstream.status, data });
    }

    if (req.url === '/api/ai/stream' && req.method === 'POST') {
      const { url, headers = {}, body } = await readBody(req);
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        return sendJson(res, upstream.status, { error: errText || `HTTP ${upstream.status}` });
      }

      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
      });

      const reader = upstream.body?.getReader();
      if (!reader) {
        res.end();
        return;
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
      return;
    }

    if (req.url === '/api/mcp' && req.method === 'POST') {
      const { transport, command, args, env, url, toolName, toolArgs } = await readBody(req);
      if (transport === 'stdio') {
        const result = await runStdioMcp({ command, args, env, toolName, toolArgs });
        return sendJson(res, 200, result);
      } else {
        const payload = toolName
          ? { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: toolName, arguments: toolArgs || {} } }
          : { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };
        const upstream = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await upstream.json();
        return sendJson(res, 200, data);
      }
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

const wss = new WebSocketServer({ server, path: '/ws/pty' });

wss.on('connection', (ws) => {
  const attachedIds = new Set();

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString('utf8'));
      if (msg.type === 'spawn') {
        const { id, command, args = [], cwd, env = {}, cols = 100, rows = 28 } = msg;
        if (ptys.has(id)) {
          try {
            ptys.get(id).kill();
          } catch {
            // ignore
          }
          ptys.delete(id);
        }

        const shellCmd =
          command === 'shell'
            ? process.platform === 'win32'
              ? 'powershell.exe'
              : process.env.SHELL || 'bash'
            : command;

        const cleanEnv = { ...process.env };
        for (const [k, v] of Object.entries(env || {})) {
          if (v) cleanEnv[k] = String(v);
        }

        const resolvedCwd = cwd && fs.existsSync(cwd) ? cwd : process.cwd();
        const term = pty.spawn(shellCmd, args, {
          name: 'xterm-256color',
          cols: Math.max(20, cols),
          rows: Math.max(10, rows),
          cwd: resolvedCwd,
          env: cleanEnv,
        });

        ptys.set(id, term);
        attachedIds.add(id);

        term.onData((data) => {
          if (ws.readyState === 1) {
            ws.send(JSON.stringify({ type: 'data', id, data }));
          }
        });

        term.onExit(({ exitCode }) => {
          ptys.delete(id);
          if (ws.readyState === 1) {
            ws.send(JSON.stringify({ type: 'exit', id, exitCode }));
          }
        });
      } else if (msg.type === 'write') {
        const term = ptys.get(msg.id);
        if (term) term.write(msg.data);
      } else if (msg.type === 'resize') {
        const term = ptys.get(msg.id);
        if (term) term.resize(Math.max(10, msg.cols), Math.max(5, msg.rows));
      } else if (msg.type === 'kill') {
        const term = ptys.get(msg.id);
        if (term) {
          term.kill();
          ptys.delete(msg.id);
        }
      }
    } catch (err) {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : String(err) }));
      }
    }
  });

  ws.on('close', () => {
    for (const id of attachedIds) {
      const term = ptys.get(id);
      if (term) {
        try {
          term.kill();
        } catch {
          // ignore
        }
        ptys.delete(id);
      }
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[vein-bridge] listening on http://127.0.0.1:${PORT}`);
});
