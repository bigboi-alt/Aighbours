import React, { useRef, useState } from 'react';
import {
  X,
  Sparkles,
  User,
  Palette,
  Plug,
  Sliders,
  Plus,
  Trash2,
  Download,
  Upload,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  Shield,
} from 'lucide-react';
import {
  AgentPersona,
  McpServerConfig,
  SkillItem,
  VeinAppState,
} from '../types/vein';
import { THEME_PRESETS } from '../data/defaults';
import { exportPortableBundle, importPortableBundle } from '../lib/cryptoBundle';
import { mcpListTools, probeLocalModels } from '../lib/bridge';

export type SettingsTab = 'skills' | 'profile' | 'styles' | 'mcps' | 'ai';

interface SettingsModalProps {
  initialTab: SettingsTab;
  state: VeinAppState;
  onChangeState: (updater: (prev: VeinAppState) => VeinAppState) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab,
  state,
  onChangeState,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  // Skills state
  const [selectedSkillId, setSelectedSkillId] = useState<string>(state.skills[0]?.id || '');
  const skillFileRef = useRef<HTMLInputElement | null>(null);

  // Profile & Transport state
  const [showKeys, setShowKeys] = useState(false);
  const [bundlePassphrase, setBundlePassphrase] = useState('');
  const [bundleStatus, setBundleStatus] = useState<string | null>(null);
  const [localTestStatus, setLocalTestStatus] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  // MCP state
  const [selectedMcpId, setSelectedMcpId] = useState<string>(state.mcps[0]?.id || '');
  const [testingMcp, setTestingMcp] = useState(false);

  // Persona state
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(
    state.ai.personas[0]?.id || '',
  );

  const activeSkill = state.skills.find((s) => s.id === selectedSkillId) || state.skills[0];
  const activeMcp = state.mcps.find((m) => m.id === selectedMcpId) || state.mcps[0];
  const activePersona =
    state.ai.personas.find((p) => p.id === selectedPersonaId) || state.ai.personas[0];

  const updateSkill = (id: string, patch: Partial<SkillItem>) => {
    onChangeState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const addSkill = () => {
    const newSkill: SkillItem = {
      id: crypto.randomUUID(),
      name: 'New Custom Skill',
      category: 'Custom',
      description: 'Describe when an agent should apply this skill.',
      instructions: 'Write clear markdown instructions for the AI agent here.',
      enabled: true,
    };
    onChangeState((prev) => ({ ...prev, skills: [newSkill, ...prev.skills] }));
    setSelectedSkillId(newSkill.id);
  };

  const handleImportSkillFile = async (file: File) => {
    const text = await file.text();
    const titleMatch = text.match(/^#\s+(.+)$/m) || text.match(/^name:\s*(.+)$/m);
    const name = titleMatch ? titleMatch[1].trim() : file.name.replace(/\.md$/i, '');
    const newSkill: SkillItem = {
      id: crypto.randomUUID(),
      name,
      category: 'Imported',
      description: `Imported from ${file.name}`,
      instructions: text,
      enabled: true,
    };
    onChangeState((prev) => ({ ...prev, skills: [newSkill, ...prev.skills] }));
    setSelectedSkillId(newSkill.id);
  };

  const handleExportBundle = async () => {
    try {
      const json = await exportPortableBundle(state, bundlePassphrase);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vein-bundle-${new Date().toISOString().slice(0, 10)}.vein.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBundleStatus(
        bundlePassphrase.trim()
          ? 'Exported AES-256 encrypted portable bundle.'
          : 'Exported portable JSON bundle (unencrypted).',
      );
    } catch (err) {
      setBundleStatus(err instanceof Error ? err.message : String(err));
    }
  };

  const handleImportBundleFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = await importPortableBundle(text, bundlePassphrase);
      onChangeState((prev) => ({
        ...prev,
        profile: imported.profile ? { ...prev.profile, ...imported.profile } : prev.profile,
        styles: imported.styles ? { ...prev.styles, ...imported.styles } : prev.styles,
        skills: imported.skills || prev.skills,
        mcps: imported.mcps || prev.mcps,
        ai: imported.ai ? { ...prev.ai, ...imported.ai } : prev.ai,
      }));
      setBundleStatus('Imported keys, skills, MCPs, and styles cleanly.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBundleStatus(
        msg === 'PASS_REQUIRED'
          ? 'This bundle is encrypted — enter its passphrase above and re-select the file.'
          : msg,
      );
    }
  };

