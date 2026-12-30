import React, { useState } from 'react';
import { Folder, FolderPlus, Plus, X, ChevronRight, Trash2 } from 'lucide-react';
import {
  AgentPersona,
  McpServerConfig,
  ProfileSettings,
  SkillItem,
  WorkspaceConfig,
  WorkspaceMode,
} from '../types/vein';
import { pickFolders } from '../lib/bridge';

interface WorkspaceLauncherProps {
  profile: ProfileSettings;
  skills: SkillItem[];
  mcps: McpServerConfig[];
  personas: AgentPersona[];
  recentWorkspaces: WorkspaceConfig[];
  bridgeMode: 'tauri' | 'node' | 'offline';
  onLaunch: (config: WorkspaceConfig, initialPreset: 'opencode-duo' | 'solo-chat' | 'empty') => void;
  onClearRecents: () => void;
  onOpenSettings: (tab?: 'skills' | 'profile' | 'styles' | 'mcps' | 'ai') => void;
}

export const WorkspaceLauncher: React.FC<WorkspaceLauncherProps> = ({
  profile,
  skills,
  mcps,
  personas,
  recentWorkspaces,
  bridgeMode,
  onLaunch,
  onClearRecents,
  onOpenSettings,
}) => {
  const [mode, setMode] = useState<WorkspaceMode>('scratch');
  const [folders, setFolders] = useState<string[]>([]);
  const [manualPath, setManualPath] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [starterLineup, setStarterLineup] = useState<'opencode-duo' | 'solo-chat' | 'empty'>(
    'opencode-duo',
  );

  const handleBrowseFolder = async (append: boolean) => {
    const picked = await pickFolders(append);
    if (picked.length === 0) return;
    if (append) {
      setFolders((prev) => Array.from(new Set([...prev, ...picked])));
      setMode('multi');
    } else {
      setFolders([picked[0]]);
      setMode('single');
    }
  };

  const handleAddManualPath = () => {
    const clean = manualPath.trim();
    if (!clean) return;
    if (mode === 'single') {
      setFolders([clean]);
    } else {
      setFolders((prev) => Array.from(new Set([...prev, clean])));
      if (mode === 'scratch') setMode('multi');
    }
    setManualPath('');
  };

  const handleRemoveFolder = (target: string) => {
    setFolders((prev) => prev.filter((f) => f !== target));
  };

  const handleStart = () => {
    const effectiveFolders = mode === 'scratch' ? [] : folders;
    const derivedName =
      workspaceName.trim() ||
      (effectiveFolders.length === 0
        ? 'scratchpad'
        : effectiveFolders.length === 1
          ? effectiveFolders[0].split(/[/\\]/).filter(Boolean).pop() || 'project'
          : `${effectiveFolders.length} folders`);

    const now = Date.now();
    onLaunch(
      {
        id: crypto.randomUUID(),
        name: derivedName,
        mode:
          effectiveFolders.length > 1
            ? 'multi'
            : effectiveFolders.length === 1
              ? 'single'
              : 'scratch',
        folders: effectiveFolders,
        createdAt: now,
        lastOpenedAt: now,
      },
      starterLineup,
    );
  };

  const enabledSkills = skills.filter((s) => s.enabled).length;
  const enabledMcps = mcps.filter((m) => m.enabled).length;
  const initials = (profile.displayName || 'O').slice(0, 1).toUpperCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Synod-style minimal top header */}
      <header className="synod-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="synod-mark">&lt;&gt;</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
              VEIN
            </div>
            <div className="micro-label" style={{ fontSize: '0.58rem' }}>
              MULTI-AGENT WORKSPACE
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn" onClick={() => onOpenSettings('skills')}>
            skills
          </button>
          <button type="button" className="btn" onClick={() => onOpenSettings('mcps')}>
            mcps
          </button>
          <button type="button" className="btn" onClick={() => onOpenSettings('styles')}>
            styles
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '4px 10px' }}
            onClick={() => onOpenSettings('profile')}
          >
            <span className="roster-badge" style={{ width: 22, height: 22, fontSize: '0.68rem' }}>
              {initials}
            </span>
            <span style={{ textAlign: 'left', lineHeight: 1.15 }}>
              <span style={{ display: 'block', fontWeight: 700, fontSize: '0.72rem', color: 'var(--text-primary)' }}>
                {profile.displayName || 'OPERATOR'}
              </span>
              <span style={{ display: 'block', fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                {profile.handle || '@local'}
              </span>
            </span>
          </button>
        </div>
      </header>

      {/* Main Two-Column Asymmetric Layout */}
      <div className="launcher-wrap">
        <div className="launcher-container">
          {/* LEFT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="panel-elevated" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <div className="micro-label" style={{ marginBottom: 8 }}>
                  WELCOME BACK
                </div>
                <div
                  className="display-font"
                  style={{
                    fontSize: '2.2rem',
                    fontWeight: 700,
                    lineHeight: 1.05,
                    letterSpacing: '-0.02em',
                    marginBottom: 10,
                  }}
                >
                  {profile.displayName || 'OPERATOR'}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Open a project folder, attach multiple roots, or start without a folder.
                </div>
              </div>

              {/* Plain mode tabs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(
                  [
                    ['scratch', 'no folder'],
                    ['single', 'one folder'],
                    ['multi', 'multi folder'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    className={`mode-card ${mode === m ? 'selected' : ''}`}
                    style={{ padding: '8px 10px' }}
                    onClick={() => setMode(m)}
                  >
                    <span style={{ fontSize: '0.74rem', fontWeight: 600 }}>{label}</span>
                  </button>
                ))}
              </div>

              {/* Folder input bar when one or multi */}
              {mode !== 'scratch' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      placeholder="paste folder path or browse..."
                      value={manualPath}
                      onChange={(e) => setManualPath(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddManualPath();
                      }}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void handleBrowseFolder(mode === 'multi')}
                    >
                      <FolderPlus size={13} />
                      browse
                    </button>
                    <button type="button" className="btn" onClick={handleAddManualPath}>
                      add
                    </button>
                  </div>

                  {folders.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {folders.map((f) => (
                        <span key={f} className="chip">
                          <Folder size={11} />
                          {f}
                          <button
                            type="button"
                            onClick={() => handleRemoveFolder(f)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'inherit',
                              cursor: 'pointer',
                              display: 'inline-flex',
                            }}
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Primary solid white CTA + optional label */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-accent"
                  style={{ padding: '10px 18px', fontSize: '0.78rem' }}
                  disabled={mode !== 'scratch' && folders.length === 0}
                  onClick={handleStart}
                >
                  <Plus size={14} />
                  NEW SESSION
                </button>

                <input
                  className="input"
                  style={{ flex: 1, minWidth: 150 }}
                  placeholder="workspace label (optional)"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                />

                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={starterLineup}
                  onChange={(e) =>
                    setStarterLineup(e.target.value as 'opencode-duo' | 'solo-chat' | 'empty')
                  }
                >
                  <option value="opencode-duo">opencode + chat</option>
                  <option value="solo-chat">solo chat</option>
                  <option value="empty">empty</option>
                </select>
              </div>
            </div>

            {/* 3-Column Divider Stats — Exact Synod style */}
            <div className="stat-strip">
              <div className="stat-cell">
                <div className="micro-label">RECENT WORKSPACES</div>
                <div className="stat-num">{recentWorkspaces.length}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>stored locally</div>
              </div>
              <div className="stat-cell">
                <div className="micro-label">SKILLS</div>
                <div className="stat-num">{enabledSkills}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {skills.length} total
                </div>
              </div>
              <div className="stat-cell">
                <div className="micro-label">MCPS</div>
                <div className="stat-num">{enabledMcps}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {bridgeMode === 'tauri' ? 'tauri native' : 'local bridge'}
                </div>
              </div>
            </div>

            {/* Bottom minimal panel */}
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 4 }}>
                local engines
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                opencode cli, ollama, lm studio, and your own api keys
              </div>
              <div className="panel" style={{ padding: '14px 16px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                {profile.ollamaUrl} · {profile.lmstudioUrl} · zero data leaves your machine except direct model requests.
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Recent Workspaces Card */}
            <div className="panel-elevated" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>recent sessions</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    one card per workspace
                  </div>
                </div>
                {recentWorkspaces.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.7rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                    onClick={onClearRecents}
                  >
                    <Trash2 size={11} />
                    clear
                  </button>
                )}
              </div>

              {recentWorkspaces.length === 0 ? (
                <div
                  className="panel"
                  style={{ padding: 14, fontSize: '0.73rem', color: 'var(--text-muted)' }}
                >
                  No recent sessions yet. Launch one on the left.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {recentWorkspaces.slice(0, 4).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className="roster-tile"
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => onLaunch({ ...w, lastOpenedAt: Date.now() }, starterLineup)}
                    >
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{w.name}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {w.folders.length === 0 ? 'no folder' : `${w.folders.length} folder`} ·{' '}
                          {new Date(w.lastOpenedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Agent Roster Card */}
            <div className="panel-elevated" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>squad</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    agent presets ready to summon
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    cursor: 'pointer',
                  }}
                  onClick={() => onOpenSettings('ai')}
                >
                  edit presets
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {personas.slice(0, 4).map((p) => (
                  <div key={p.id} className="roster-tile" style={{ cursor: 'default' }}>
                    <span className="roster-badge">{p.name.slice(0, 1).toUpperCase()}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                        {p.role}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
