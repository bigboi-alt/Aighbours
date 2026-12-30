import {
  AgentInstance,
  AiGlobalSettings,
  McpServerConfig,
  PeerActivityEvent,
  ProfileSettings,
  SkillItem,
  WorkspaceConfig,
} from '../types/vein';
import { streamHttpText } from './bridge';

interface BuildSystemPromptParams {
  agent: AgentInstance;
  allAgents: AgentInstance[];
  peerEvents: PeerActivityEvent[];
  skills: SkillItem[];
  mcps: McpServerConfig[];
  ai: AiGlobalSettings;
  workspace: WorkspaceConfig | null;
}

export function buildAgentSystemPrompt({
  agent,
  allAgents,
  peerEvents,
  skills,
  mcps,
  ai,
  workspace,
}: BuildSystemPromptParams): string {
  const parts: string[] = [];

  parts.push(
    `You are "${agent.name}" (Role: ${agent.role}) inside VEIN, a collaborative multi-agent terminal workspace.`,
  );

  if (ai.globalInstructions.trim()) {
    parts.push(`## Global User Instructions\n${ai.globalInstructions.trim()}`);
  }

  if (agent.systemPromptOverride.trim()) {
    parts.push(`## Role Instructions\n${agent.systemPromptOverride.trim()}`);
  }

  if (workspace) {
    if (workspace.folders.length === 0) {
      parts.push(`## Workspace\nMode: Scratchpad (no folder attached).`);
    } else {
      parts.push(
        `## Workspace Folders (${workspace.mode})\n${workspace.folders.map((f) => `- ${f}`).join('\n')}`,
      );
    }
  }

  const activeSkills = skills.filter((s) => s.enabled && agent.skillIds.includes(s.id));
  if (activeSkills.length > 0) {
    parts.push(
      `## Equipped Skills\n` +
        activeSkills
          .map((s) => `### ${s.name}\n${s.instructions}`)
          .join('\n\n'),
    );
  }

  const activeMcps = mcps.filter((m) => m.enabled && agent.mcpIds.includes(m.id));
  const availableTools = activeMcps.flatMap((m) =>
    m.discoveredTools.map((t) => ({ server: m.name, tool: t })),
  );
  if (availableTools.length > 0) {
    parts.push(
      `## Connected MCP Tools\nIf you need to invoke an MCP tool, emit a single JSON block fenced as \`\`\`mcp_call\n{"server": "...", "tool": "...", "arguments": {...}}\n\`\`\`\nAvailable tools:\n` +
        availableTools
          .map((x) => `- [${x.server}] ${x.tool.name}: ${x.tool.description || 'No description'}`)
          .join('\n'),
    );
  }

  if (agent.peerAwareness) {
    const siblings = allAgents.filter((a) => a.id !== agent.id);
    if (siblings.length > 0) {
      const roster = siblings
        .map(
          (s) =>
            `- ${s.name} (Role: ${s.role}, Engine: ${s.engineKind === 'cli' ? s.cliCommand : s.model || s.apiProvider}, Status: ${s.status})${s.lastSummary ? ` — Latest: ${s.lastSummary}` : ''}`,
        )
        .join('\n');
      parts.push(`## Active Peer Agents\n${roster}`);
    }

    const recentEvents = peerEvents
      .filter((e) => e.agentId !== agent.id)
      .slice(-ai.peerDigestDepth);
    if (recentEvents.length > 0) {
      const feed = recentEvents
        .map(
          (e) =>
            `[${new Date(e.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] ${e.agentName} (${e.agentRole}) [${e.kind}]: ${e.summary}`,
        )
        .join('\n');
      parts.push(`## Recent Peer Activity\n${feed}`);
    }
  }

  return parts.join('\n\n');
}

