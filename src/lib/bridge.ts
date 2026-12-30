import { McpServerConfig, McpTool } from '../types/vein';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export async function checkBridgeHealth(): Promise<{ ok: boolean; mode: 'tauri' | 'node' | 'offline' }> {
  if (isTauriRuntime()) {
    return { ok: true, mode: 'tauri' };
  }
  try {
    const res = await fetch('/api/health');
    if (res.ok) return { ok: true, mode: 'node' };
  } catch {
    // ignore
  }
  return { ok: false, mode: 'offline' };
}

export async function pickFolders(multiple = false): Promise<string[]> {
  if (isTauriRuntime()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const selected = await open({ directory: true, multiple });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  }
  const res = await fetch('/api/pick-folder', { method: 'POST' });
  if (!res.ok) return [];
  const data = (await res.json()) as { path: string | null };
  return data.path ? [data.path] : [];
}

export async function listFolderEntries(folderPath: string): Promise<string[]> {
  if (!folderPath) return [];
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<string[]>('list_folder_entries', { path: folderPath });
  }
  const res = await fetch('/api/list-dir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: folderPath }),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { entries?: string[] };
  return data.entries || [];
}

export async function proxyHttpJson(
  url: string,
  method = 'GET',
  headers: Record<string, string> = {},
  body?: unknown,
): Promise<{ status: number; data: Record<string, unknown> }> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('proxy_http_json', { url, method, headers, body });
  }
  const res = await fetch('/api/http-json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, method, headers, body }),
  });
  if (!res.ok) {
    throw new Error(`Bridge HTTP ${res.status}`);
  }
  return res.json();
}

export async function probeLocalModels(
  kind: 'ollama' | 'lmstudio' | 'custom_local',
  baseUrl: string,
): Promise<string[]> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (kind === 'ollama') {
    const { status, data } = await proxyHttpJson(`${cleanBase}/api/tags`, 'GET');
    if (status >= 400) throw new Error(`Ollama returned HTTP ${status}`);
    const models = (data.models as Array<{ name?: string }> | undefined) || [];
    return models.map((m) => m.name || '').filter(Boolean);
  }
  const { status, data } = await proxyHttpJson(`${cleanBase}/v1/models`, 'GET');
  if (status >= 400) throw new Error(`Local endpoint returned HTTP ${status}`);
  const models = (data.data as Array<{ id?: string }> | undefined) || [];
  return models.map((m) => m.id || '').filter(Boolean);
}

export async function streamHttpText(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { listen } = await import('@tauri-apps/api/event');
    const requestId = crypto.randomUUID();

    return new Promise<void>(async (resolve, reject) => {
      const unlistenChunk = await listen<{ request_id: string; chunk: string }>('ai-chunk', (e) => {
        if (e.payload.request_id === requestId) onChunk(e.payload.chunk);
      });
      const unlistenDone = await listen<{ request_id: string }>('ai-done', (e) => {
        if (e.payload.request_id === requestId) {
          cleanup();
          resolve();
        }
      });
      const unlistenErr = await listen<{ request_id: string; error: string }>('ai-error', (e) => {
        if (e.payload.request_id === requestId) {
          cleanup();
          reject(new Error(e.payload.error));
        }
      });

      const cleanup = () => {
        unlistenChunk();
        unlistenDone();
        unlistenErr();
      };

      try {
        await invoke('proxy_ai_stream', { requestId, url, headers, body });
      } catch (err) {
        cleanup();
        reject(err);
      }
    });
  }

  const res = await fetch('/api/ai/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, headers, body }),
    signal,
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = (await res.json()) as { error?: string };
      if (j.error) msg = j.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
}

export async function mcpListTools(server: McpServerConfig): Promise<McpTool[]> {
  const payload = {
    transport: server.transport,
    command: server.command,
    args: server.args,
    env: server.env,
    url: server.url,
  };

  let resp: Record<string, unknown>;
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    resp = await invoke<Record<string, unknown>>('mcp_execute', { args: payload });
  } else {
    const r = await fetch('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    resp = await r.json();
  }

  if (resp.error) {
    const errObj = resp.error as { message?: string } | string;
    throw new Error(typeof errObj === 'string' ? errObj : errObj.message || 'MCP error');
  }
  const result = resp.result as { tools?: McpTool[] } | undefined;
  return result?.tools || [];
}

