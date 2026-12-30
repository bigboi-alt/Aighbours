import React, { useState } from 'react';
import { Folder, FolderPlus, Plus, X, ArrowRight, Settings, ChevronRight } from 'lucide-react';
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
  recentWorkspaces,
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
        ? 'Scratchpad'
        : effectiveFolders.length === 1
          ? effectiveFolders[0].split(/[/\\]/).filter(Boolean).pop() || 'Project'
          : `${effectiveFolders.length} Folders`);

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

  return (
    <div className="launcher-shell">
      {/* Minimal quiet topbar */}
      <header className="launcher-topbar">
        <div className="brand-quiet">
          <span className="blood-dot" />
          <span>VEIN</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onOpenSettings('styles')}
          >
            Styles
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onOpenSettings('skills')}
          >
            Skills
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onOpenSettings('profile')}
          >
            <Settings size={13} />
            Settings
          </button>
        </div>
      </header>

      {/* Clean, spacious centered sheet */}
      <div className="launcher-center">
        <div className="launcher-sheet">
          <div>
            <h1 className="launcher-heading">
              Open a workspace,<br />
              <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                or start without a folder.
              </span>
            </h1>
            <p className="launcher-sub">
              Choose how you want to start. Everything stays local on your machine.
            </p>
          </div>

          {/* Segmented control: No folder / One folder / Multiple folders */}
          <div className="segmented" role="tablist" aria-label="Workspace mode">
            <button
              type="button"
              className={`seg-btn ${mode === 'scratch' ? 'active' : ''}`}
              onClick={() => setMode('scratch')}
            >
              No folder
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'single' ? 'active' : ''}`}
              onClick={() => setMode('single')}
            >
              One folder
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'multi' ? 'active' : ''}`}
              onClick={() => setMode('multi')}
            >
              Multiple folders
            </button>
          </div>

          {/* Folder selector when One or Multiple is chosen */}
          {mode !== 'scratch' && (
            <div
              className="surface-elevated"
              style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input mono"
                  style={{ fontSize: '0.78rem' }}
                  placeholder="Paste folder path or browse..."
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
                  Browse
                </button>
                {manualPath.trim() && (
                  <button type="button" className="btn" onClick={handleAddManualPath}>
                    <Plus size={13} />
                  </button>
                )}
              </div>

              {folders.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {folders.map((f) => (
                    <span key={f} className="chip mono" style={{ fontSize: '0.72rem' }}>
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

          {/* Clean launch row */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 160 }}
              placeholder={mode === 'scratch' ? 'Name (optional)' : 'Project label (optional)'}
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
              <option value="opencode-duo">OpenCode + Chat</option>
              <option value="solo-chat">Single Chat</option>
              <option value="empty">Empty</option>
            </select>

            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '8px 16px' }}
              disabled={mode !== 'scratch' && folders.length === 0}
              onClick={handleStart}
            >
              Continue
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Quiet recent list — only shown if history exists */}
          {recentWorkspaces.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="label-quiet">Recent</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                  onClick={onClearRecents}
                >
                  Clear
                </button>
              </div>
              <div className="recent-list">
                {recentWorkspaces.slice(0, 4).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className="recent-row"
                    onClick={() => onLaunch({ ...w, lastOpenedAt: Date.now() }, starterLineup)}
                  >
                    <span>{w.name}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                      {w.folders.length === 0 ? 'No folder' : `${w.folders.length} folder`}
                      <ChevronRight size={13} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
