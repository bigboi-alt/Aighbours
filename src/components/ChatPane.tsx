import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Square,
  Eye,
  EyeOff,
  Copy,
  Check,
  ArrowRightLeft,
  FolderTree,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  AgentInstance,
  AiGlobalSettings,
  ChatMessage,
  McpServerConfig,
  PeerActivityEvent,
  ProfileSettings,
  SkillItem,
  WorkspaceConfig,
} from '../types/vein';
import { buildAgentSystemPrompt, extractMcpCall, runAgentCompletion } from '../lib/aiClient';
import { listFolderEntries, mcpCallTool } from '../lib/bridge';

interface ChatPaneProps {
  agent: AgentInstance;
  allAgents: AgentInstance[];
  peerEvents: PeerActivityEvent[];
  skills: SkillItem[];
  mcps: McpServerConfig[];
  profile: ProfileSettings;
  ai: AiGlobalSettings;
  workspace: WorkspaceConfig;
  isFocused: boolean;
  onFocus: () => void;
  onUpdateAgent: (id: string, patch: Partial<AgentInstance>) => void;
  onPushPeerEvent: (ev: Omit<PeerActivityEvent, 'id' | 'timestamp'>) => void;
  onHandoffToAgent: (targetAgentId: string, content: string, fromAgent: AgentInstance) => void;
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
  peerEvents,
  skills,
  mcps,
  profile,
  ai,
  workspace,
  isFocused,
  onFocus,
  onUpdateAgent,
  onPushPeerEvent,
  onHandoffToAgent,
}) => {
  const [draft, setDraft] = useState('');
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

  const equippedSkills = skills.filter((s) => s.enabled && agent.skillIds.includes(s.id));
  const siblingAgents = allAgents.filter((a) => a.id !== agent.id);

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

  return (
    <section
      className={`agent-pane ${isFocused ? 'focused' : ''}`}
      onMouseDown={onFocus}
    >
      {/* Clean Pane Header */}
      <div className="pane-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>{agent.name}</span>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>· {agent.role}</span>
          <span className="mono" style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
            {agent.model || agent.apiProvider}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '4px 8px', fontSize: '0.72rem' }}
            onClick={() => onUpdateAgent(agent.id, { peerAwareness: !agent.peerAwareness })}
            title="Toggle whether this agent reads shared activity from other agents"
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

      {/* Subtle Skills Row */}
      {equippedSkills.length > 0 && (
        <div
          style={{
            padding: '5px 12px',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <span className="label-quiet">Skills</span>
          {equippedSkills.map((s) => (
            <span key={s.id} className="chip" style={{ fontSize: '0.67rem', padding: '1px 7px' }}>
              {s.name}
            </span>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="pane-messages">
        {agent.messages.length === 0 ? (
          <div
            style={{
              margin: 'auto',
              maxWidth: 360,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div className="serif" style={{ fontSize: '1.6rem', color: 'var(--text-primary)' }}>
              {agent.name}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {agent.peerAwareness
                ? 'Can see OpenCode and sibling agent activity.'
                : 'Running in private mode.'}
            </div>
          </div>
        ) : (
          agent.messages.map((msg) => (
            <div
              key={msg.id}
              className={`msg-row ${msg.role} ${msg.error ? 'error' : ''}`}
            >
              <div className="label-quiet" style={{ fontSize: '0.62rem' }}>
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
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    …
                  </span>
                )}
              </div>

              {msg.role === 'assistant' && msg.content && siblingAgents.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '2px 7px', fontSize: '0.7rem' }}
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
                    style={{ padding: '2px 7px', fontSize: '0.7rem' }}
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

      {/* Composer */}
      <div className="composer-wrap">
        {(agent.cwd || workspace.folders.length > 0) && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '2px 7px', fontSize: '0.7rem' }}
              onClick={() => void handleAttachFolderTree()}
            >
              <FolderTree size={11} />
              Attach files list
            </button>
          </div>
        )}

        <div className="composer-box">
          <textarea
            className="composer-input"
            rows={1}
            placeholder={`Write to ${agent.name}...`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
          />
          {isBusy ? (
            <button
              type="button"
              className="btn"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
              onClick={() => abortRef.current?.abort()}
            >
              <Square size={12} />
              Stop
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '5px 11px' }}
              disabled={!draft.trim()}
              onClick={() => void handleSend()}
            >
              <Send size={12} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
