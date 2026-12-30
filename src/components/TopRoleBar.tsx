import React, { useState } from 'react';
import {
  Plus,
  Settings,
  Columns2,
  Activity,
  Pencil,
  X,
  ChevronDown,
} from 'lucide-react';
import { AgentInstance, WorkspaceConfig } from '../types/vein';

interface TopRoleBarProps {
  workspace: WorkspaceConfig;
  agents: AgentInstance[];
  focusedAgentId: string | null;
  pinnedIds: string[];
  showPeerRail: boolean;
  onSelectAgent: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRenameAgent: (id: string, newName: string) => void;
  onChangeRole: (id: string, newRole: string) => void;
  onCloseAgent: (id: string) => void;
  onOpenSummon: () => void;
  onTogglePeerRail: () => void;
  onOpenSettings: () => void;
  onSwitchWorkspace: () => void;
}

export const TopRoleBar: React.FC<TopRoleBarProps> = ({
  workspace,
  agents,
  focusedAgentId,
  pinnedIds,
  showPeerRail,
  onSelectAgent,
  onTogglePin,
  onRenameAgent,
  onChangeRole,
  onCloseAgent,
  onOpenSummon,
  onTogglePeerRail,
  onOpenSettings,
  onSwitchWorkspace,
}) => {
  const [editingField, setEditingField] = useState<{
    id: string;
    field: 'name' | 'role';
    value: string;
  } | null>(null);

  const commitEdit = () => {
    if (!editingField) return;
    const trimmed = editingField.value.trim();
    if (trimmed) {
      if (editingField.field === 'name') onRenameAgent(editingField.id, trimmed);
      else onChangeRole(editingField.id, trimmed);
    }
    setEditingField(null);
  };

  return (
    <header className="top-bar">
      <button
        type="button"
        className="brand-mark"
        onClick={onSwitchWorkspace}
        title="Switch workspace or folders"
      >
        <span className="synod-mark" style={{ width: 20, height: 20, fontSize: '0.62rem' }}>
          &lt;&gt;
        </span>
        <span style={{ fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.08em' }}>VEIN</span>
        <span style={{ color: 'var(--text-muted)' }}>/</span>
        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{workspace.name}</span>
        <ChevronDown size={12} style={{ color: 'var(--text-muted)' }} />
      </button>

      {/* Active Agents + Roles Bar */}
      <div className="role-strip">
        {agents.map((agent) => {
          const isFocused = agent.id === focusedAgentId;
          const isPinned = pinnedIds.includes(agent.id);
          const isBusy =
            agent.status === 'thinking' ||
            agent.status === 'streaming' ||
            agent.status === 'running';

          return (
            <div
              key={agent.id}
              className={`agent-pill ${isFocused || isPinned ? 'active' : ''}`}
              onClick={() => onSelectAgent(agent.id)}
              title="Double-click name or click role to edit"
            >
              <span
                className={`agent-dot ${isBusy ? 'pulse' : ''}`}
                style={{
                  background:
                    agent.status === 'error'
                      ? 'var(--danger)'
                      : isFocused || isPinned
                        ? 'var(--text-primary)'
                        : 'var(--text-muted)',
                }}
              />

              {editingField?.id === agent.id && editingField.field === 'name' ? (
                <input
                  autoFocus
                  className="inline-edit-input"
                  value={editingField.value}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingField({ ...editingField, value: e.target.value })}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit();
                    if (e.key === 'Escape') setEditingField(null);
                  }}
                />
              ) : (
                <span
                  style={{ fontSize: '0.76rem', fontWeight: 600 }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingField({ id: agent.id, field: 'name', value: agent.name });
                  }}
                >
                  {agent.name}
                </span>
              )}

              {editingField?.id === agent.id && editingField.field === 'role' ? (
                <input
                  autoFocus
                  className="inline-edit-input"
                  style={{ width: 82, fontSize: '0.66rem' }}
                  value={editingField.value}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingField({ ...editingField, value: e.target.value })}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit();
                    if (e.key === 'Escape') setEditingField(null);
                  }}
                />
              ) : (
                <span
                  className="agent-role-badge"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingField({ id: agent.id, field: 'role', value: agent.role });
                  }}
                >
                  {agent.role}
                </span>
              )}

              <button
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 1,
                  display: 'inline-flex',
                }}
                title="Rename agent"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingField({ id: agent.id, field: 'name', value: agent.name });
                }}
              >
                <Pencil size={11} />
              </button>

              <button
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: isPinned ? 'var(--text-primary)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 1,
                  display: 'inline-flex',
                }}
                title={isPinned ? 'Unpin' : 'Pin side-by-side'}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin(agent.id);
                }}
              >
                <Columns2 size={11} />
              </button>

              <button
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 1,
                  display: 'inline-flex',
                }}
                title="Close"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseAgent(agent.id);
                }}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}

        <button type="button" className="btn btn-accent" style={{ padding: '5px 11px' }} onClick={onOpenSummon}>
          <Plus size={13} />
          SUMMON
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          className={`btn ${showPeerRail ? 'btn-accent' : ''}`}
          style={{ padding: '5px 10px' }}
          onClick={onTogglePeerRail}
        >
          <Activity size={13} />
          peers
        </button>

        <button
          type="button"
          className="btn"
          style={{ padding: '5px 10px' }}
          onClick={onOpenSettings}
        >
          <Settings size={13} />
          settings
        </button>
      </div>
    </header>
  );
};
