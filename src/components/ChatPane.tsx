import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Square,
  Eye,
  EyeOff,
  Copy,
  Check,
  ArrowRightLeft,
  Trash2,
  Wrench,
  ChevronDown,
  Sparkles,
  Plug,
  Cpu,
  RefreshCw,
  KeyRound,
} from 'lucide-react';
import {
  AgentInstance,
  AgentPersona,
  AiGlobalSettings,
  ApiProviderId,
  ChatMessage,
  LocalProviderId,
  McpServerConfig,
  PeerActivityEvent,
  ProfileSettings,
  SkillItem,
  WorkspaceConfig,
} from '../types/vein';
import { API_MODEL_SUGGESTIONS } from '../data/defaults';
import { buildAgentSystemPrompt, extractMcpCall, runAgentCompletion } from '../lib/aiClient';
import { listFolderEntries, mcpCallTool, probeLocalModels } from '../lib/bridge';

interface ChatPaneProps {
  agent: AgentInstance;
  allAgents: AgentInstance[];
  personas: AgentPersona[];
  peerEvents: PeerActivityEvent[];
  skills: SkillItem[];
  mcps: McpServerConfig[];
  profile: ProfileSettings;
  ai: AiGlobalSettings;
  workspace: WorkspaceConfig;
  isFocused: boolean;
  externalInsertText?: { nonce: number; text: string } | null;
  onFocus: () => void;
  onUpdateAgent: (id: string, patch: Partial<AgentInstance>) => void;
  onPushPeerEvent: (ev: Omit<PeerActivityEvent, 'id' | 'timestamp'>) => void;
  onHandoffToAgent: (targetAgentId: string, content: string, fromAgent: AgentInstance) => void;
  onOpenSettingsTab: (tab: 'skills' | 'profile' | 'styles' | 'mcps' | 'ai') => void;
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={idx} className="msg-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const MessageContent: React.FC<{ content: string }> = ({ content }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {blocks.map((block, idx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const firstNl = inner.indexOf('\n');
          const lang = firstNl > -1 ? inner.slice(0, firstNl).trim() : '';
          const code = firstNl > -1 ? inner.slice(firstNl + 1) : inner;
          return (
            <div key={idx} style={{ position: 'relative' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '4px 10px',
                  fontSize: '0.68rem',
                  color: 'var(--text-muted)',
                  borderBottom: 'var(--border-w) solid var(--border-color)',
                  background: 'var(--term-bg)',
                  borderTopLeftRadius: 'var(--radius-sm)',
                  borderTopRightRadius: 'var(--radius-sm)',
                }}
              >
                <span className="mono">{lang || 'code'}</span>
                <button
                  type="button"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.68rem',
                  }}
                  onClick={() => {
                    void navigator.clipboard.writeText(code);
                    setCopiedIdx(idx);
                    setTimeout(() => setCopiedIdx(null), 1500);
                  }}
                >
                  {copiedIdx === idx ? <Check size={11} /> : <Copy size={11} />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre
                className="msg-pre"
                style={{
                  margin: 0,
                  borderTop: 'none',
                  borderTopLeftRadius: 0,
                  borderTopRightRadius: 0,
                }}
              >
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={idx} style={{ whiteSpace: 'pre-wrap' }}>
            {renderInline(block)}
          </div>
        );
      })}
    </div>
  );
};

