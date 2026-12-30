# VEIN — Minimal Multi-Agent Terminal & AI Workspace

Local-first, zero-cloud, 100% free multi-agent workspace combining:

- **Workspace Launcher**: Start with no folder (Scratchpad), a single folder, or multiple attached folders.
- **Top Role Bar**: View all summoned agents, rename agents inline, edit roles inline, and pin up to 3 agents side-by-side.
- **Cross-Agent Peer Context Bus**: Agents see what sibling agents and OpenCode are doing, with one-click handoffs.
- **Embedded CLI Agents ("OpenCode in VEIN")**: Real interactive PTY terminal (`portable-pty` in Tauri, `@lydell/node-pty` in local companion mode) for `opencode`, `claude`, `codex`, `gemini`, or shell.
- **BYOK + Local Models**: Stream from OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, Ollama, LM Studio, or custom OpenAI-compatible servers.
- **Settings**:
  - **Skills**: Markdown skill editor + `.md` import/export.
  - **Profile & Keys**: Local API keys vault + AES-256-GCM encrypted portable bundle transport.
  - **Styles**: 6 themes (`Monochrome Glass`, `Editorial Paper & Ink`, `Stark Noir & Crimson`, `Bloodline Editorial`, `Porcelain & Cobalt`, `Phosphor OLED`) plus roundness, border weight, density, and custom accent.
  - **MCPs**: Connect stdio or HTTP MCP servers and inspect/invoke tools.
  - **AI & Agents**: Global instructions, model parameters, and reusable personas.

## Run Locally Right Now (Windows/macOS/Linux)

```bash
npm install
npm run app
```

`npm run app` starts the lightweight local PTY/AI/MCP bridge plus the Vite UI and opens a clean standalone app window.

## Build Native Tauri Desktop Packages

When pushed to GitHub, `.github/workflows/release.yml` automatically builds Windows, macOS, and Linux Tauri binaries via `tauri-apps/tauri-action` on `v*` tags (or manual `workflow_dispatch`).

To build Tauri locally on Windows, install Visual Studio C++ Build Tools + Windows SDK, then run:

```bash
npm run tauri dev
npm run tauri build
```
