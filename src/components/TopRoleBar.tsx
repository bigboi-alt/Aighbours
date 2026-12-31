import React, { useState } from 'react';
import {
  Plus,
  Settings,
  Columns2,
  Activity,
  Pencil,
  X,
  ChevronDown,
  Terminal,
  PanelLeft,
} from 'lucide-react';
import { AgentInstance, WorkspaceConfig } from '../types/vein';

interface TopRoleBarProps {
  workspace: WorkspaceConfig;
  agents: AgentInstance[];
  focusedAgentId: string | null;
  pinnedIds: string[];
  showSidebar: boolean;
  showPeerRail: boolean;
  onToggleSidebar: () => void;
  onSelectAgent: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRenameAgent: (id: string, newName: string) => void;
  onChangeRole: (id: string, newRole: string) => void;
  onCloseAgent: (id: string) => void;
  onNewChatInstant: () => void;
  onOpenSummon: () => void;
  onQuickOpenCode: () => void;
  onTogglePeerRail: () => void;
  onOpenSettings: () => void;
  onSwitchWorkspace: () => void;
}

export const TopRoleBar: React.FC<TopRoleBarProps> = ({
  workspace,
  agents,
  focusedAgentId,
  pinnedIds,
  showSidebar,
  showPeerRail,
  onToggleSidebar,
  onSelectAgent,
  onTogglePin,
  onRenameAgent,
  onChangeRole,
  onCloseAgent,
  onNewChatInstant,
  onOpenSummon,
  onQuickOpenCode,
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
        className={`btn btn-ghost btn-icon ${showSidebar ? 'active' : ''}`}
        onClick={onToggleSidebar}
        title="Toggle folders sidebar"
        style={{
          color: showSidebar ? 'var(--text-primary)' : 'var(--text-secondary)',
          background: showSidebar ? 'var(--bg-surface)' : 'transparent',
        }}
      >
        <PanelLeft size={14} />
      </button>

      <button
        type="button"
        className="ws-switch"
        onClick={onSwitchWorkspace}
        title="Switch project"
      >
        <span className="blood-dot" />
        <span>{workspace.name}</span>
        <ChevronDown size={12} style={{ color: 'var(--text-muted)' }} />
      </button>

      {/* Open Agents + Roles Bar */}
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
              className={`agent-tab ${isFocused || isPinned ? 'active' : ''}`}
              onClick={() => onSelectAgent(agent.id)}
              title="Double-click name or click role to edit"
            >
              <span
                className={`agent-dot ${isBusy ? 'pulse' : ''}`}
                style={{
                  background:
                    agent.status === 'error'
                      ? 'var(--danger)'
                      : isBusy
                        ? 'var(--blood)'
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
                  style={{ fontSize: '0.79rem', fontWeight: 500 }}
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
                  style={{ width: 76, fontSize: '0.68rem' }}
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
                  className="agent-role-tag"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingField({ id: agent.id, field: 'role', value: agent.role });
                  }}
                >
                  {agent.role}
                </span>
              )}

              <span className="agent-tab-actions">
                <button
                  type="button"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'inline-flex',
                  }}
                  title="Rename"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingField({ id: agent.id, field: 'name', value: agent.name });
                  }}
                >
                  <Pencil size={10} />
                </button>

                <button
                  type="button"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: isPinned ? 'var(--text-primary)' : 'inherit',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'inline-flex',
                  }}
                  title={isPinned ? 'Unpin' : 'Split side-by-side'}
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
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 2,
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
              </span>
            </div>
          );
        })}

        <button
          type="button"
          className="btn btn-ghost"
          style={{ height: 30, padding: '0 9px', fontSize: '0.78rem' }}
          onClick={onNewChatInstant}
          title="Open another chat tab"
        >
          <Plus size={13} />
          New Chat
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ height: 30, padding: '0 9px', fontSize: '0.78rem' }}
          onClick={onOpenSummon}
          title="Summon a custom agent, local model, or CLI"
        >
          + Agent
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ height: 30, padding: '0 9px', fontSize: '0.78rem' }}
          onClick={onQuickOpenCode}
          title="Open OpenCode CLI in a split terminal"
        >
          <Terminal size={12} />
          OpenCode
        </button>
      </div>

      {/* Right controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <button
          type="button"
          className="btn btn-ghost"
          style={{
            height: 30,
            padding: '0 10px',
            background: showPeerRail ? 'var(--bg-surface)' : 'transparent',
            color: showPeerRail ? 'var(--text-primary)' : 'var(--text-secondary)',
          }}
          onClick={onTogglePeerRail}
          title="View what every agent is doing"
        >
          <Activity size={13} />
          Activity
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ height: 30, padding: '0 10px' }}
          onClick={onOpenSettings}
        >
          <Settings size={13} />
          Settings
        </button>
      </div>
    </header>
  );
};
