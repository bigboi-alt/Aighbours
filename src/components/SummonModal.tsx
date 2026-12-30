import React, { useState } from 'react';
import { X, RefreshCw, Sparkles, Terminal, Globe, Cpu, Plug } from 'lucide-react';
import {
  AgentEngineKind,
  AgentInstance,
  AgentPersona,
  ApiProviderId,
  CliPresetId,
  LocalProviderId,
  McpServerConfig,
  ProfileSettings,
  SkillItem,
  WorkspaceConfig,
} from '../types/vein';
import { API_MODEL_SUGGESTIONS } from '../data/defaults';
import { probeLocalModels } from '../lib/bridge';

interface SummonModalProps {
  personas: AgentPersona[];
  skills: SkillItem[];
  mcps: McpServerConfig[];
  profile: ProfileSettings;
  workspace: WorkspaceConfig;
  onClose: () => void;
  onSummon: (agent: AgentInstance) => void;
}

const CLI_PRESET_CMDS: Record<CliPresetId, { cmd: string; args: string[]; label: string }> = {
  opencode: { cmd: 'opencode', args: [], label: 'OpenCode CLI' },
  claude: { cmd: 'claude', args: [], label: 'Claude Code CLI' },
  codex: { cmd: 'codex', args: [], label: 'OpenAI Codex CLI' },
  gemini_cli: { cmd: 'gemini', args: [], label: 'Gemini CLI' },
  shell: { cmd: 'shell', args: [], label: 'System Shell (PowerShell / Bash)' },
  custom: { cmd: '', args: [], label: 'Custom Command' },
};