export async function mcpCallTool(
  server: McpServerConfig,
  toolName: string,
  toolArgs: Record<string, unknown>,
): Promise<string> {
  const payload = {
    transport: server.transport,
    command: server.command,
    args: server.args,
    env: server.env,
    url: server.url,
    toolName,
    toolArgs,
  };

  let resp: Record<string, unknown>;
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    resp = await invoke<Record<string, unknown>>('mcp_execute', {
      args: { ...payload, tool_name: toolName, tool_args: toolArgs },
    });
  } else {
    const r = await fetch('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    resp = await r.json();
  }

  if (resp.error) {
    const errObj = resp.error as { message?: string } | string;
    throw new Error(typeof errObj === 'string' ? errObj : errObj.message || 'MCP tool call failed');
  }
  const result = resp.result as { content?: Array<{ type?: string; text?: string }> } | undefined;
  if (result?.content && Array.isArray(result.content)) {
    return result.content.map((c) => c.text || JSON.stringify(c)).join('\n');
  }
  return JSON.stringify(result ?? resp, null, 2);
}

// Shared WebSocket PTY manager for Node bridge mode
let sharedWs: WebSocket | null = null;
const wsListeners = new Map<string, { onData: (d: string) => void; onExit: () => void }>();

function ensurePtyWs(): Promise<WebSocket> {
  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) {
    return Promise.resolve(sharedWs);
  }
  return new Promise((resolve, reject) => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/pty`);
    ws.onopen = () => {
      sharedWs = ws;
      resolve(ws);
    };
    ws.onerror = () => reject(new Error('PTY bridge WebSocket failed to connect. Run `npm run app` or `npm run bridge`.'));
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as { type: string; id: string; data?: string };
        const handler = wsListeners.get(msg.id);
        if (!handler) return;
        if (msg.type === 'data' && msg.data) handler.onData(msg.data);
        if (msg.type === 'exit') handler.onExit();
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      sharedWs = null;
    };
  });
}

export interface PtyHandle {
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  kill: () => void;
}

export async function spawnPtySession(opts: {
  id: string;
  command: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
  cols: number;
  rows: number;
  onData: (data: string) => void;
  onExit: () => void;
}): Promise<PtyHandle> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { listen } = await import('@tauri-apps/api/event');

    const unData = await listen<{ id: string; data: string }>('pty-data', (e) => {
      if (e.payload.id === opts.id) opts.onData(e.payload.data);
    });
    const unExit = await listen<{ id: string }>('pty-exit', (e) => {
      if (e.payload.id === opts.id) opts.onExit();
    });

    await invoke('spawn_pty', {
      args: {
        id: opts.id,
        command: opts.command === 'shell' ? 'powershell.exe' : opts.command,
        args: opts.args,
        cwd: opts.cwd || null,
        env: opts.env || null,
        cols: opts.cols,
        rows: opts.rows,
      },
    });

    return {
      write: (data) => {
        void invoke('write_pty', { id: opts.id, data });
      },
      resize: (cols, rows) => {
        void invoke('resize_pty', { id: opts.id, cols, rows });
      },
      kill: () => {
        unData();
        unExit();
        void invoke('kill_pty', { id: opts.id });
      },
    };
  }

  const ws = await ensurePtyWs();
  wsListeners.set(opts.id, { onData: opts.onData, onExit: opts.onExit });
  ws.send(
    JSON.stringify({
      type: 'spawn',
      id: opts.id,
      command: opts.command,
      args: opts.args,
      cwd: opts.cwd,
      env: opts.env,
      cols: opts.cols,
      rows: opts.rows,
    }),
  );

  return {
    write: (data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'write', id: opts.id, data }));
      }
    },
    resize: (cols, rows) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'resize', id: opts.id, cols, rows }));
      }
    },
    kill: () => {
      wsListeners.delete(opts.id);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'kill', id: opts.id }));
      }
    },
  };
}
