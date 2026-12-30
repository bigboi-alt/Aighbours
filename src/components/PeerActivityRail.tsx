import React, { useState } from 'react';
import { Send, Eye, Folder } from 'lucide-react';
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
    <aside className="activity-drawer">
      <div
        style={{
          height: 38,
          padding: '0 12px',
          borderBottom: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>Shared Activity</span>
        <span className="label-quiet">{agents.length} open</span>
      </div>

      {workspace.folders.length > 0 && (
        <div
          style={{
            padding: '7px 12px',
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

      {/* What each open agent is doing */}
      <div
        style={{
          padding: '10px 12px',
          borderBottom: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div className="label-quiet">Agents</div>
        {agents.length === 0 ? (
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>None open.</div>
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
                background: 'var(--bg-app)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{a.name}</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{a.role}</span>
                </div>
                <span className="label-quiet" style={{ fontSize: '0.62rem' }}>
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
                {a.lastSummary || (a.engineKind === 'cli' ? a.cliCommand : 'Ready')}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.64rem',
                  color: 'var(--text-muted)',
                }}
              >
                <Eye size={10} />
                {a.peerAwareness ? 'Reads shared activity' : 'Private'}
              </div>
            </button>
          ))
        )}
      </div>

      {/* Live Timeline */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div className="label-quiet">Feed</div>
        {events.length === 0 ? (
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Replies, terminal activity, and handoffs appear here so every agent stays in sync.
          </div>
        ) : (
          [...events].reverse().map((ev) => (
            <div
              key={ev.id}
              style={{
                padding: '6px 0',
                borderBottom: 'var(--border-w) solid var(--border-color)',
                fontSize: '0.73rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>
                  {ev.agentName}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>· {ev.agentRole}</span>
                </span>
                <span className="label-quiet" style={{ fontSize: '0.6rem' }}>
                  {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', lineHeight: 1.42 }}>{ev.summary}</div>
            </div>
          ))
        )}
      </div>

      {/* Share note to all open agents */}
      <div
        style={{
          padding: 8,
          borderTop: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          gap: 6,
        }}
      >
        <input
          className="input"
          style={{ fontSize: '0.76rem', padding: '6px 9px' }}
          placeholder="Add shared note..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitNote();
          }}
        />
        <button type="button" className="btn btn-icon" onClick={submitNote} title="Post note">
          <Send size={12} />
        </button>
      </div>
    </aside>
  );
};
