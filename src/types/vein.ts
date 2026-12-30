export type WorkspaceMode = 'scratch' | 'single' | 'multi';

export interface WorkspaceConfig {
  id: string;
  name: string;
  mode: WorkspaceMode;
  folders: string[];
  createdAt: number;
  lastOpenedAt: number;
}

export type AgentEngineKind = 'api' | 'local' | 'cli';

export type ApiProviderId =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'
  | 'groq'
  | 'custom';

export type LocalProviderId = 'ollama' | 'lmstudio' | 'custom_local';

export type CliPresetId = 'opencode' | 'claude' | 'codex' | 'gemini_cli' | 'shell' | 'custom';

export type AgentStatus = 'idle' | 'thinking' | 'streaming' | 'running' | 'error';

export interface ToolCallLog {
  id: string;
  serverName: string;
  toolName: string;
  args: Record<string, unknown>;
  result?: string;
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  senderLabel?: string;
  toolCalls?: ToolCallLog[];
  error?: boolean;
}

export interface AgentInstance {
  id: string;
  name: string;
  role: string;
  accent: string;
  status: AgentStatus;
  engineKind: AgentEngineKind;
  apiProvider: ApiProviderId;
  localProvider: LocalProviderId;
  model: string;
  cliPreset: CliPresetId;
  cliCommand: string;
  cliArgs: string[];
  cwd: string;
  skillIds: string[];
  mcpIds: string[];
  peerAwareness: boolean;
  systemPromptOverride: string;
  messages: ChatMessage[];
  lastSummary: string;
  ptyId?: string;
}

export interface PeerActivityEvent {
  id: string;
  timestamp: number;
  agentId: string;
  agentName: string;
  agentRole: string;
  kind: 'message' | 'terminal' | 'mcp' | 'handoff' | 'system';
  summary: string;
  detail?: string;
}

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  description: string;
  instructions: string;
  enabled: boolean;
  builtIn?: boolean;
}

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpServerConfig {
  id: string;
  name: string;
  transport: 'stdio' | 'http';
  command: string;
  args: string[];
  env: Record<string, string>;
  url: string;
  enabled: boolean;
  discoveredTools: McpTool[];
  lastError?: string;
}

export type ThemeId =
  | 'monochrome-glass'
  | 'paper-ink'
  | 'stark-noir'
  | 'bloodline-editorial'
  | 'porcelain-cobalt'
  | 'phosphor-terminal';

export interface StyleSettings {
  themeId: ThemeId;
  radius: 'sharp' | 'minimal' | 'soft' | 'pill';
  borderWeight: 'whisper' | 'hairline' | 'crisp';
  density: 'compact' | 'balanced' | 'airy';
  glassBlur: boolean;
  fontScale: number;
  fontFamily: 'instrument' | 'space' | 'mono';
  customAccent: string;
}

export interface ProfileSettings {
  displayName: string;
  handle: string;
  apiKeys: {
    openai: string;
    anthropic: string;
    gemini: string;
    openrouter: string;
    groq: string;
    custom: string;
  };
  customBaseUrl: string;
  customModelName: string;
  ollamaUrl: string;
  lmstudioUrl: string;
  customLocalUrl: string;
  injectKeysToCli: boolean;
}

export interface AgentPersona {
  id: string;
  name: string;
  role: string;
  tagline: string;
  engineKind: AgentEngineKind;
  apiProvider: ApiProviderId;
  localProvider: LocalProviderId;
  model: string;
  cliPreset: CliPresetId;
  cliCommand: string;
  cliArgs: string[];
  defaultSkillIds: string[];
  systemPrompt: string;
  accent: string;
}

export interface AiGlobalSettings {
  globalInstructions: string;
  temperature: number;
  maxTokens: number;
  peerDigestDepth: number;
  autoShareTerminal: boolean;
  autoApproveMcp: boolean;
  personas: AgentPersona[];
}

export interface VeinAppState {
  profile: ProfileSettings;
  styles: StyleSettings;
  skills: SkillItem[];
  mcps: McpServerConfig[];
  ai: AiGlobalSettings;
  recentWorkspaces: WorkspaceConfig[];
}
