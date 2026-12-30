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
  const [selectedSkillId, setSelectedSkillId] = useState<string>(state.skills[0]?.id || '');
  const skillFileRef = useRef<HTMLInputElement | null>(null);

  const [showKeys, setShowKeys] = useState(false);
  const [bundlePassphrase, setBundlePassphrase] = useState('');
  const [bundleStatus, setBundleStatus] = useState<string | null>(null);
  const [localTestStatus, setLocalTestStatus] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const [selectedMcpId, setSelectedMcpId] = useState<string>(state.mcps[0]?.id || '');
  const [testingMcp, setTestingMcp] = useState(false);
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
      name: 'New Skill',
      category: 'Custom',
      description: 'Short summary',
      instructions: 'Write markdown instructions here.',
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
          ? 'Exported AES-256 encrypted bundle.'
          : 'Exported portable JSON bundle.',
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
      setBundleStatus('Imported keys, skills, MCPs, and styles.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBundleStatus(
        msg === 'PASS_REQUIRED'
          ? 'Bundle is encrypted — enter its passphrase and select the file again.'
          : msg,
      );
    }
  };

  const testLocalConnection = async (kind: 'ollama' | 'lmstudio') => {
    setLocalTestStatus(`Checking ${kind}...`);
    try {
      const url = kind === 'ollama' ? state.profile.ollamaUrl : state.profile.lmstudioUrl;
      const models = await probeLocalModels(kind, url);
      setLocalTestStatus(
        models.length > 0
          ? `${kind}: ${models.length} models (${models.slice(0, 4).join(', ')})`
          : `${kind} responded, 0 models found.`,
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

  const addMcp = () => {
    const server: McpServerConfig = {
      id: crypto.randomUUID(),
      name: 'New MCP',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-memory'],
      env: {},
      url: '',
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
      name: 'Custom',
      role: 'helper',
      tagline: 'Custom preset',
      engineKind: 'api',
      apiProvider: 'openai',
      localProvider: 'ollama',
      model: 'gpt-4.1',
      cliPreset: 'opencode',
      cliCommand: 'opencode',
      cliArgs: [],
      defaultSkillIds: [],
      systemPrompt: '',
      accent: '#f2efe9',
    };
    onChangeState((prev) => ({
      ...prev,
      ai: { ...prev.ai, personas: [...prev.ai.personas, p] },
    }));
    setSelectedPersonaId(p.id);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'skills', label: 'Skills', icon: <Sparkles size={14} /> },
    { id: 'profile', label: 'Profile', icon: <User size={14} /> },
    { id: 'styles', label: 'Styles', icon: <Palette size={14} /> },
    { id: 'mcps', label: 'MCPs', icon: <Plug size={14} /> },
    { id: 'ai', label: 'AI', icon: <Sliders size={14} /> },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ height: '82vh' }} onClick={(e) => e.stopPropagation()}>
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
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Settings</span>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <nav
            style={{
              width: 168,
              flexShrink: 0,
              borderRight: 'var(--border-w) solid var(--border-color)',
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className="btn btn-ghost"
                style={{
                  justifyContent: 'flex-start',
                  padding: '7px 10px',
                  background: tab === t.id ? 'var(--bg-surface)' : 'transparent',
                  color: tab === t.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
                onClick={() => setTab(t.id)}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </nav>

          <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 18 }}>
            {/* SKILLS */}
            {tab === 'skills' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>Skills</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Reusable markdown instructions you can attach to any chat.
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
                    <button type="button" className="btn" onClick={() => skillFileRef.current?.click()}>
                      <Upload size={12} />
                      Import .md
                    </button>
                    <button type="button" className="btn btn-primary" onClick={addSkill}>
                      <Plus size={12} />
                      New Skill
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {state.skills.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSkillId(s.id)}
                        className={`choice-card ${activeSkill?.id === s.id ? 'selected' : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 500, fontSize: '0.8rem' }}>{s.name}</span>
                          <span
                            className="agent-dot"
                            style={{ background: s.enabled ? 'var(--text-primary)' : 'var(--text-muted)' }}
                          />
                        </div>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{s.category}</span>
                      </button>
                    ))}
                  </div>

                  {activeSkill && (
                    <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={activeSkill.enabled}
                            onChange={(e) => updateSkill(activeSkill.id, { enabled: e.target.checked })}
                          />
                          Enabled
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
                            Export
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ color: 'var(--danger)' }}
                            onClick={() =>
                              onChangeState((prev) => ({
                                ...prev,
                                skills: prev.skills.filter((x) => x.id !== activeSkill.id),
                              }))
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8 }}>
                        <input
                          className="input"
                          value={activeSkill.name}
                          onChange={(e) => updateSkill(activeSkill.id, { name: e.target.value })}
                          placeholder="Skill name"
                        />
                        <input
                          className="input"
                          value={activeSkill.category}
                          onChange={(e) => updateSkill(activeSkill.id, { category: e.target.value })}
                          placeholder="Category"
                        />
                      </div>

                      <input
                        className="input"
                        value={activeSkill.description}
                        onChange={(e) => updateSkill(activeSkill.id, { description: e.target.value })}
                        placeholder="Short description"
                      />

                      <textarea
                        className="textarea mono"
                        rows={9}
                        style={{ fontSize: '0.78rem' }}
                        value={activeSkill.instructions}
                        onChange={(e) => updateSkill(activeSkill.id, { instructions: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PROFILE */}
            {tab === 'profile' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>Profile &amp; API Keys</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Stored strictly on your computer. Nothing is uploaded anywhere.
                    </div>
                  </div>
                  <button type="button" className="btn" onClick={() => setShowKeys((v) => !v)}>
                    {showKeys ? <EyeOff size={12} /> : <Eye size={12} />}
                    {showKeys ? 'Hide' : 'Reveal'}
                  </button>
                </div>

                <div className="surface" style={{ padding: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Name</div>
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
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Handle</div>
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

                <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="label-quiet">API Keys</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {(
                      [
                        ['openai', 'OpenAI'],
                        ['anthropic', 'Anthropic'],
                        ['gemini', 'Google Gemini'],
                        ['openrouter', 'OpenRouter'],
                        ['groq', 'Groq'],
                        ['custom', 'Custom'],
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
                          placeholder={`${label} key...`}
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
                        Custom Base URL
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
                    Pass API keys to OpenCode &amp; CLI terminals automatically
                  </label>
                </div>

                <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="label-quiet">Local Models</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Ollama URL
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
                      Test
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        LM Studio URL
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
                      Test
                    </button>
                  </div>

                  {localTestStatus && <div style={{ fontSize: '0.75rem' }}>{localTestStatus}</div>}
                </div>

                <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="label-quiet">Transport Keys &amp; Settings</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Export or restore your keys, skills, MCPs, and styles as a local file (AES-256 encrypted if you add a passphrase).
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="password"
                      className="input"
                      style={{ flex: 1, minWidth: 180 }}
                      placeholder="Optional encryption passphrase..."
                      value={bundlePassphrase}
                      onChange={(e) => setBundlePassphrase(e.target.value)}
                    />
                    <button type="button" className="btn btn-primary" onClick={() => void handleExportBundle()}>
                      <Download size={12} />
                      Export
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
                    <button type="button" className="btn" onClick={() => importFileRef.current?.click()}>
                      <Upload size={12} />
                      Import
                    </button>
                  </div>
                  {bundleStatus && <div style={{ fontSize: '0.75rem' }}>{bundleStatus}</div>}
                </div>
              </div>
            )}

            {/* STYLES */}
            {tab === 'styles' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>Styles</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Switch themes, corner roundness, and typography.
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  {THEME_PRESETS.map((preset) => {
                    const selected = state.styles.themeId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`choice-card ${selected ? 'selected' : ''}`}
                        onClick={() =>
                          onChangeState((p) => ({
                            ...p,
                            styles: { ...p.styles, themeId: preset.id, customAccent: '' },
                          }))
                        }
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>{preset.name}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {preset.swatches.map((hex, i) => (
                              <span
                                key={i}
                                style={{
                                  width: 11,
                                  height: 11,
                                  borderRadius: '50%',
                                  background: hex,
                                  border: '1px solid rgba(128,128,128,0.4)',
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="surface" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Roundness</div>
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
                      <option value="sharp">Crisp (6px)</option>
                      <option value="minimal">Minimal (11px)</option>
                      <option value="soft">Soft (15px)</option>
                      <option value="pill">Pill (18px)</option>
                    </select>
                  </div>

                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Density</div>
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
                      <option value="airy">Airy</option>
                    </select>
                  </div>

                  <div>
                    <div className="label-quiet" style={{ marginBottom: 4 }}>Font</div>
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
                      <option value="instrument">Inter (Clean)</option>
                      <option value="mono">JetBrains Mono</option>
                      <option value="space">Instrument Serif</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* MCPS */}
            {tab === 'mcps' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>MCP Servers</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Connect stdio or HTTP Model Context Protocol tool servers.
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={addMcp}>
                    <Plus size={12} />
                    Add Server
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {state.mcps.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMcpId(m.id)}
                        className={`choice-card ${activeMcp?.id === m.id ? 'selected' : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 500, fontSize: '0.8rem' }}>{m.name}</span>
                          <span
                            className="agent-dot"
                            style={{ background: m.enabled ? 'var(--text-primary)' : 'var(--text-muted)' }}
                          />
                        </div>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {m.transport} · {m.discoveredTools.length} tools
                        </span>
                      </button>
                    ))}
                  </div>

                  {activeMcp && (
                    <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={activeMcp.enabled}
                            onChange={(e) => updateMcp(activeMcp.id, { enabled: e.target.checked })}
                          />
                          Enabled
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={testingMcp}
                            onClick={() => void inspectMcpTools(activeMcp)}
                          >
                            <RefreshCw size={12} />
                            {testingMcp ? 'Checking…' : 'Test & List Tools'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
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

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 130px', gap: 8 }}>
                        <input
                          className="input"
                          value={activeMcp.name}
                          onChange={(e) => updateMcp(activeMcp.id, { name: e.target.value })}
                          placeholder="Name"
                        />
                        <select
                          className="select"
                          value={activeMcp.transport}
                          onChange={(e) =>
                            updateMcp(activeMcp.id, { transport: e.target.value as 'stdio' | 'http' })
                          }
                        >
                          <option value="stdio">stdio</option>
                          <option value="http">HTTP</option>
                        </select>
                      </div>

                      {activeMcp.transport === 'stdio' ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 8 }}>
                          <input
                            className="input mono"
                            value={activeMcp.command}
                            onChange={(e) => updateMcp(activeMcp.id, { command: e.target.value })}
                            placeholder="Command"
                          />
                          <input
                            className="input mono"
                            value={activeMcp.args.join(' ')}
                            onChange={(e) =>
                              updateMcp(activeMcp.id, {
                                args: e.target.value.trim() ? e.target.value.trim().split(/\s+/) : [],
                              })
                            }
                            placeholder="Args"
                          />
                        </div>
                      ) : (
                        <input
                          className="input mono"
                          value={activeMcp.url}
                          onChange={(e) => updateMcp(activeMcp.id, { url: e.target.value })}
                          placeholder="http://127.0.0.1:3000/mcp"
                        />
                      )}

                      {activeMcp.lastError && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>{activeMcp.lastError}</div>
                      )}

                      {activeMcp.discoveredTools.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div className="label-quiet" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <CheckCircle2 size={11} />
                            Tools ({activeMcp.discoveredTools.length})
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

            {/* AI */}
            {tab === 'ai' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>AI Defaults &amp; Presets</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Global behavior, shared activity rules, and saved chat presets.
                  </div>
                </div>

                <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="label-quiet">Global Instructions</div>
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
                      <div className="label-quiet" style={{ marginBottom: 4 }}>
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
                      <div className="label-quiet" style={{ marginBottom: 4 }}>Max Tokens</div>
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
                      <div className="label-quiet" style={{ marginBottom: 4 }}>Activity Context</div>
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

                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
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
                      Auto-share OpenCode output with open chats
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
                      Auto-run MCP tools without asking
                    </label>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="label-quiet">Saved Presets</div>
                  <button type="button" className="btn" onClick={addPersona}>
                    <Plus size={12} />
                    New Preset
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {state.ai.personas.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPersonaId(p.id)}
                        className={`choice-card ${activePersona?.id === p.id ? 'selected' : ''}`}
                      >
                        <div style={{ fontWeight: 500, fontSize: '0.8rem' }}>{p.name}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{p.role}</div>
                      </button>
                    ))}
                  </div>

                  {activePersona && (
                    <div className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <input
                          className="input"
                          value={activePersona.name}
                          onChange={(e) => updatePersona(activePersona.id, { name: e.target.value })}
                          placeholder="Name"
                        />
                        <input
                          className="input"
                          value={activePersona.role}
                          onChange={(e) => updatePersona(activePersona.id, { role: e.target.value })}
                          placeholder="Role"
                        />
                      </div>
                      <textarea
                        className="textarea"
                        rows={4}
                        value={activePersona.systemPrompt}
                        onChange={(e) =>
                          updatePersona(activePersona.id, { systemPrompt: e.target.value })
                        }
                        placeholder="Default instructions..."
                      />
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