export const ChatPane: React.FC<ChatPaneProps> = ({
  agent,
  allAgents,
  personas,
  peerEvents,
  skills,
  mcps,
  profile,
  ai,
  workspace,
  isFocused,
  externalInsertText,
  onFocus,
  onUpdateAgent,
  onPushPeerEvent,
  onHandoffToAgent,
  onOpenSettingsTab,
}) => {
  const [draft, setDraft] = useState('');
  const [openPopover, setOpenPopover] = useState<'model' | 'agent' | 'skills' | 'mcps' | null>(
    null,
  );
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [scanningLocal, setScanningLocal] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [pendingMcpCall, setPendingMcpCall] = useState<{
    server: string;
    tool: string;
    arguments: Record<string, unknown>;
  } | null>(null);
  const [handoffTarget, setHandoffTarget] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [agent.messages.length, agent.status]);

  useEffect(() => {
    if (externalInsertText?.text) {
      setDraft((prev) => (prev ? `${prev} ${externalInsertText.text}` : externalInsertText.text));
    }
  }, [externalInsertText]);

  const equippedSkills = skills.filter((s) => s.enabled && agent.skillIds.includes(s.id));
  const attachedMcps = mcps.filter((m) => m.enabled && agent.mcpIds.includes(m.id));
  const siblingAgents = allAgents.filter((a) => a.id !== agent.id);

  const scanLocal = async () => {
    setScanningLocal(true);
    setScanMsg(null);
    try {
      const base =
        agent.localProvider === 'ollama'
          ? profile.ollamaUrl
          : agent.localProvider === 'lmstudio'
            ? profile.lmstudioUrl
            : profile.customLocalUrl;
      const found = await probeLocalModels(agent.localProvider, base);
      setLocalModels(found);
      if (found.length > 0) {
        onUpdateAgent(agent.id, { model: found[0] });
      } else {
        setScanMsg('Connected, 0 models found.');
      }
    } catch (err) {
      setScanMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setScanningLocal(false);
    }
  };

  const executeMcp = async (call: {
    server: string;
    tool: string;
    arguments: Record<string, unknown>;
  }) => {
    const serverCfg =
      mcps.find(
        (m) =>
          m.enabled &&
          (m.name.toLowerCase() === call.server.toLowerCase() ||
            m.discoveredTools.some((t) => t.name === call.tool)),
      ) || mcps.find((m) => m.enabled);

    if (!serverCfg) {
      const errMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'system',
        content: `MCP tool "${call.tool}" requested, but no enabled MCP server matched.`,
        timestamp: Date.now(),
        error: true,
      };
      onUpdateAgent(agent.id, { messages: [...agent.messages, errMsg] });
      return;
    }

    try {
      const result = await mcpCallTool(serverCfg, call.tool, call.arguments);
      onPushPeerEvent({
        agentId: agent.id,
        agentName: agent.name,
        agentRole: agent.role,
        kind: 'mcp',
        summary: `Ran ${serverCfg.name}.${call.tool}`,
      });
      const sysMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'system',
        content: `Result [${serverCfg.name}.${call.tool}]:\n\`\`\`json\n${result.slice(0, 3000)}\n\`\`\``,
        timestamp: Date.now(),
      };
      onUpdateAgent(agent.id, { messages: [...agent.messages, sysMsg] });
    } catch (err) {
      const errMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'system',
        content: `Tool error (${call.tool}): ${err instanceof Error ? err.message : String(err)}`,
        timestamp: Date.now(),
        error: true,
      };
      onUpdateAgent(agent.id, { messages: [...agent.messages, errMsg] });
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || agent.status === 'streaming' || agent.status === 'thinking') return;
    if (!overrideText) setDraft('');
    setOpenPopover(null);

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const assistantId = crypto.randomUUID();
    const placeholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    };

    const nextMessages = [...agent.messages, userMsg, placeholder];
    onUpdateAgent(agent.id, {
      status: 'thinking',
      messages: nextMessages,
    });

    onPushPeerEvent({
      agentId: agent.id,
      agentName: agent.name,
      agentRole: agent.role,
      kind: 'message',
      summary: `"${text.slice(0, 80)}${text.length > 80 ? '…' : ''}"`,
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const systemPrompt = buildAgentSystemPrompt({
        agent,
        allAgents,
        peerEvents,
        skills,
        mcps,
        ai,
        workspace,
      });

      const history = [...agent.messages, userMsg]
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      const finalContent = await runAgentCompletion({
        agent,
        systemPrompt,
        history,
        profile,
        ai,
        signal: controller.signal,
        onToken: (acc) => {
          onUpdateAgent(agent.id, {
            status: 'streaming',
            messages: nextMessages.map((m) =>
              m.id === assistantId ? { ...m, content: acc } : m,
            ),
          });
        },
      });

      const summaryLine =
        finalContent.replace(/\s+/g, ' ').trim().slice(0, 110) || 'Responded';

      onUpdateAgent(agent.id, {
        status: 'idle',
        lastSummary: summaryLine,
        messages: nextMessages.map((m) =>
          m.id === assistantId ? { ...m, content: finalContent } : m,
        ),
      });

      onPushPeerEvent({
        agentId: agent.id,
        agentName: agent.name,
        agentRole: agent.role,
        kind: 'message',
        summary: summaryLine,
      });

      const mcpCall = extractMcpCall(finalContent);
      if (mcpCall) {
        if (ai.autoApproveMcp) {
          await executeMcp(mcpCall);
        } else {
          setPendingMcpCall(mcpCall);
        }
      }
    } catch (err) {
      const errText =
        err instanceof Error && err.name === 'AbortError'
          ? 'Stopped.'
          : err instanceof Error
            ? err.message
            : String(err);
      onUpdateAgent(agent.id, {
        status: 'error',
        lastSummary: errText.slice(0, 90),
        messages: nextMessages.map((m) =>
          m.id === assistantId ? { ...m, content: errText, error: true } : m,
        ),
      });
    } finally {
      abortRef.current = null;
    }
  };

  const handleAttachFolderTree = async () => {
    const targetFolder = agent.cwd || workspace.folders[0];
    if (!targetFolder) return;
    try {
      const entries = await listFolderEntries(targetFolder);
      const snippet = `Folder (${targetFolder}):\n${entries.join('\n')}`;
      setDraft((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
    } catch {
      // ignore
    }
  };

  const isBusy = agent.status === 'streaming' || agent.status === 'thinking';
  const missingKey =
    agent.engineKind === 'api' &&
    agent.apiProvider !== 'custom' &&
    !profile.apiKeys[agent.apiProvider]?.trim();

  const toggleSkill = (id: string) => {
    const next = agent.skillIds.includes(id)
      ? agent.skillIds.filter((x) => x !== id)
      : [...agent.skillIds, id];
    onUpdateAgent(agent.id, { skillIds: next });
  };

  const toggleMcp = (id: string) => {
    const next = agent.mcpIds.includes(id)
      ? agent.mcpIds.filter((x) => x !== id)
      : [...agent.mcpIds, id];
    onUpdateAgent(agent.id, { mcpIds: next });
  };

  return (
    <section className={`agent-pane ${isFocused ? 'focused' : ''}`} onMouseDown={onFocus}>
      {/* Quiet Header */}
      <div className="pane-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>{agent.name}</span>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>· {agent.role}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '4px 8px', fontSize: '0.72rem' }}
            onClick={() => onUpdateAgent(agent.id, { peerAwareness: !agent.peerAwareness })}
            title="Toggle whether this chat sees other agents & OpenCode"
          >
            {agent.peerAwareness ? <Eye size={12} /> : <EyeOff size={12} />}
            {agent.peerAwareness ? 'Shared' : 'Private'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Clear chat"
            onClick={() => onUpdateAgent(agent.id, { messages: [], status: 'idle' })}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Antigravity-Style Message Canvas */}
      <div className="pane-messages" onClick={() => setOpenPopover(null)}>
        <div className="chat-col">
          {agent.messages.length === 0 ? (
            <div
              style={{
                margin: 'auto',
                maxWidth: 420,
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: '24px 0',
              }}
            >
              <div style={{ fontSize: '1.18rem', fontWeight: 600 }}>
                {workspace.folders.length > 0 ? workspace.name : agent.name}
              </div>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                Pick a model, attach skills or MCPs right below, or open OpenCode from the top bar.
              </div>
              {missingKey && (
                <button
                  type="button"
                  className="btn"
                  style={{ marginTop: 6 }}
                  onClick={() => onOpenSettingsTab('profile')}
                >
                  <KeyRound size={12} />
                  Add {agent.apiProvider} API key
                </button>
              )}
            </div>
          ) : (
            agent.messages.map((msg) => (
              <div key={msg.id} className={`msg-row ${msg.role} ${msg.error ? 'error' : ''}`}>
                <div className="label-quiet" style={{ fontSize: '0.68rem' }}>
                  {msg.role === 'user'
                    ? profile.displayName || 'You'
                    : msg.role === 'system'
                      ? 'Note'
                      : agent.name}
                </div>
                <div className="msg-bubble">
                  {msg.content ? (
                    <MessageContent content={msg.content} />
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>…</span>
                  )}
                </div>

                {msg.role === 'assistant' && msg.content && siblingAgents.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <select
                      className="select"
                      style={{ width: 'auto', padding: '2px 7px', fontSize: '0.72rem' }}
                      value={handoffTarget || siblingAgents[0]?.id || ''}
                      onChange={(e) => setHandoffTarget(e.target.value)}
                    >
                      {siblingAgents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                      onClick={() => {
                        const target = handoffTarget || siblingAgents[0]?.id;
                        if (target) onHandoffToAgent(target, msg.content, agent);
                      }}
                    >
                      <ArrowRightLeft size={11} />
                      Pass along
                    </button>
                  </div>
                )}
              </div>
            ))
          )}

          {pendingMcpCall && (
            <div className="surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600 }}>
                <Wrench size={13} />
                Run tool: {pendingMcpCall.server} → {pendingMcpCall.tool}
              </div>
              <pre className="msg-pre" style={{ margin: 0 }}>
                {JSON.stringify(pendingMcpCall.arguments, null, 2)}
              </pre>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const c = pendingMcpCall;
                    setPendingMcpCall(null);
                    void executeMcp(c);
                  }}
                >
                  Allow
                </button>
                <button type="button" className="btn" onClick={() => setPendingMcpCall(null)}>
                  Skip
                </button>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Antigravity-Style Bottom Composer Capsule with Inline LLM / Agent / Skills / MCP Controls */}
      <div className="composer-area">
        <div className="composer-capsule">
          {/* Floating Inline Popovers */}
          {openPopover === 'model' && (
            <div className="inline-popover" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>Model &amp; Provider</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                  onClick={() => {
                    setOpenPopover(null);
                    onOpenSettingsTab('profile');
                  }}
                >
                  <KeyRound size={11} />
                  API Keys
                </button>
              </div>

              <div className="segmented" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <button
                  type="button"
                  className={`seg-btn ${agent.engineKind === 'api' ? 'active' : ''}`}
                  onClick={() => onUpdateAgent(agent.id, { engineKind: 'api' })}
                >
                  Cloud API
                </button>
                <button
                  type="button"
                  className={`seg-btn ${agent.engineKind === 'local' ? 'active' : ''}`}
                  onClick={() => onUpdateAgent(agent.id, { engineKind: 'local' })}
                >
                  Local AI
                </button>
              </div>

              {agent.engineKind === 'api' ? (
                <>
                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Provider</div>
                    <select
                      className="select"
                      value={agent.apiProvider}
                      onChange={(e) => {
                        const next = e.target.value as ApiProviderId;
                        const sug = API_MODEL_SUGGESTIONS[next]?.[0] || agent.model;
                        onUpdateAgent(agent.id, { apiProvider: next, model: sug });
                      }}
                    >
                      <option value="openai">OpenAI</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="gemini">Google Gemini</option>
                      <option value="openrouter">OpenRouter</option>
                      <option value="groq">Groq</option>
                      <option value="custom">Custom Endpoint</option>
                    </select>
                  </div>
                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Model</div>
                    <input
                      className="input mono"
                      style={{ fontSize: '0.76rem' }}
                      value={agent.model}
                      onChange={(e) => onUpdateAgent(agent.id, { model: e.target.value })}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {(API_MODEL_SUGGESTIONS[agent.apiProvider] || []).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`chip mono ${agent.model === m ? 'selected' : ''}`}
                          style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                          onClick={() => onUpdateAgent(agent.id, { model: m })}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Local Runtime</div>
                    <select
                      className="select"
                      value={agent.localProvider}
                      onChange={(e) =>
                        onUpdateAgent(agent.id, { localProvider: e.target.value as LocalProviderId })
                      }
                    >
                      <option value="ollama">Ollama ({profile.ollamaUrl})</option>
                      <option value="lmstudio">LM Studio ({profile.lmstudioUrl})</option>
                      <option value="custom_local">Custom Local</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      className="input mono"
                      style={{ fontSize: '0.76rem' }}
                      value={agent.model}
                      onChange={(e) => onUpdateAgent(agent.id, { model: e.target.value })}
                      placeholder="e.g. qwen2.5-coder:7b"
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void scanLocal()}
                      disabled={scanningLocal}
                    >
                      <RefreshCw size={12} />
                      {scanningLocal ? '…' : 'Scan'}
                    </button>
                  </div>
                  {scanMsg && <div style={{ fontSize: '0.72rem', color: 'var(--danger)' }}>{scanMsg}</div>}
                  {localModels.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {localModels.map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`chip mono ${agent.model === m ? 'selected' : ''}`}
                          style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                          onClick={() => onUpdateAgent(agent.id, { model: m })}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {openPopover === 'agent' && (
            <div className="inline-popover" onClick={(e) => e.stopPropagation()}>
              <div style={{ fontWeight: 600, fontSize: '0.8rem' }}>Agent Identity &amp; Role</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <input
                  className="input"
                  value={agent.name}
                  onChange={(e) => onUpdateAgent(agent.id, { name: e.target.value })}
                  placeholder="Name"
                />
                <input
                  className="input"
                  value={agent.role}
                  onChange={(e) => onUpdateAgent(agent.id, { role: e.target.value })}
                  placeholder="Role"
                />
              </div>

              <div className="label-quiet">Switch Preset</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {personas
                  .filter((p) => p.engineKind !== 'cli')
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="chip"
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        onUpdateAgent(agent.id, {
                          name: p.name,
                          role: p.role,
                          engineKind: p.engineKind,
                          apiProvider: p.apiProvider,
                          localProvider: p.localProvider,
                          model: p.model,
                          skillIds: p.defaultSkillIds,
                          systemPromptOverride: p.systemPrompt,
                        })
                      }
                    >
                      {p.name} · {p.role}
                    </button>
                  ))}
              </div>

              <textarea
                className="textarea"
                rows={2}
                value={agent.systemPromptOverride}
                onChange={(e) =>
                  onUpdateAgent(agent.id, { systemPromptOverride: e.target.value })
                }
                placeholder="Instructions for this agent..."
              />
            </div>
          )}

          {openPopover === 'skills' && (
            <div className="inline-popover" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>Skills</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                  onClick={() => {
                    setOpenPopover(null);
                    onOpenSettingsTab('skills');
                  }}
                >
                  Manage Skills
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {skills.map((s) => {
                  const active = agent.skillIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '5px 7px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: active ? 'var(--bg-surface)' : 'transparent',
                        fontSize: '0.78rem',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleSkill(s.id)}
                        />
                        {s.name}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {s.category}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {openPopover === 'mcps' && (
            <div className="inline-popover" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>MCP Servers</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                  onClick={() => {
                    setOpenPopover(null);
                    onOpenSettingsTab('mcps');
                  }}
                >
                  Configure MCPs
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {mcps.map((m) => {
                  const active = agent.mcpIds.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '5px 7px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: active ? 'var(--bg-surface)' : 'transparent',
                        fontSize: '0.78rem',
                        opacity: m.enabled ? 1 : 0.55,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleMcp(m.id)}
                        />
                        {m.name}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {m.enabled ? `${m.discoveredTools.length} tools` : 'disabled'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            className="composer-input"
            rows={1}
            placeholder={`Ask ${agent.name} anything...`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
          />

          <div className="composer-toolbar">
            <div className="composer-pills">
              <button
                type="button"
                className={`pill-btn ${openPopover === 'model' ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPopover((p) => (p === 'model' ? null : 'model'));
                }}
              >
                <Cpu size={11} />
                <span>{agent.model || agent.apiProvider}</span>
                <ChevronDown size={11} />
              </button>

              <button
                type="button"
                className={`pill-btn ${openPopover === 'agent' ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPopover((p) => (p === 'agent' ? null : 'agent'));
                }}
              >
                <span>{agent.role}</span>
                <ChevronDown size={11} />
              </button>

              <button
                type="button"
                className={`pill-btn ${openPopover === 'skills' ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPopover((p) => (p === 'skills' ? null : 'skills'));
                }}
              >
                <Sparkles size={11} />
                <span>Skills{equippedSkills.length > 0 ? ` (${equippedSkills.length})` : ''}</span>
              </button>

              <button
                type="button"
                className={`pill-btn ${openPopover === 'mcps' ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPopover((p) => (p === 'mcps' ? null : 'mcps'));
                }}
              >
                <Plug size={11} />
                <span>MCPs{attachedMcps.length > 0 ? ` (${attachedMcps.length})` : ''}</span>
              </button>

              {(agent.cwd || workspace.folders.length > 0) && (
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => void handleAttachFolderTree()}
                  title="Attach folder files list"
                >
                  <span>+ Files</span>
                </button>
              )}
            </div>

            <div>
              {isBusy ? (
                <button
                  type="button"
                  className="send-circle"
                  style={{ background: 'var(--danger)', color: '#fff' }}
                  onClick={() => abortRef.current?.abort()}
                  title="Stop"
                >
                  <Square size={11} />
                </button>
              ) : (
                <button
                  type="button"
                  className="send-circle"
                  disabled={!draft.trim()}
                  onClick={() => void handleSend()}
                  title="Send"
                >
                  <ArrowUp size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
