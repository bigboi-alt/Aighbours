import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Terminal } from 'lucide-react';
import {
  AgentInstance,
  PeerActivityEvent,
  VeinAppState,
  WorkspaceConfig,
} from './types/vein';
import { DEFAULT_APP_STATE, DEFAULT_STYLES } from './data/defaults';
import { applyStyleSettings } from './lib/themeEngine';
import { WorkspaceLauncher } from './components/WorkspaceLauncher';
import { TopRoleBar } from './components/TopRoleBar';
import { FolderSidebar } from './components/FolderSidebar';
import { ChatPane } from './components/ChatPane';
import { TerminalPane } from './components/TerminalPane';
import { PeerActivityRail } from './components/PeerActivityRail';
import { SummonModal } from './components/SummonModal';
import { SettingsModal, SettingsTab } from './components/SettingsModal';

const STORAGE_KEY = 'vein_local_state_v2';
const LEGACY_STORAGE_KEY = 'vein_local_state_v1';

function loadInitialState(): VeinAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_STATE;
    const parsed = JSON.parse(raw) as Partial<VeinAppState>;
    const isLegacy = !localStorage.getItem(STORAGE_KEY);
    return {
      ...DEFAULT_APP_STATE,
      ...parsed,
      profile: {
        ...DEFAULT_APP_STATE.profile,
        ...(parsed.profile || {}),
        apiKeys: {
          ...DEFAULT_APP_STATE.profile.apiKeys,
          ...(parsed.profile?.apiKeys || {}),
        },
      },
      // Reset old cached 'mono' style on upgrade so Antigravity-clean typography applies immediately
      styles: isLegacy
        ? DEFAULT_STYLES
        : { ...DEFAULT_APP_STATE.styles, ...(parsed.styles || {}) },
      ai: { ...DEFAULT_APP_STATE.ai, ...(parsed.ai || {}) },
      skills: parsed.skills?.length ? parsed.skills : DEFAULT_APP_STATE.skills,
      mcps: parsed.mcps ?? DEFAULT_APP_STATE.mcps,
      recentWorkspaces: parsed.recentWorkspaces || [],
    };
  } catch {
    return DEFAULT_APP_STATE;
  }
}

function createAgentFromPersona(
  persona: VeinAppState['ai']['personas'][number],
  cwd: string,
  enabledMcpIds: string[],
): AgentInstance {
  return {
    id: crypto.randomUUID(),
    name: persona.name,
    role: persona.role,
    accent: persona.accent,
    status: 'idle',
    engineKind: persona.engineKind,
    apiProvider: persona.apiProvider,
    localProvider: persona.localProvider,
    model: persona.model,
    cliPreset: persona.cliPreset,
    cliCommand: persona.cliCommand,
    cliArgs: [...persona.cliArgs],
    cwd,
    skillIds: [...persona.defaultSkillIds],
    mcpIds: enabledMcpIds,
    peerAwareness: true,
    systemPromptOverride: persona.systemPrompt,
    messages: [],
    lastSummary: '',
  };
}