  const testLocalConnection = async (kind: 'ollama' | 'lmstudio') => {
    setLocalTestStatus(`Probing ${kind}...`);
    try {
      const url = kind === 'ollama' ? state.profile.ollamaUrl : state.profile.lmstudioUrl;
      const models = await probeLocalModels(kind, url);
      setLocalTestStatus(
        models.length > 0
          ? `${kind} connected (${models.length} models: ${models.slice(0, 4).join(', ')})`
          : `${kind} responded, 0 models listed.`,
      );
    } catch (err) {
      setLocalTestStatus(`${kind} unreachable: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const updateMcp = (id: string, patch: Partial<McpServerConfig>) => {
    onChangeState((prev) => ({
      ...prev,
      mcps: prev.mcps.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const addMcp = (preset?: Partial<McpServerConfig>) => {
    const server: McpServerConfig = {
      id: crypto.randomUUID(),
      name: preset?.name || 'Custom MCP',
      transport: preset?.transport || 'stdio',
      command: preset?.command || 'npx',
      args: preset?.args || ['-y', '@modelcontextprotocol/server-memory'],
      env: preset?.env || {},
      url: preset?.url || '',
      enabled: true,
      discoveredTools: [],
    };
    onChangeState((prev) => ({ ...prev, mcps: [...prev.mcps, server] }));
    setSelectedMcpId(server.id);
  };

  const inspectMcpTools = async (server: McpServerConfig) => {
    setTestingMcp(true);
    updateMcp(server.id, { lastError: undefined });
    try {
      const tools = await mcpListTools(server);
      updateMcp(server.id, { discoveredTools: tools, enabled: true, lastError: undefined });
    } catch (err) {
      updateMcp(server.id, {
        lastError: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTestingMcp(false);
    }
  };

  const updatePersona = (id: string, patch: Partial<AgentPersona>) => {
    onChangeState((prev) => ({
      ...prev,
      ai: {
        ...prev.ai,
        personas: prev.ai.personas.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      },
    }));
  };

  const addPersona = () => {
    const p: AgentPersona = {
      id: crypto.randomUUID(),
      name: 'Specialist',
      role: 'Analyst',
      tagline: 'Custom agent persona',
      engineKind: 'api',
      apiProvider: 'openai',
      localProvider: 'ollama',
      model: 'gpt-4.1',
      cliPreset: 'opencode',
      cliCommand: 'opencode',
      cliArgs: [],
      defaultSkillIds: [],
      systemPrompt: 'You are a focused specialist.',
      accent: '#34d399',
    };
    onChangeState((prev) => ({
      ...prev,
      ai: { ...prev.ai, personas: [...prev.ai.personas, p] },
    }));
    setSelectedPersonaId(p.id);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'skills', label: 'Skills', icon: <Sparkles size={14} /> },
    { id: 'profile', label: 'Profile & Keys', icon: <User size={14} /> },
    { id: 'styles', label: 'Styles', icon: <Palette size={14} /> },
    { id: 'mcps', label: 'MCPs', icon: <Plug size={14} /> },
    { id: 'ai', label: 'AI & Agents', icon: <Sliders size={14} /> },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ height: '84vh' }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            padding: '13px 18px',
            borderBottom: 'var(--border-w) solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="micro-label">VEIN // SETTINGS</span>
            <span className="chip">
              <Shield size={11} />
              Stored 100% Locally
            </span>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {/* Body with Sidebar Tabs */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <nav
            style={{
              width: 190,
              flexShrink: 0,
              borderRight: 'var(--border-w) solid var(--border-color)',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              background: 'var(--bg-surface)',
            }}
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn ${tab === t.id ? 'btn-accent' : 'btn-ghost'}`}
                style={{ justifyContent: 'flex-start', padding: '8px 12px' }}
                onClick={() => setTab(t.id)}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </nav>

          {/* Tab Content */}
          <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 18 }}>
            {/* 1. SKILLS TAB */}
            {tab === 'skills' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '1rem' }}>Agent Skills</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Input reusable Markdown instructions (like Claude & ChatGPT Skills) and equip them to any agent.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      ref={skillFileRef}
                      type="file"
                      accept=".md,.txt"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleImportSkillFile(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => skillFileRef.current?.click()}
                    >
                      <Upload size={13} />
                      Import .md
                    </button>
                    <button type="button" className="btn btn-accent" onClick={addSkill}>
                      <Plus size={13} />
                      New Skill
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {state.skills.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSkillId(s.id)}
                        className="panel"
                        style={{
                          textAlign: 'left',
                          padding: '9px 11px',
                          cursor: 'pointer',
                          borderColor:
                            activeSkill?.id === s.id ? 'var(--accent)' : 'var(--border-color)',
                          background:
                            activeSkill?.id === s.id ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{s.name}</span>
                          <span
                            className="agent-dot"
                            style={{ background: s.enabled ? 'var(--accent)' : 'var(--text-muted)' }}
                          />
                        </div>
                        <div className="micro-label" style={{ fontSize: '0.58rem', marginTop: 3 }}>
                          {s.category}
                        </div>
                      </button>
                    ))}
                  </div>

                  {activeSkill && (
                    <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={activeSkill.enabled}
                            onChange={(e) =>
                              updateSkill(activeSkill.id, { enabled: e.target.checked })
                            }
                          />
                          Skill Enabled
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              const md = `# ${activeSkill.name}\n\n${activeSkill.description}\n\n${activeSkill.instructions}`;
                              const blob = new Blob([md], { type: 'text/markdown' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${activeSkill.name.toLowerCase().replace(/\s+/g, '-')}.SKILL.md`;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                          >
                            <Download size={12} />
                            Export .md
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => {
                              onChangeState((prev) => ({
                                ...prev,
                                skills: prev.skills.filter((x) => x.id !== activeSkill.id),
                              }));
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 8 }}>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Name</div>
                          <input
                            className="input"
                            value={activeSkill.name}
                            onChange={(e) => updateSkill(activeSkill.id, { name: e.target.value })}
                          />
                        </div>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Category</div>
                          <input
                            className="input"
                            value={activeSkill.category}
                            onChange={(e) =>
                              updateSkill(activeSkill.id, { category: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <div className="micro-label" style={{ marginBottom: 4 }}>Description</div>
                        <input
                          className="input"
                          value={activeSkill.description}
                          onChange={(e) =>
                            updateSkill(activeSkill.id, { description: e.target.value })
                          }
                        />
                      </div>

                      <div>
                        <div className="micro-label" style={{ marginBottom: 4 }}>
                          Skill Instructions (Markdown injected into agent system prompt)
                        </div>
                        <textarea
                          className="textarea mono"
                          rows={9}
                          style={{ fontSize: '0.78rem' }}
                          value={activeSkill.instructions}
                          onChange={(e) =>
                            updateSkill(activeSkill.id, { instructions: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. PROFILE & KEYS TAB */}
            {tab === 'profile' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '1rem' }}>Profile & API Keys Vault</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Zero telemetry, zero server storage. Your keys live only on this machine and can be transported via encrypted bundles.
                    </div>
                  </div>
                  <button type="button" className="btn" onClick={() => setShowKeys((v) => !v)}>
                    {showKeys ? <EyeOff size={13} /> : <Eye size={13} />}
                    {showKeys ? 'Hide Keys' : 'Reveal Keys'}
                  </button>
                </div>

                {/* Identity */}
                <div className="panel" style={{ padding: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <div className="micro-label" style={{ marginBottom: 4 }}>Display Name</div>
                    <input
                      className="input"
                      value={state.profile.displayName}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          profile: { ...p.profile, displayName: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <div className="micro-label" style={{ marginBottom: 4 }}>Handle</div>
                    <input
                      className="input mono"
                      value={state.profile.handle}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          profile: { ...p.profile, handle: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Cloud BYOK Keys */}
                <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="micro-label">Cloud Provider API Keys (BYOK)</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {(
                      [
                        ['openai', 'OpenAI API Key'],
                        ['anthropic', 'Anthropic API Key'],
                        ['gemini', 'Google Gemini API Key'],
                        ['openrouter', 'OpenRouter API Key'],
                        ['groq', 'Groq API Key'],
                        ['custom', 'Custom Endpoint Key'],
                      ] as const
                    ).map(([k, label]) => (
                      <div key={k}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                          {label}
                        </div>
                        <input
                          type={showKeys ? 'text' : 'password'}
                          className="input mono"
                          style={{ fontSize: '0.78rem' }}
                          placeholder={`Paste ${label}...`}
                          value={state.profile.apiKeys[k]}
                          onChange={(e) =>
                            onChangeState((p) => ({
                              ...p,
                              profile: {
                                ...p.profile,
                                apiKeys: { ...p.profile.apiKeys, [k]: e.target.value },
                              },
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Custom OpenAI-Compatible Base URL
                      </div>
                      <input
                        className="input mono"
                        style={{ fontSize: '0.78rem' }}
                        value={state.profile.customBaseUrl}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            profile: { ...p.profile, customBaseUrl: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Custom Default Model
                      </div>
                      <input
                        className="input mono"
                        style={{ fontSize: '0.78rem' }}
                        value={state.profile.customModelName}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            profile: { ...p.profile, customModelName: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={state.profile.injectKeysToCli}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          profile: { ...p.profile, injectKeysToCli: e.target.checked },
                        }))
                      }
                    />
                    Inject API keys into OpenCode / CLI agent terminal environment automatically
                  </label>
                </div>

                {/* Local Models */}
                <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="micro-label">Local AI Engines</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Ollama Endpoint
                      </div>
                      <input
                        className="input mono"
                        value={state.profile.ollamaUrl}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            profile: { ...p.profile, ollamaUrl: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <button type="button" className="btn" onClick={() => void testLocalConnection('ollama')}>
                      Test Ollama
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        LM Studio Endpoint
                      </div>
                      <input
                        className="input mono"
                        value={state.profile.lmstudioUrl}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            profile: { ...p.profile, lmstudioUrl: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <button type="button" className="btn" onClick={() => void testLocalConnection('lmstudio')}>
                      Test LM Studio
                    </button>
                  </div>

                  {localTestStatus && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--accent)' }}>{localTestStatus}</div>
                  )}
                </div>

                {/* Transport Keys & Config Bundle */}
                <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="micro-label">Transport API Keys & Workspace Setup</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Export your keys, skills, MCP servers, and styles as a portable `.vein.json` file (optionally encrypted with AES-256-GCM).
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="password"
                      className="input"
                      style={{ flex: 1, minWidth: 200 }}
                      placeholder="Optional passphrase for AES-256 encryption..."
                      value={bundlePassphrase}
                      onChange={(e) => setBundlePassphrase(e.target.value)}
                    />
                    <button type="button" className="btn btn-accent" onClick={() => void handleExportBundle()}>
                      <Download size={13} />
                      Export Bundle
                    </button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".json"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleImportBundleFile(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => importFileRef.current?.click()}
                    >
                      <Upload size={13} />
                      Import Bundle
                    </button>
                  </div>
                  {bundleStatus && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>{bundleStatus}</div>
                  )}
                </div>
              </div>
            )}

            {/* 3. STYLES TAB */}
            {tab === 'styles' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '1rem' }}>Styles & Aesthetics</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Switch between Stark Noir, Editorial Paper & Ink, Monochrome Glass, Bloodline, and fine-tune edges & borders.
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                  {THEME_PRESETS.map((preset) => {
                    const selected = state.styles.themeId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`mode-card ${selected ? 'selected' : ''}`}
                        onClick={() =>
                          onChangeState((p) => ({
                            ...p,
                            styles: { ...p.styles, themeId: preset.id, customAccent: '' },
                          }))
                        }
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{preset.name}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {preset.swatches.map((hex, i) => (
                              <span
                                key={i}
                                style={{
                                  width: 13,
                                  height: 13,
                                  borderRadius: '50%',
                                  background: hex,
                                  border: '1px solid rgba(128,128,128,0.4)',
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="panel" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>Edge Roundness</div>
                    <select
                      className="select"
                      value={state.styles.radius}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          styles: {
                            ...p.styles,
                            radius: e.target.value as VeinAppState['styles']['radius'],
                          },
                        }))
                      }
                    >
                      <option value="sharp">Sharp (6px)</option>
                      <option value="minimal">Minimal (14px)</option>
                      <option value="soft">Soft (20px)</option>
                      <option value="pill">Super Pill (26px)</option>
                    </select>
                  </div>

                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>Border Thinness</div>
                    <select
                      className="select"
                      value={state.styles.borderWeight}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          styles: {
                            ...p.styles,
                            borderWeight: e.target.value as VeinAppState['styles']['borderWeight'],
                          },
                        }))
                      }
                    >
                      <option value="whisper">Whisper (0.5px)</option>
                      <option value="hairline">Hairline (1px)</option>
                      <option value="crisp">Crisp (1.5px)</option>
                    </select>
                  </div>

                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>Spacing Density</div>
                    <select
                      className="select"
                      value={state.styles.density}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          styles: {
                            ...p.styles,
                            density: e.target.value as VeinAppState['styles']['density'],
                          },
                        }))
                      }
                    >
                      <option value="compact">Compact</option>
                      <option value="balanced">Balanced</option>
                      <option value="airy">Airy Editorial</option>
                    </select>
                  </div>

                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>Typography</div>
                    <select
                      className="select"
                      value={state.styles.fontFamily}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          styles: {
                            ...p.styles,
                            fontFamily: e.target.value as VeinAppState['styles']['fontFamily'],
                          },
                        }))
                      }
                    >
                      <option value="instrument">Instrument Sans (Clean)</option>
                      <option value="space">Space Grotesk (Editorial)</option>
                      <option value="mono">JetBrains Mono (Terminal)</option>
                    </select>
                  </div>

                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>
                      Text Scale ({Math.round(state.styles.fontScale * 100)}%)
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.05}
                      value={state.styles.fontScale}
                      onChange={(e) =>
                        onChangeState((p) => ({
                          ...p,
                          styles: { ...p.styles, fontScale: Number(e.target.value) },
                        }))
                      }
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <div className="micro-label" style={{ marginBottom: 5 }}>Custom Accent</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="color"
                        value={state.styles.customAccent || '#e11d48'}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            styles: { ...p.styles, customAccent: e.target.value },
                          }))
                        }
                        style={{
                          width: 44,
                          height: 34,
                          borderRadius: 'var(--radius-sm)',
                          border: 'var(--border-w) solid var(--border-color)',
                          background: 'var(--bg-input)',
                        }}
                      />
                      {state.styles.customAccent && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            onChangeState((p) => ({
                              ...p,
                              styles: { ...p.styles, customAccent: '' },
                            }))
                          }
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={state.styles.glassBlur}
                    onChange={(e) =>
                      onChangeState((p) => ({
                        ...p,
                        styles: { ...p.styles, glassBlur: e.target.checked },
                      }))
                    }
                  />
                  Enable frosted glass backdrop blur on panes
                </label>
              </div>
            )}

            {/* 4. MCPS TAB */}
            {tab === 'mcps' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '1rem' }}>MCP Servers</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Connect stdio or HTTP Model Context Protocol servers so agents can discover and invoke local tools.
                    </div>
                  </div>
                  <button type="button" className="btn btn-accent" onClick={() => addMcp()}>
                    <Plus size={13} />
                    Add MCP
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {state.mcps.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMcpId(m.id)}
                        className="panel"
                        style={{
                          textAlign: 'left',
                          padding: '9px 11px',
                          cursor: 'pointer',
                          borderColor:
                            activeMcp?.id === m.id ? 'var(--accent)' : 'var(--border-color)',
                          background:
                            activeMcp?.id === m.id ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{m.name}</span>
                          <span
                            className="agent-dot"
                            style={{ background: m.enabled ? 'var(--accent)' : 'var(--text-muted)' }}
                          />
                        </div>
                        <div className="micro-label" style={{ fontSize: '0.58rem', marginTop: 3 }}>
                          {m.transport} · {m.discoveredTools.length} tools
                        </div>
                      </button>
                    ))}
                  </div>

                  {activeMcp && (
                    <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={activeMcp.enabled}
                            onChange={(e) =>
                              updateMcp(activeMcp.id, { enabled: e.target.checked })
                            }
                          />
                          Server Enabled
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-accent"
                            disabled={testingMcp}
                            onClick={() => void inspectMcpTools(activeMcp)}
                          >
                            <RefreshCw size={12} />
                            {testingMcp ? 'Connecting...' : 'Test & List Tools'}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ color: 'var(--danger)' }}
                            onClick={() =>
                              onChangeState((p) => ({
                                ...p,
                                mcps: p.mcps.filter((x) => x.id !== activeMcp.id),
                              }))
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 8 }}>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Server Name</div>
                          <input
                            className="input"
                            value={activeMcp.name}
                            onChange={(e) => updateMcp(activeMcp.id, { name: e.target.value })}
                          />
                        </div>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Transport</div>
                          <select
                            className="select"
                            value={activeMcp.transport}
                            onChange={(e) =>
                              updateMcp(activeMcp.id, {
                                transport: e.target.value as 'stdio' | 'http',
                              })
                            }
                          >
                            <option value="stdio">stdio</option>
                            <option value="http">HTTP JSON-RPC</option>
                          </select>
                        </div>
                      </div>

                      {activeMcp.transport === 'stdio' ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 8 }}>
                          <div>
                            <div className="micro-label" style={{ marginBottom: 4 }}>Command</div>
                            <input
                              className="input mono"
                              value={activeMcp.command}
                              onChange={(e) => updateMcp(activeMcp.id, { command: e.target.value })}
                            />
                          </div>
                          <div>
                            <div className="micro-label" style={{ marginBottom: 4 }}>Arguments (space-separated)</div>
                            <input
                              className="input mono"
                              value={activeMcp.args.join(' ')}
                              onChange={(e) =>
                                updateMcp(activeMcp.id, {
                                  args: e.target.value.trim() ? e.target.value.trim().split(/\s+/) : [],
                                })
                              }
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Server Endpoint URL</div>
                          <input
                            className="input mono"
                            value={activeMcp.url}
                            onChange={(e) => updateMcp(activeMcp.id, { url: e.target.value })}
                            placeholder="http://127.0.0.1:3000/mcp"
                          />
                        </div>
                      )}

                      {activeMcp.lastError && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>
                          {activeMcp.lastError}
                        </div>
                      )}

                      {activeMcp.discoveredTools.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div className="micro-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <CheckCircle2 size={12} style={{ color: 'var(--accent)' }} />
                            Discovered Tools ({activeMcp.discoveredTools.length})
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {activeMcp.discoveredTools.map((t) => (
                              <span key={t.name} className="chip mono" title={t.description}>
                                {t.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 5. AI & AGENTS TAB */}
            {tab === 'ai' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '1rem' }}>AI Defaults & Agent Personas</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Global instructions, model parameters, swarm awareness rules, and reusable agent templates.
                  </div>
                </div>

                <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="micro-label">Global Custom Instructions</div>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={state.ai.globalInstructions}
                    onChange={(e) =>
                      onChangeState((p) => ({
                        ...p,
                        ai: { ...p.ai, globalInstructions: e.target.value },
                      }))
                    }
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                    <div>
                      <div className="micro-label" style={{ marginBottom: 4 }}>
                        Temperature ({state.ai.temperature})
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.1}
                        value={state.ai.temperature}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            ai: { ...p.ai, temperature: Number(e.target.value) },
                          }))
                        }
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <div className="micro-label" style={{ marginBottom: 4 }}>Max Tokens</div>
                      <input
                        type="number"
                        className="input mono"
                        value={state.ai.maxTokens}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            ai: { ...p.ai, maxTokens: Number(e.target.value) || 2048 },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <div className="micro-label" style={{ marginBottom: 4 }}>Peer Events Depth</div>
                      <input
                        type="number"
                        className="input mono"
                        min={1}
                        max={20}
                        value={state.ai.peerDigestDepth}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            ai: { ...p.ai, peerDigestDepth: Number(e.target.value) || 6 },
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={state.ai.autoShareTerminal}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            ai: { ...p.ai, autoShareTerminal: e.target.checked },
                          }))
                        }
                      />
                      Auto-share OpenCode terminal summary with peer agents
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={state.ai.autoApproveMcp}
                        onChange={(e) =>
                          onChangeState((p) => ({
                            ...p,
                            ai: { ...p.ai, autoApproveMcp: e.target.checked },
                          }))
                        }
                      />
                      Auto-run MCP tool calls without confirmation
                    </label>
                  </div>
                </div>

                {/* Personas Editor */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="micro-label">Saved Summon Personas</div>
                  <button type="button" className="btn" onClick={addPersona}>
                    <Plus size={12} />
                    New Persona
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {state.ai.personas.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPersonaId(p.id)}
                        className="panel"
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          cursor: 'pointer',
                          borderColor:
                            activePersona?.id === p.id ? 'var(--accent)' : 'var(--border-color)',
                          background:
                            activePersona?.id === p.id ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.8rem' }}>{p.name}</div>
                        <div className="micro-label" style={{ fontSize: '0.58rem' }}>{p.role}</div>
                      </button>
                    ))}
                  </div>

                  {activePersona && (
                    <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Name</div>
                          <input
                            className="input"
                            value={activePersona.name}
                            onChange={(e) =>
                              updatePersona(activePersona.id, { name: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <div className="micro-label" style={{ marginBottom: 4 }}>Default Role</div>
                          <input
                            className="input"
                            value={activePersona.role}
                            onChange={(e) =>
                              updatePersona(activePersona.id, { role: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <div className="micro-label" style={{ marginBottom: 4 }}>Default System Prompt</div>
                        <textarea
                          className="textarea"
                          rows={4}
                          value={activePersona.systemPrompt}
                          onChange={(e) =>
                            updatePersona(activePersona.id, { systemPrompt: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
