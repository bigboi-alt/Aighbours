import React, { useState } from 'react';
import { Activity, Send, Eye, Folder } from 'lucide-react';
import { AgentInstance, PeerActivityEvent, WorkspaceConfig } from '../types/vein';

interface PeerActivityRailProps {
  workspace: WorkspaceConfig;
  agents: AgentInstance[];
  events: PeerActivityEvent[];
  onBroadcastNote: (note: string) => void;
  onFocusAgent: (id: string) => void;
}

export const PeerActivityRail: React.FC<PeerActivityRailProps> = ({
  workspace,
  agents,
  events,
  onBroadcastNote,
  onFocusAgent,
}) => {
  const [note, setNote] = useState('');

  const submitNote = () => {
    const clean = note.trim();
    if (!clean) return;
    onBroadcastNote(clean);
    setNote('');
  };

  return (
    <aside className="panel-elevated peer-rail">
      <div
        style={{
          padding: '11px 13px',
          borderBottom: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Activity size={14} style={{ color: 'var(--accent)' }} />
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Peer Context Bus</span>
        </div>
        <span className="micro-label">{agents.length} ACTIVE</span>
      </div>

      {/* Attached Folders Summary */}
      {workspace.folders.length > 0 && (
        <div
          style={{
            padding: '8px 13px',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 5,
          }}
        >
          {workspace.folders.map((f) => (
            <span key={f} className="chip mono" style={{ fontSize: '0.67rem' }} title={f}>
              <Folder size={10} />
              {f.split(/[/\\]/).filter(Boolean).pop() || f}
            </span>
          ))}
        </div>
      )}

      {/* Live Roster */}
      <div
        style={{
          padding: '10px 13px',
          borderBottom: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div className="micro-label">What each agent is doing</div>
        {agents.length === 0 ? (
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No agents summoned yet.</div>
        ) : (
          agents.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onFocusAgent(a.id)}
              style={{
                textAlign: 'left',
                padding: '7px 9px',
                borderRadius: 'var(--radius-sm)',
                border: 'var(--border-w) solid var(--border-color)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    className="agent-dot"
                    style={{ background: a.accent || 'var(--accent)' }}
                  />
                  <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{a.name}</span>
                  <span className="micro-label" style={{ fontSize: '0.58rem' }}>
                    {a.role}
                  </span>
                </div>
                <span className="micro-label" style={{ fontSize: '0.58rem', color: 'var(--accent)' }}>
                  {a.status}
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {a.lastSummary || (a.engineKind === 'cli' ? `Running ${a.cliCommand}` : 'Ready')}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                <Eye size={10} />
                {a.peerAwareness ? 'Can view peers' : 'Isolated'}
              </div>
            </button>
          ))
        )}
      </div>

      {/* Live Chronological Feed */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '10px 13px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div className="micro-label">Live Swarm Timeline</div>
        {events.length === 0 ? (
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            No peer activity yet. Replies, opencode output, and handoffs log here.
          </div>
        ) : (
          [...events].reverse().map((ev) => (
            <div
              key={ev.id}
              style={{
                padding: '7px 9px',
                borderRadius: 'var(--radius-sm)',
                border: 'var(--border-w) solid var(--border-color)',
                background: 'var(--bg-surface)',
                fontSize: '0.74rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>
                  {ev.agentName}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>· {ev.agentRole}</span>
                </span>
                <span className="micro-label" style={{ fontSize: '0.58rem' }}>
                  {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>{ev.summary}</div>
            </div>
          ))
        )}
      </div>

      {/* Broadcast Note to Shared Context */}
      <div
        style={{
          padding: 10,
          borderTop: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          gap: 6,
        }}
      >
        <input
          className="input"
          style={{ fontSize: '0.76rem', padding: '6px 9px' }}
          placeholder="Broadcast directive to all agents..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitNote();
          }}
        />
        <button type="button" className="btn btn-accent btn-icon" onClick={submitNote} title="Broadcast">
          <Send size={13} />
        </button>
      </div>
    </aside>
  );
};