export const App: React.FC = () => {
  const [appState, setAppState] = useState<VeinAppState>(loadInitialState);
  const [workspace, setWorkspace] = useState<WorkspaceConfig | null>(null);
  const [agents, setAgents] = useState<AgentInstance[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [peerEvents, setPeerEvents] = useState<PeerActivityEvent[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showPeerRail, setShowPeerRail] = useState(false);
  const [showSummon, setShowSummon] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [insertSnippet, setInsertSnippet] = useState<{ nonce: number; text: string } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch {
      // ignore quota errors
    }
  }, [appState]);

  useEffect(() => {
    applyStyleSettings(appState.styles);
  }, [appState.styles]);

  const pushPeerEvent = (ev: Omit<PeerActivityEvent, 'id' | 'timestamp'>) => {
    setPeerEvents((prev) => [
      ...prev.slice(-80),
      { ...ev, id: crypto.randomUUID(), timestamp: Date.now() },
    ]);
  };

  // Direct entry: lands straight inside an Antigravity-style chat (plus sidebar if folders exist)
  const handleLaunchWorkspace = (cfg: WorkspaceConfig) => {
    setWorkspace(cfg);
    setShowSidebar(cfg.folders.length > 0);
    setAppState((prev) => ({
      ...prev,
      recentWorkspaces: [
        cfg,
        ...prev.recentWorkspaces.filter(
          (w) => w.name !== cfg.name || w.folders.join('|') !== cfg.folders.join('|'),
        ),
      ].slice(0, 8),
    }));

    const firstFolder = cfg.folders[0] || '';
    const enabledMcps = appState.mcps.filter((m) => m.enabled).map((m) => m.id);
    const defaultChatPersona =
      appState.ai.personas.find((p) => p.engineKind !== 'cli') || appState.ai.personas[0];

    const starterChat = createAgentFromPersona(defaultChatPersona, firstFolder, enabledMcps);
    setAgents([starterChat]);
    setPinnedIds([starterChat.id]);
    setFocusedId(starterChat.id);

    setPeerEvents([
      {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        agentId: 'system',
        agentName: 'Workspace',
        agentRole: 'System',
        kind: 'system',
        summary:
          cfg.folders.length === 0
            ? `Opened "${cfg.name}" (no folder)`
            : `Opened "${cfg.name}" (${cfg.folders.length} folder${cfg.folders.length > 1 ? 's' : ''})`,
      },
    ]);
  };

  const handleSummonAgent = (agent: AgentInstance) => {
    setAgents((prev) => [...prev, agent]);
    setFocusedId(agent.id);
    setPinnedIds((prev) => (prev.length < 2 ? [...prev, agent.id] : [...prev.slice(-1), agent.id]));
    setShowSummon(false);
    pushPeerEvent({
      agentId: agent.id,
      agentName: agent.name,
      agentRole: agent.role,
      kind: 'system',
      summary: `Opened ${agent.name} (${agent.role})`,
    });
  };

  const handleNewChatInstant = () => {
    if (!workspace) return;
    const firstFolder = workspace.folders[0] || '';
    const enabledMcps = appState.mcps.filter((m) => m.enabled).map((m) => m.id);
    const chatCount = agents.filter((a) => a.engineKind !== 'cli').length + 1;
    const persona =
      appState.ai.personas.find((p) => p.engineKind !== 'cli') || appState.ai.personas[0];
    const nextChat = createAgentFromPersona(
      { ...persona, name: `Chat ${chatCount}`, role: 'assistant' },
      firstFolder,
      enabledMcps,
    );
    handleSummonAgent(nextChat);
  };

  const handleQuickOpenCode = () => {
    if (!workspace) return;
    const firstFolder = workspace.folders[0] || '';
    const cliPersona =
      appState.ai.personas.find((p) => p.cliCommand === 'opencode') ||
      appState.ai.personas.find((p) => p.engineKind === 'cli');
    if (cliPersona) {
      const termAgent = createAgentFromPersona(cliPersona, firstFolder, []);
      handleSummonAgent(termAgent);
    }
  };

  const updateAgent = (id: string, patch: Partial<AgentInstance>) => {
    setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const handleTogglePin = (id: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return [...prev.slice(-2), id];
    });
    setFocusedId(id);
  };

  const handleCloseAgent = (id: string) => {
    setAgents((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (focusedId === id) setFocusedId(next[0]?.id || null);
      return next;
    });
    setPinnedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleHandoff = (targetId: string, content: string, from: AgentInstance) => {
    const target = agents.find((a) => a.id === targetId);
    if (!target) return;
    if (target.engineKind === 'cli') {
      pushPeerEvent({
        agentId: from.id,
        agentName: from.name,
        agentRole: from.role,
        kind: 'handoff',
        summary: `Shared snippet with ${target.name}`,
        detail: content,
      });
      setFocusedId(target.id);
      return;
    }

    updateAgent(target.id, {
      messages: [
        ...target.messages,
        {
          id: crypto.randomUUID(),
          role: 'system',
          content: `From **${from.name}** (${from.role}):\n\n${content}`,
          timestamp: Date.now(),
        },
      ],
    });
    pushPeerEvent({
      agentId: from.id,
      agentName: from.name,
      agentRole: from.role,
      kind: 'handoff',
      summary: `Passed output to ${target.name}`,
    });
    setFocusedId(target.id);
    if (!pinnedIds.includes(target.id)) {
      setPinnedIds((prev) => [...prev.slice(-1), target.id]);
    }
  };

  const handleAddWorkspaceFolders = (newFolders: string[]) => {
    if (!workspace) return;
    const merged = Array.from(new Set([...workspace.folders, ...newFolders]));
    const updated: WorkspaceConfig = {
      ...workspace,
      folders: merged,
      mode: merged.length > 1 ? 'multi' : merged.length === 1 ? 'single' : 'scratch',
      name:
        workspace.name === 'Scratchpad' && merged.length > 0
          ? merged[0].split(/[/\\]/).filter(Boolean).pop() || 'Project'
          : workspace.name,
    };
    setWorkspace(updated);
    setShowSidebar(true);
  };

  const handleRemoveWorkspaceFolder = (target: string) => {
    if (!workspace) return;
    const remaining = workspace.folders.filter((f) => f !== target);
    setWorkspace({
      ...workspace,
      folders: remaining,
      mode: remaining.length > 1 ? 'multi' : remaining.length === 1 ? 'single' : 'scratch',
    });
  };

  const visibleAgents = useMemo(() => {
    if (agents.length === 0) return [];
    const pinned = agents.filter((a) => pinnedIds.includes(a.id));
    if (pinned.length > 0) return pinned.slice(0, 3);
    const focused = agents.find((a) => a.id === focusedId) || agents[0];
    return focused ? [focused] : [];
  }, [agents, pinnedIds, focusedId]);

  const stageColsClass =
    visibleAgents.length >= 3 ? 'cols-3' : visibleAgents.length === 2 ? 'cols-2' : 'cols-1';

  return (
    <div className="vein-shell">
      {!workspace ? (
        <WorkspaceLauncher
          recentWorkspaces={appState.recentWorkspaces}
          onLaunch={handleLaunchWorkspace}
          onClearRecents={() =>
            setAppState((prev) => ({ ...prev, recentWorkspaces: [] }))
          }
          onOpenSettings={() => setSettingsTab('profile')}
        />
      ) : (
        <>
          <TopRoleBar
            workspace={workspace}
            agents={agents}
            focusedAgentId={focusedId}
            pinnedIds={pinnedIds}
            showSidebar={showSidebar}
            showPeerRail={showPeerRail}
            onToggleSidebar={() => setShowSidebar((v) => !v)}
            onSelectAgent={(id) => {
              setFocusedId(id);
              if (pinnedIds.length <= 1) setPinnedIds([id]);
            }}
            onTogglePin={handleTogglePin}
            onRenameAgent={(id, name) => updateAgent(id, { name })}
            onChangeRole={(id, role) => updateAgent(id, { role })}
            onCloseAgent={handleCloseAgent}
            onNewChatInstant={handleNewChatInstant}
            onOpenSummon={() => setShowSummon(true)}
            onQuickOpenCode={handleQuickOpenCode}
            onTogglePeerRail={() => setShowPeerRail((v) => !v)}
            onOpenSettings={() => setSettingsTab('skills')}
            onSwitchWorkspace={() => setWorkspace(null)}
          />

          <main className="workspace-body">
            {showSidebar && (
              <FolderSidebar
                workspace={workspace}
                onAddFolders={handleAddWorkspaceFolders}
                onRemoveFolder={handleRemoveWorkspaceFolder}
                onInsertReference={(text) =>
                  setInsertSnippet({ nonce: Date.now(), text })
                }
              />
            )}

            {visibleAgents.length === 0 ? (
              <div
                className="surface-elevated"
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  padding: 24,
                }}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 600 }}>No chats open</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Start a chat, pick a model, or open OpenCode inside this workspace.
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" className="btn btn-primary" onClick={handleNewChatInstant}>
                    <Plus size={14} />
                    New Chat
                  </button>
                  <button type="button" className="btn" onClick={handleQuickOpenCode}>
                    <Terminal size={13} />
                    OpenCode
                  </button>
                </div>
              </div>
            ) : (
              <div className={`agent-stage ${stageColsClass}`}>
                {visibleAgents.map((agent) =>
                  agent.engineKind === 'cli' ? (
                    <TerminalPane
                      key={agent.id}
                      agent={agent}
                      profile={appState.profile}
                      workspace={workspace}
                      autoShareTerminal={appState.ai.autoShareTerminal}
                      isFocused={agent.id === focusedId}
                      onFocus={() => setFocusedId(agent.id)}
                      onUpdateAgent={updateAgent}
                      onPushPeerEvent={pushPeerEvent}
                    />
                  ) : (
                    <ChatPane
                      key={agent.id}
                      agent={agent}
                      allAgents={agents}
                      personas={appState.ai.personas}
                      peerEvents={peerEvents}
                      skills={appState.skills}
                      mcps={appState.mcps}
                      profile={appState.profile}
                      ai={appState.ai}
                      workspace={workspace}
                      isFocused={agent.id === focusedId}
                      externalInsertText={agent.id === focusedId ? insertSnippet : null}
                      onFocus={() => setFocusedId(agent.id)}
                      onUpdateAgent={updateAgent}
                      onPushPeerEvent={pushPeerEvent}
                      onHandoffToAgent={handleHandoff}
                      onOpenSettingsTab={(tab) => setSettingsTab(tab)}
                    />
                  ),
                )}
              </div>
            )}

            {showPeerRail && (
              <PeerActivityRail
                workspace={workspace}
                agents={agents}
                events={peerEvents}
                onFocusAgent={(id) => {
                  setFocusedId(id);
                  if (!pinnedIds.includes(id)) setPinnedIds([id]);
                }}
                onBroadcastNote={(note) =>
                  pushPeerEvent({
                    agentId: 'user',
                    agentName: appState.profile.displayName || 'You',
                    agentRole: 'Note',
                    kind: 'system',
                    summary: note,
                  })
                }
              />
            )}
          </main>
        </>
      )}

      {showSummon && workspace && (
        <SummonModal
          personas={appState.ai.personas}
          skills={appState.skills}
          mcps={appState.mcps}
          profile={appState.profile}
          workspace={workspace}
          onClose={() => setShowSummon(false)}
          onSummon={handleSummonAgent}
        />
      )}

      {settingsTab && (
        <SettingsModal
          initialTab={settingsTab}
          state={appState}
          onChangeState={setAppState}
          onClose={() => setSettingsTab(null)}
        />
      )}
    </div>
  );
};

export default App;
