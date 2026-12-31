import React, { useEffect, useState } from 'react';
import { Folder, FolderPlus, File, RefreshCw, X } from 'lucide-react';
import { WorkspaceConfig } from '../types/vein';
import { listFolderEntries, pickFolders } from '../lib/bridge';

interface FolderSidebarProps {
  workspace: WorkspaceConfig;
  onAddFolders: (folders: string[]) => void;
  onRemoveFolder: (folder: string) => void;
  onInsertReference: (text: string) => void;
}

export const FolderSidebar: React.FC<FolderSidebarProps> = ({
  workspace,
  onAddFolders,
  onRemoveFolder,
  onInsertReference,
}) => {
  const [treeByFolder, setTreeByFolder] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    if (workspace.folders.length === 0) return;
    setLoading(true);
    const next: Record<string, string[]> = {};
    await Promise.all(
      workspace.folders.map(async (f) => {
        try {
          next[f] = await listFolderEntries(f);
        } catch {
          next[f] = [];
        }
      }),
    );
    setTreeByFolder(next);
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.folders.join('|')]);

  const handleAttach = async () => {
    const picked = await pickFolders(true);
    if (picked.length > 0) onAddFolders(picked);
  };

  return (
    <aside className="explorer-sidebar">
      <div
        style={{
          height: 38,
          padding: '0 10px',
          borderBottom: 'var(--border-w) solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>Folders</span>
        <div style={{ display: 'flex', gap: 2 }}>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Add folder to workspace"
            onClick={() => void handleAttach()}
          >
            <FolderPlus size={13} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Refresh"
            onClick={() => void refresh()}
          >
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {workspace.folders.length === 0 ? (
          <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              No folder attached yet.
            </div>
            <button type="button" className="btn" onClick={() => void handleAttach()}>
              <FolderPlus size={12} />
              Add Folder
            </button>
          </div>
        ) : (
          workspace.folders.map((folder) => {
            const label = folder.split(/[/\\]/).filter(Boolean).pop() || folder;
            const entries = treeByFolder[folder] || [];
            return (
              <div key={folder} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '3px 6px',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <Folder size={12} style={{ flexShrink: 0, color: 'var(--text-secondary)' }} />
                    {label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder)}
                    title="Detach folder"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                    }}
                  >
                    <X size={11} />
                  </button>
                </div>

                {loading && entries.length === 0 ? (
                  <div style={{ paddingLeft: 18, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Loading...
                  </div>
                ) : (
                  entries.slice(0, 60).map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => onInsertReference(`${folder}/${entry}`)}
                      title="Click to insert path into active chat"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '3px 8px 3px 16px',
                        border: 'none',
                        borderRadius: 5,
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        fontFamily: 'inherit',
                        fontSize: '0.74rem',
                        textAlign: 'left',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.endsWith('/') ? (
                        <Folder size={11} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                      ) : (
                        <File size={11} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                      )}
                      {entry}
                    </button>
                  ))
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
