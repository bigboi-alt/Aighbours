import React, { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { RotateCw, Share2, Terminal as TerminalIcon, Folder } from 'lucide-react';
import {
  AgentInstance,
  PeerActivityEvent,
  ProfileSettings,
  WorkspaceConfig,
} from '../types/vein';
import { PtyHandle, spawnPtySession } from '../lib/bridge';

interface TerminalPaneProps {
  agent: AgentInstance;
  profile: ProfileSettings;
  workspace: WorkspaceConfig;
  autoShareTerminal: boolean;
  isFocused: boolean;
  onFocus: () => void;
  onUpdateAgent: (id: string, patch: Partial<AgentInstance>) => void;
  onPushPeerEvent: (ev: Omit<PeerActivityEvent, 'id' | 'timestamp'>) => void;
}

function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g, '');
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  agent,
  profile,
  workspace,
  autoShareTerminal,
  isFocused,
  onFocus,
  onUpdateAgent,
  onPushPeerEvent,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const ptyRef = useRef<PtyHandle | null>(null);
  const cleanBufferRef = useRef<string>('');
  const [restartNonce, setRestartNonce] = useState(0);
  const [connError, setConnError] = useState<string | null>(null);
  const [selectedCwd, setSelectedCwd] = useState(agent.cwd || workspace.folders[0] || '');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const styles = getComputedStyle(document.documentElement);
    const termBg = styles.getPropertyValue('--term-bg').trim() || '#07080a';
    const termFg = styles.getPropertyValue('--term-fg').trim() || '#e5e7eb';
    const accent = styles.getPropertyValue('--accent').trim() || '#34d399';

    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      theme: {
        background: termBg,
        foreground: termFg,
        cursor: accent,
      },
      allowProposedApi: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    fit.fit();
    termRef.current = term;

    const ptyId = `${agent.id}-${restartNonce}`;
    setConnError(null);

    const env: Record<string, string> = {};
    if (profile.injectKeysToCli) {
      if (profile.apiKeys.openai) env.OPENAI_API_KEY = profile.apiKeys.openai;
      if (profile.apiKeys.anthropic) env.ANTHROPIC_API_KEY = profile.apiKeys.anthropic;
      if (profile.apiKeys.gemini) env.GEMINI_API_KEY = profile.apiKeys.gemini;
      if (profile.apiKeys.openrouter) env.OPENROUTER_API_KEY = profile.apiKeys.openrouter;
      if (profile.apiKeys.groq) env.GROQ_API_KEY = profile.apiKeys.groq;
    }

    let disposed = false;
    let shareTimer: number | null = null;

    const scheduleShare = () => {
      if (!autoShareTerminal) return;
      if (shareTimer) window.clearTimeout(shareTimer);
      shareTimer = window.setTimeout(() => {
        const lines = cleanBufferRef.current
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 2);
        const latest = lines.slice(-2).join(' | ').slice(0, 120);
        if (latest) {
          onUpdateAgent(agent.id, { lastSummary: latest });
        }
      }, 1500);
    };

    void spawnPtySession({
      id: ptyId,
      command: agent.cliCommand || 'opencode',
      args: agent.cliArgs || [],
      cwd: selectedCwd || undefined,
      env,
      cols: term.cols || 96,
      rows: term.rows || 28,
      onData: (chunk) => {
        if (disposed) return;
        term.write(chunk);
        const stripped = stripAnsi(chunk);
        cleanBufferRef.current = (cleanBufferRef.current + stripped).slice(-6000);
        scheduleShare();
      },
      onExit: () => {
        if (disposed) return;
        term.writeln('\r\n\x1b[90m[VEIN] Process exited. Click Restart to relaunch.\x1b[0m');
        onUpdateAgent(agent.id, { status: 'idle', lastSummary: `${agent.cliCommand} exited` });
      },
    })
      .then((handle) => {
        if (disposed) {
          handle.kill();
          return;
        }
        ptyRef.current = handle;
        onUpdateAgent(agent.id, {
          status: 'running',
          lastSummary: `Running ${agent.cliCommand}${selectedCwd ? ` in ${selectedCwd.split(/[/\\]/).pop()}` : ''}`,
        });
        onPushPeerEvent({
          agentId: agent.id,
          agentName: agent.name,
          agentRole: agent.role,
          kind: 'terminal',
          summary: `Started CLI session: ${agent.cliCommand}`,
        });
      })
      .catch((err) => {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        setConnError(msg);
        term.writeln(`\x1b[31m[VEIN PTY Error] ${msg}\x1b[0m`);
        onUpdateAgent(agent.id, { status: 'error', lastSummary: msg.slice(0, 90) });
      });

    const inputDisp = term.onData((data) => {
      ptyRef.current?.write(data);
    });

    const resizeObserver = new ResizeObserver(() => {
      try {
        fit.fit();
        ptyRef.current?.resize(term.cols, term.rows);
      } catch {
        // ignore resize race
      }
    });
    resizeObserver.observe(el);

    return () => {
      disposed = true;
      if (shareTimer) window.clearTimeout(shareTimer);
      resizeObserver.disconnect();
      inputDisp.dispose();
      ptyRef.current?.kill();
      ptyRef.current = null;
      term.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.id, agent.cliCommand, selectedCwd, restartNonce]);

  const handleBroadcastSnapshot = () => {
    const lines = cleanBufferRef.current
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-12)
      .join('\n');
    const summary = lines ? lines.slice(-260) : `Terminal active (${agent.cliCommand})`;
    onUpdateAgent(agent.id, { lastSummary: summary.replace(/\s+/g, ' ').slice(0, 120) });
    onPushPeerEvent({
      agentId: agent.id,
      agentName: agent.name,
      agentRole: agent.role,
      kind: 'terminal',
      summary: `Terminal snapshot: ${summary.replace(/\s+/g, ' ').slice(0, 160)}`,
      detail: lines,
    });
  };

  return (
    <section
      className={`agent-pane ${isFocused ? 'focused' : ''}`}
      onMouseDown={onFocus}
    >
      <div className="pane-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span
            className={`agent-dot ${agent.status === 'running' ? 'pulse' : ''}`}
            style={{ background: agent.accent || 'var(--accent)' }}
          />
          <TerminalIcon size={14} style={{ color: 'var(--accent)' }} />
          <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{agent.name}</span>
          <span className="agent-role-badge">{agent.role}</span>
          <span className="chip mono" style={{ fontSize: '0.68rem' }}>
            {agent.cliCommand}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {workspace.folders.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Folder size={12} style={{ color: 'var(--text-muted)' }} />
              <select
                className="select"
                style={{ width: 'auto', padding: '3px 8px', fontSize: '0.72rem' }}
                value={selectedCwd}
                onChange={(e) => {
                  setSelectedCwd(e.target.value);
                  onUpdateAgent(agent.id, { cwd: e.target.value });
                }}
              >
                {workspace.folders.map((f) => (
                  <option key={f} value={f}>
                    {f.split(/[/\\]/).filter(Boolean).pop() || f}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            className="btn"
            style={{ padding: '4px 9px', fontSize: '0.72rem' }}
            onClick={handleBroadcastSnapshot}
            title="Share recent terminal output with all peer AI agents"
          >
            <Share2 size={12} />
            Share to Peers
          </button>

          <button
            type="button"
            className="btn btn-icon"
            title="Restart CLI session"
            onClick={() => setRestartNonce((n) => n + 1)}
          >
            <RotateCw size={13} />
          </button>
        </div>
      </div>

      {connError && (
        <div
          style={{
            padding: '7px 13px',
            fontSize: '0.74rem',
            color: 'var(--danger)',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            background: 'var(--bg-surface)',
          }}
        >
          {connError}
        </div>
      )}

      <div ref={containerRef} className="xterm-container" />
    </section>
  );
};
