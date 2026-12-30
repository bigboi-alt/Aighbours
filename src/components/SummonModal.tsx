import React, { useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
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
  opencode: { cmd: 'opencode', args: [], label: 'OpenCode' },
  claude: { cmd: 'claude', args: [], label: 'Claude Code' },
  codex: { cmd: 'codex', args: [], label: 'Codex CLI' },
  gemini_cli: { cmd: 'gemini', args: [], label: 'Gemini CLI' },
  shell: { cmd: 'shell', args: [], label: 'System Shell' },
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
  const [role, setRole] = useState(first?.role || 'builder');
  const [accent, setAccent] = useState(first?.accent || '#f2efe9');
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
      else setScanError('Connected, no models listed.');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    } finally {
      setScanningLocal(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedArgs = cliArgsText.trim() ? cliArgsText.trim().split(/\s+/) : [];

    onSummon({
      id: crypto.randomUUID(),
      name: name.trim() || 'Agent',
      role: role.trim() || 'chat',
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
      <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            height: 46,
            padding: '0 16px',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>New Chat / Agent</span>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ padding: 18, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* Quick Presets */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {personas.map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn"
                style={{ padding: '5px 10px' }}
                onClick={() => applyPersona(p)}
              >
                <span>{p.name}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{p.role}</span>
              </button>
            ))}
          </div>

          {/* Name & Role */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div className="label-quiet" style={{ marginBottom: 4 }}>Name</div>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <div className="label-quiet" style={{ marginBottom: 4 }}>Role</div>
              <input className="input" value={role} onChange={(e) => setRole(e.target.value)} required />
            </div>
          </div>

          {/* Engine */}
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${engineKind === 'api' ? 'active' : ''}`}
              onClick={() => setEngineKind('api')}
            >
              Cloud API
            </button>
            <button
              type="button"
              className={`seg-btn ${engineKind === 'local' ? 'active' : ''}`}
              onClick={() => setEngineKind('local')}
            >
              Local Model
            </button>
            <button
              type="button"
              className={`seg-btn ${engineKind === 'cli' ? 'active' : ''}`}
              onClick={() => setEngineKind('cli')}
            >
              CLI / OpenCode
            </button>
          </div>

          {engineKind === 'api' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div className="label-quiet" style={{ marginBottom: 4 }}>Provider</div>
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
                  <option value="custom">Custom Endpoint</option>
                </select>
              </div>
              <div>
                <div className="label-quiet" style={{ marginBottom: 4 }}>Model</div>
                <input
                  className="input mono"
                  list="api-model-list"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, alignItems: 'end' }}>
                <div>
                  <div className="label-quiet" style={{ marginBottom: 4 }}>Engine</div>
                  <select
                    className="select"
                    value={localProvider}
                    onChange={(e) => setLocalProvider(e.target.value as LocalProviderId)}
                  >
                    <option value="ollama">Ollama</option>
                    <option value="lmstudio">LM Studio</option>
                    <option value="custom_local">Custom Local</option>
                  </select>
                </div>
                <div>
                  <div className="label-quiet" style={{ marginBottom: 4 }}>Model</div>
                  <input
                    className="input mono"
                    list="local-model-list"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  />
                  <datalist id="local-model-list">
                    {localModels.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
                <button type="button" className="btn" onClick={() => void scanLocal()} disabled={scanningLocal}>
                  <RefreshCw size={12} />
                  {scanningLocal ? 'Scanning…' : 'Scan'}
                </button>
              </div>
              {scanError && <div style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{scanError}</div>}
              {localModels.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {localModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`chip mono ${model === m ? 'selected' : ''}`}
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
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <div>
                <div className="label-quiet" style={{ marginBottom: 4 }}>CLI</div>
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
                <div className="label-quiet" style={{ marginBottom: 4 }}>Command</div>
                <input
                  className="input mono"
                  value={cliCommand}
                  onChange={(e) => setCliCommand(e.target.value)}
                />
              </div>
              <div>
                <div className="label-quiet" style={{ marginBottom: 4 }}>Args</div>
                <input
                  className="input mono"
                  value={cliArgsText}
                  onChange={(e) => setCliArgsText(e.target.value)}
                />
              </div>
            </div>
          )}

          {workspace.folders.length > 0 && (
            <div>
              <div className="label-quiet" style={{ marginBottom: 4 }}>Folder</div>
              <select className="select mono" value={cwd} onChange={(e) => setCwd(e.target.value)}>
                {workspace.folders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          )}

          {engineKind !== 'cli' && (
            <>
              {skills.length > 0 && (
                <div>
                  <div className="label-quiet" style={{ marginBottom: 5 }}>Skills</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {skills.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`chip ${skillIds.includes(s.id) ? 'selected' : ''}`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => toggleSkill(s.id)}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mcps.length > 0 && (
                <div>
                  <div className="label-quiet" style={{ marginBottom: 5 }}>MCP Tools</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {mcps.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`chip ${mcpIds.includes(m.id) ? 'selected' : ''}`}
                        style={{ cursor: 'pointer', opacity: m.enabled ? 1 : 0.5 }}
                        onClick={() => toggleMcp(m.id)}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="label-quiet" style={{ marginBottom: 4 }}>Instructions (Optional)</div>
                <textarea
                  className="textarea"
                  rows={2}
                  value={systemPromptOverride}
                  onChange={(e) => setSystemPromptOverride(e.target.value)}
                  placeholder="Optional instructions for this chat..."
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={peerAwareness}
                  onChange={(e) => setPeerAwareness(e.target.checked)}
                />
                Let this agent see what other open agents are doing
              </label>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Open {name || 'Chat'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