function resolveEndpointAndHeaders(
  agent: AgentInstance,
  profile: ProfileSettings,
): {
  flavor: 'openai' | 'anthropic' | 'gemini' | 'ollama';
  url: string;
  headers: Record<string, string>;
  model: string;
} {
  if (agent.engineKind === 'local') {
    const model = agent.model.trim() || 'qwen2.5-coder:7b';
    if (agent.localProvider === 'ollama') {
      const base = profile.ollamaUrl.replace(/\/+$/, '') || 'http://127.0.0.1:11434';
      return {
        flavor: 'ollama',
        url: `${base}/api/chat`,
        headers: {},
        model,
      };
    }
    const base =
      (agent.localProvider === 'lmstudio' ? profile.lmstudioUrl : profile.customLocalUrl).replace(
        /\/+$/,
        '',
      ) || 'http://127.0.0.1:1234';
    return {
      flavor: 'openai',
      url: `${base}/v1/chat/completions`,
      headers: {},
      model,
    };
  }

  const model = agent.model.trim() || 'gpt-4o-mini';
  const p = agent.apiProvider;

  if (p === 'anthropic') {
    const key = profile.apiKeys.anthropic.trim();
    if (!key) throw new Error('Missing Anthropic API key. Add it in Settings → Profile & Keys.');
    return {
      flavor: 'anthropic',
      url: 'https://api.anthropic.com/v1/messages',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      model,
    };
  }

  if (p === 'gemini') {
    const key = profile.apiKeys.gemini.trim();
    if (!key) throw new Error('Missing Gemini API key. Add it in Settings → Profile & Keys.');
    return {
      flavor: 'gemini',
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`,
      headers: {},
      model,
    };
  }

  if (p === 'openrouter') {
    const key = profile.apiKeys.openrouter.trim();
    if (!key) throw new Error('Missing OpenRouter API key. Add it in Settings → Profile & Keys.');
    return {
      flavor: 'openai',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: {
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': 'https://vein.local',
        'X-Title': 'VEIN Workspace',
      },
      model,
    };
  }

  if (p === 'groq') {
    const key = profile.apiKeys.groq.trim();
    if (!key) throw new Error('Missing Groq API key. Add it in Settings → Profile & Keys.');
    return {
      flavor: 'openai',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      headers: {
        Authorization: `Bearer ${key}`,
      },
      model,
    };
  }

  if (p === 'custom') {
    const key = profile.apiKeys.custom.trim();
    const base = profile.customBaseUrl.replace(/\/+$/, '');
    if (!base) throw new Error('Missing Custom Base URL in Settings → Profile & Keys.');
    return {
      flavor: 'openai',
      url: `${base}/chat/completions`,
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      model: agent.model.trim() || profile.customModelName || 'gpt-4o-mini',
    };
  }

  // default OpenAI
  const key = profile.apiKeys.openai.trim();
  if (!key) throw new Error('Missing OpenAI API key. Add it in Settings → Profile & Keys.');
  return {
    flavor: 'openai',
    url: 'https://api.openai.com/v1/chat/completions',
    headers: {
      Authorization: `Bearer ${key}`,
    },
    model,
  };
}

export async function runAgentCompletion(opts: {
  agent: AgentInstance;
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile: ProfileSettings;
  ai: AiGlobalSettings;
  onToken: (accumulatedText: string) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const { agent, systemPrompt, history, profile, ai, onToken, signal } = opts;
  const { flavor, url, headers, model } = resolveEndpointAndHeaders(agent, profile);

  let body: unknown;
  if (flavor === 'anthropic') {
    body = {
      model,
      max_tokens: ai.maxTokens,
      temperature: ai.temperature,
      system: systemPrompt,
      stream: true,
      messages: history.map((m) => ({ role: m.role, content: m.content })),
    };
  } else if (flavor === 'gemini') {
    body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      generationConfig: {
        temperature: ai.temperature,
        maxOutputTokens: ai.maxTokens,
      },
    };
  } else if (flavor === 'ollama') {
    body = {
      model,
      stream: true,
      options: { temperature: ai.temperature },
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ],
    };
  } else {
    body = {
      model,
      stream: true,
      temperature: ai.temperature,
      max_tokens: ai.maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ],
    };
  }

  let rawBuffer = '';
  let accumulated = '';

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    if (flavor === 'ollama') {
      try {
        const obj = JSON.parse(trimmed) as { message?: { content?: string } };
        if (obj.message?.content) {
          accumulated += obj.message.content;
          onToken(accumulated);
        }
      } catch {
        // ignore partial line
      }
      return;
    }

    if (!trimmed.startsWith('data:')) return;
    const dataStr = trimmed.slice(5).trim();
    if (dataStr === '[DONE]') return;

    try {
      const json = JSON.parse(dataStr) as Record<string, unknown>;
      if (flavor === 'anthropic') {
        const delta = json.delta as { type?: string; text?: string } | undefined;
        if (json.type === 'content_block_delta' && delta?.text) {
          accumulated += delta.text;
          onToken(accumulated);
        }
      } else if (flavor === 'gemini') {
        const candidates = json.candidates as
          | Array<{ content?: { parts?: Array<{ text?: string }> } }>
          | undefined;
        const text = candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          accumulated += text;
          onToken(accumulated);
        }
      } else {
        const choices = json.choices as
          | Array<{ delta?: { content?: string }; message?: { content?: string } }>
          | undefined;
        const deltaText = choices?.[0]?.delta?.content ?? choices?.[0]?.message?.content;
        if (deltaText) {
          accumulated += deltaText;
          onToken(accumulated);
        }
      }
    } catch {
      // ignore non-JSON SSE comments/heartbeats
    }
  };

  await streamHttpText(
    url,
    headers,
    body,
    (chunk) => {
      rawBuffer += chunk;
      const lines = rawBuffer.split(/\r?\n/);
      rawBuffer = lines.pop() || '';
      for (const l of lines) processLine(l);
    },
    signal,
  );

  if (rawBuffer.trim()) {
    processLine(rawBuffer);
  }

  return accumulated;
}

export function extractMcpCall(text: string): { server: string; tool: string; arguments: Record<string, unknown> } | null {
  const match = text.match(/```mcp_call\s*([\s\S]*?)```/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1].trim()) as {
      server?: string;
      tool?: string;
      arguments?: Record<string, unknown>;
    };
    if (parsed.tool) {
      return {
        server: parsed.server || '',
        tool: parsed.tool,
        arguments: parsed.arguments || {},
      };
    }
  } catch {
    return null;
  }
  return null;
}
