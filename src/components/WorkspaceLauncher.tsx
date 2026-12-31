import React, { useState } from 'react';
import { Folder, FolderPlus, FilePlus2, Settings, ChevronRight, Plus, X } from 'lucide-react';
import { WorkspaceConfig } from '../types/vein';
import { pickFolders } from '../lib/bridge';

interface WorkspaceLauncherProps {
  recentWorkspaces: WorkspaceConfig[];
  onLaunch: (config: WorkspaceConfig) => void;
  onClearRecents: () => void;
  onOpenSettings: () => void;
}

export const WorkspaceLauncher: React.FC<WorkspaceLauncherProps> = ({
  recentWorkspaces,
  onLaunch,
  onClearRecents,
  onOpenSettings,
}) => {
  const [multiDraft, setMultiDraft] = useState(false);
  const [multiFolders, setMultiFolders] = useState<string[]>([]);
  const [manualPath, setManualPath] = useState('');

  const launchNow = (folders: string[]) => {
    const clean = folders.filter(Boolean);
    const derivedName =
      clean.length === 0
        ? 'Scratchpad'
        : clean.length === 1
          ? clean[0].split(/[/\\]/).filter(Boolean).pop() || 'Project'
          : `${clean.length} Folders`;
    const now = Date.now();
    onLaunch({
      id: crypto.randomUUID(),
      name: derivedName,
      mode: clean.length > 1 ? 'multi' : clean.length === 1 ? 'single' : 'scratch',
      folders: clean,
      createdAt: now,
      lastOpenedAt: now,
    });
  };

  const handleOpenSingle = async () => {
    const picked = await pickFolders(false);
    if (picked.length > 0) {
      launchNow([picked[0]]);
    }
  };

  const handlePickMulti = async () => {
    const picked = await pickFolders(true);
    if (picked.length > 0) {
      setMultiFolders((prev) => Array.from(new Set([...prev, ...picked])));
    }
  };

  const addManualMulti = () => {
    const clean = manualPath.trim();
    if (!clean) return;
    setMultiFolders((prev) => Array.from(new Set([...prev, clean])));
    setManualPath('');
  };

  return (
    <div className="cursor-start">
      <header className="cursor-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="blood-dot" />
          <span style={{ fontWeight: 600, fontSize: '0.84rem', letterSpacing: '0.02em' }}>VEIN</span>
        </div>

        <button type="button" className="btn btn-ghost" onClick={onOpenSettings}>
          <Settings size={14} />
          Settings
        </button>
      </header>

      <div className="cursor-center">
        <div className="cursor-card">
          <div className="cursor-brand-row">
            <div className="cursor-logo">V</div>
            <div>
              <div className="cursor-title">VEIN</div>
              <div className="cursor-sub">Open a project to begin</div>
            </div>
          </div>

          {/* Cursor-style 3 direct entry tiles — click and go straight inside */}
          <div className="cursor-actions-grid">
            <button type="button" className="cursor-tile" onClick={() => void handleOpenSingle()}>
              <Folder size={17} style={{ color: 'var(--text-secondary)' }} />
              <div>
                <div className="cursor-tile-title">Open folder</div>
                <div className="cursor-tile-desc">Pick a single project directory</div>
              </div>
            </button>

            <button
              type="button"
              className="cursor-tile"
              onClick={() => {
                setMultiDraft((v) => !v);
                if (!multiDraft && multiFolders.length === 0) void handlePickMulti();
              }}
            >
              <FolderPlus size={17} style={{ color: 'var(--text-secondary)' }} />
              <div>
                <div className="cursor-tile-title">Multiple folders</div>
                <div className="cursor-tile-desc">Work across several repos</div>
              </div>
            </button>

            <button type="button" className="cursor-tile" onClick={() => launchNow([])}>
              <FilePlus2 size={17} style={{ color: 'var(--text-secondary)' }} />
              <div>
                <div className="cursor-tile-title">No folder</div>
                <div className="cursor-tile-desc">Open an empty workspace</div>
              </div>
            </button>
          </div>

          {/* Multi-folder staging tray only when user clicks Multiple folders */}
          {multiDraft && (
            <div
              className="surface"
              style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input mono"
                  style={{ fontSize: '0.78rem' }}
                  placeholder="Paste folder path..."
                  value={manualPath}
                  onChange={(e) => setManualPath(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addManualMulti();
                  }}
                />
                <button type="button" className="btn" onClick={() => void handlePickMulti()}>
                  <Plus size={13} />
                  Browse
                </button>
                {manualPath.trim() && (
                  <button type="button" className="btn" onClick={addManualMulti}>
                    Add
                  </button>
                )}
              </div>

              {multiFolders.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {multiFolders.map((f) => (
                    <span key={f} className="chip mono" style={{ fontSize: '0.72rem' }}>
                      {f}
                      <button
                        type="button"
                        onClick={() => setMultiFolders((prev) => prev.filter((x) => x !== f))}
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setMultiDraft(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={multiFolders.length === 0}
                  onClick={() => launchNow(multiFolders)}
                >
                  Open {multiFolders.length} Folder{multiFolders.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          )}

          {/* Clean Recent Projects */}
          {recentWorkspaces.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0 6px',
                }}
              >
                <span className="label-quiet">Recent</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                  onClick={onClearRecents}
                >
                  Clear
                </button>
              </div>
              <div className="recent-list">
                {recentWorkspaces.slice(0, 5).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className="recent-row"
                    onClick={() => onLaunch({ ...w, lastOpenedAt: Date.now() })}
                  >
                    <span style={{ fontWeight: 500 }}>{w.name}</span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        color: 'var(--text-muted)',
                        fontSize: '0.74rem',
                      }}
                    >
                      {w.folders[0] || 'No folder'}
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