export const SummonModal: React.FC<SummonModalProps> = ({
  personas,
  skills,
  mcps,
  profile,
  workspace,
  onClose,
  onSummon,
}) => {
  const first = personas[0];
  const [name, setName] = useState(first?.name || 'Agent');
  const [role, setRole] = useState(first?.role || 'Builder');
  const [accent, setAccent] = useState(first?.accent || '#34d399');
  const [engineKind, setEngineKind] = useState<AgentEngineKind>(first?.engineKind || 'api');
  const [apiProvider, setApiProvider] = useState<ApiProviderId>(first?.apiProvider || 'openai');
  const [localProvider, setLocalProvider] = useState<LocalProviderId>(
    first?.localProvider || 'ollama',
  );
  const [model, setModel] = useState(first?.model || 'gpt-4.1');
  const [cliPreset, setCliPreset] = useState<CliPresetId>(first?.cliPreset || 'opencode');
  const [cliCommand, setCliCommand] = useState(first?.cliCommand || 'opencode');
  const [cliArgsText, setCliArgsText] = useState((first?.cliArgs || []).join(' '));
  const [cwd, setCwd] = useState(workspace.folders[0] || '');
  const [skillIds, setSkillIds] = useState<string[]>(first?.defaultSkillIds || []);
  const [mcpIds, setMcpIds] = useState<string[]>(mcps.filter((m) => m.enabled).map((m) => m.id));
  const [peerAwareness, setPeerAwareness] = useState(true);
  const [systemPromptOverride, setSystemPromptOverride] = useState(first?.systemPrompt || '');
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [scanningLocal, setScanningLocal] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const applyPersona = (p: AgentPersona) => {
    setName(p.name);
    setRole(p.role);
    setAccent(p.accent);
    setEngineKind(p.engineKind);
    setApiProvider(p.apiProvider);
    setLocalProvider(p.localProvider);
    setModel(p.model);
    setCliPreset(p.cliPreset);
    setCliCommand(p.cliCommand);
    setCliArgsText(p.cliArgs.join(' '));
    setSkillIds(p.defaultSkillIds);
    setSystemPromptOverride(p.systemPrompt);
  };

  const scanLocal = async () => {
    setScanningLocal(true);
    setScanError(null);
    try {
      const base =
        localProvider === 'ollama'
          ? profile.ollamaUrl
          : localProvider === 'lmstudio'
            ? profile.lmstudioUrl
            : profile.customLocalUrl;
      const found = await probeLocalModels(localProvider, base);
      setLocalModels(found);
      if (found.length > 0) setModel(found[0]);
      else setScanError('Connected, but no models were returned.');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    } finally {
      setScanningLocal(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Agent';
    const cleanRole = role.trim() || 'Assistant';
    const parsedArgs = cliArgsText.trim() ? cliArgsText.trim().split(/\s+/) : [];

    onSummon({
      id: crypto.randomUUID(),
      name: cleanName,
      role: cleanRole,
      accent,
      status: 'idle',
      engineKind,
      apiProvider,
      localProvider,
      model: model.trim(),
      cliPreset,
      cliCommand: cliCommand.trim() || 'opencode',
      cliArgs: parsedArgs,
      cwd,
      skillIds,
      mcpIds,
      peerAwareness,
      systemPromptOverride,
      messages: [],
      lastSummary: '',
    });
  };

  const toggleSkill = (id: string) => {
    setSkillIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleMcp = (id: string) => {
    setMcpIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '14px 18px',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div className="micro-label">NEW CHAT // SUMMON AGENT</div>
            <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>
              Choose an AI Agent, Local Model, or OpenCode CLI
            </div>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ padding: 18, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {/* Persona Quick Picks */}
          <div>
            <div className="micro-label" style={{ marginBottom: 8 }}>
              Quick Summon Presets
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {personas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPersona(p)}
                >
                  <span className="agent-dot" style={{ background: p.accent }} />
                  <span>{p.name}</span>
                  <span className="micro-label" style={{ fontSize: '0.58rem' }}>
                    {p.role}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Identity: Name, Role, Accent */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 70px', gap: 10 }}>
            <div>
              <div className="micro-label" style={{ marginBottom: 5 }}>Agent Name</div>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <div className="micro-label" style={{ marginBottom: 5 }}>Top Bar Role</div>
              <input
                className="input"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              />
            </div>
            <div>
              <div className="micro-label" style={{ marginBottom: 5 }}>Color</div>
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                style={{
                  width: '100%',
                  height: 36,
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-w) solid var(--border-color)',
                  background: 'var(--bg-input)',
                  cursor: 'pointer',
                }}
              />
            </div>
          </div>

          {/* Engine Selector */}
          <div>
            <div className="micro-label" style={{ marginBottom: 7 }}>Engine Runtime</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <button
                type="button"
                className={`mode-card ${engineKind === 'api' ? 'selected' : ''}`}
                style={{ padding: 11 }}
                onClick={() => setEngineKind('api')}
              >
                <Globe size={15} style={{ color: 'var(--accent)' }} />
                <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>Cloud API (BYOK)</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  OpenAI, Anthropic, Gemini, OpenRouter
                </div>
              </button>

              <button
                type="button"
                className={`mode-card ${engineKind === 'local' ? 'selected' : ''}`}
                style={{ padding: 11 }}
                onClick={() => setEngineKind('local')}
              >
                <Cpu size={15} style={{ color: 'var(--accent)' }} />
                <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>Local AI Model</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  Ollama, LM Studio, llama.cpp
                </div>
              </button>

              <button
                type="button"
                className={`mode-card ${engineKind === 'cli' ? 'selected' : ''}`}
                style={{ padding: 11 }}
                onClick={() => setEngineKind('cli')}
              >
                <Terminal size={15} style={{ color: 'var(--accent)' }} />
                <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>CLI Terminal Agent</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  OpenCode, Claude Code, Shell
                </div>
              </button>
            </div>
          </div>

          {/* Engine-specific config */}
          {engineKind === 'api' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>API Provider</div>
                <select
                  className="select"
                  value={apiProvider}
                  onChange={(e) => {
                    const next = e.target.value as ApiProviderId;
                    setApiProvider(next);
                    const sug = API_MODEL_SUGGESTIONS[next]?.[0];
                    if (sug) setModel(sug);
                  }}
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="groq">Groq</option>
                  <option value="custom">Custom OpenAI-Compatible</option>
                </select>
              </div>
              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>Model ID</div>
                <input
                  className="input mono"
                  list="api-model-list"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g. gpt-4.1 or claude-3-7-sonnet-latest"
                />
                <datalist id="api-model-list">
                  {(API_MODEL_SUGGESTIONS[apiProvider] || []).map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {engineKind === 'local' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, alignItems: 'end' }}>
                <div>
                  <div className="micro-label" style={{ marginBottom: 5 }}>Local Runtime</div>
                  <select
                    className="select"
                    value={localProvider}
                    onChange={(e) => setLocalProvider(e.target.value as LocalProviderId)}
                  >
                    <option value="ollama">Ollama ({profile.ollamaUrl})</option>
                    <option value="lmstudio">LM Studio ({profile.lmstudioUrl})</option>
                    <option value="custom_local">Custom Local ({profile.customLocalUrl})</option>
                  </select>
                </div>
                <div>
                  <div className="micro-label" style={{ marginBottom: 5 }}>Local Model</div>
                  <input
                    className="input mono"
                    list="local-model-list"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. qwen2.5-coder:7b"
                  />
                  <datalist id="local-model-list">
                    {localModels.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
                <button type="button" className="btn" onClick={() => void scanLocal()} disabled={scanningLocal}>
                  <RefreshCw size={13} />
                  {scanningLocal ? 'Scanning...' : 'Scan Models'}
                </button>
              </div>
              {scanError && (
                <div style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{scanError}</div>
              )}
              {localModels.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {localModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`chip mono ${model === m ? 'accent' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setModel(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {engineKind === 'cli' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>CLI Tool Preset</div>
                <select
                  className="select"
                  value={cliPreset}
                  onChange={(e) => {
                    const p = e.target.value as CliPresetId;
                    setCliPreset(p);
                    if (p !== 'custom') {
                      setCliCommand(CLI_PRESET_CMDS[p].cmd);
                      setCliArgsText(CLI_PRESET_CMDS[p].args.join(' '));
                    }
                  }}
                >
                  {Object.entries(CLI_PRESET_CMDS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>Command</div>
                <input
                  className="input mono"
                  value={cliCommand}
                  onChange={(e) => setCliCommand(e.target.value)}
                  placeholder="opencode"
                />
              </div>
              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>Args (Optional)</div>
                <input
                  className="input mono"
                  value={cliArgsText}
                  onChange={(e) => setCliArgsText(e.target.value)}
                  placeholder="--model ..."
                />
              </div>
            </div>
          )}

          {/* Working Folder when multi-folder */}
          {workspace.folders.length > 0 && (
            <div>
              <div className="micro-label" style={{ marginBottom: 5 }}>Target Workspace Folder</div>
              <select className="select mono" value={cwd} onChange={(e) => setCwd(e.target.value)}>
                {workspace.folders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Skills & MCPs & Peer Awareness */}
          {engineKind !== 'cli' && (
            <>
              <div>
                <div className="micro-label" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={11} />
                  Equip Skills
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {skills.map((s) => {
                    const active = skillIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`chip ${active ? 'accent' : ''}`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => toggleSkill(s.id)}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {mcps.length > 0 && (
                <div>
                  <div className="micro-label" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Plug size={11} />
                    Attach MCP Servers
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {mcps.map((m) => {
                      const active = mcpIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className={`chip ${active ? 'accent' : ''}`}
                          style={{ cursor: 'pointer', opacity: m.enabled ? 1 : 0.55 }}
                          onClick={() => toggleMcp(m.id)}
                        >
                          {m.name} {m.enabled ? '' : '(disabled in Settings)'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="micro-label" style={{ marginBottom: 5 }}>Agent System Prompt (Optional)</div>
                <textarea
                  className="textarea"
                  rows={2}
                  value={systemPromptOverride}
                  onChange={(e) => setSystemPromptOverride(e.target.value)}
                  placeholder="Custom role instructions for this agent..."
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={peerAwareness}
                  onChange={(e) => setPeerAwareness(e.target.checked)}
                />
                Enable Peer Awareness (let this agent view what OpenCode and sibling agents are doing)
              </label>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent">
              Summon {name || 'Agent'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
