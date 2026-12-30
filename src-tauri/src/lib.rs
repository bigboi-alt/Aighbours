use futures_util::StreamExt;
use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};

struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn portable_pty::Child + Send + Sync>,
}

struct AppState {
    ptys: Arc<Mutex<HashMap<String, PtySession>>>,
    http: reqwest::Client,
}

#[derive(Serialize, Clone)]
struct PtyDataPayload {
    id: String,
    data: String,
}

#[derive(Serialize, Clone)]
struct PtyExitPayload {
    id: String,
}

#[derive(Serialize, Clone)]
struct AiChunkPayload {
    request_id: String,
    chunk: String,
}

#[derive(Serialize, Clone)]
struct AiDonePayload {
    request_id: String,
    status: u16,
}

#[derive(Serialize, Clone)]
struct AiErrorPayload {
    request_id: String,
    error: String,
}

#[derive(Deserialize)]
struct SpawnPtyArgs {
    id: String,
    command: String,
    args: Vec<String>,
    cwd: Option<String>,
    env: Option<HashMap<String, String>>,
    cols: u16,
    rows: u16,
}

#[tauri::command]
fn spawn_pty(app: AppHandle, state: State<'_, AppState>, args: SpawnPtyArgs) -> Result<(), String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: args.rows.max(10),
            cols: args.cols.max(20),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Failed to open PTY: {e}"))?;

    let mut cmd = CommandBuilder::new(&args.command);
    for a in &args.args {
        cmd.arg(a);
    }
    if let Some(cwd) = &args.cwd {
        if !cwd.trim().is_empty() {
            cmd.cwd(cwd);
        }
    }
    if let Some(envs) = &args.env {
        for (k, v) in envs {
            if !v.is_empty() {
                cmd.env(k, v);
            }
        }
    }

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to spawn '{}': {e}", args.command))?;
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Failed to clone PTY reader: {e}"))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Failed to take PTY writer: {e}"))?;

    {
        let mut guard = state.ptys.lock().map_err(|e| e.to_string())?;
        if let Some(mut prev) = guard.remove(&args.id) {
            let _ = prev.child.kill();
        }
        guard.insert(
            args.id.clone(),
            PtySession {
                master: pair.master,
                writer,
                child,
            },
        );
    }

    let id_clone = args.id.clone();
    let app_clone = app.clone();
    let ptys_ref = state.ptys.clone();

    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let text = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app_clone.emit(
                        "pty-data",
                        PtyDataPayload {
                            id: id_clone.clone(),
                            data: text,
                        },
                    );
                }
                Err(_) => break,
            }
        }
        if let Ok(mut guard) = ptys_ref.lock() {
            guard.remove(&id_clone);
        }
        let _ = app_clone.emit("pty-exit", PtyExitPayload { id: id_clone });
    });

    Ok(())
}

#[tauri::command]
fn write_pty(state: State<'_, AppState>, id: String, data: String) -> Result<(), String> {
    let mut guard = state.ptys.lock().map_err(|e| e.to_string())?;
    let session = guard.get_mut(&id).ok_or_else(|| "PTY session not found".to_string())?;
    session
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| format!("PTY write failed: {e}"))?;
    session.writer.flush().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn resize_pty(state: State<'_, AppState>, id: String, cols: u16, rows: u16) -> Result<(), String> {
    let guard = state.ptys.lock().map_err(|e| e.to_string())?;
    if let Some(session) = guard.get(&id) {
        session
            .master
            .resize(PtySize {
                rows: rows.max(5),
                cols: cols.max(10),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("PTY resize failed: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn kill_pty(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let mut guard = state.ptys.lock().map_err(|e| e.to_string())?;
    if let Some(mut session) = guard.remove(&id) {
        let _ = session.child.kill();
    }
    Ok(())
}

#[tauri::command]
async fn proxy_http_json(
    state: State<'_, AppState>,
    url: String,
    method: Option<String>,
    headers: Option<HashMap<String, String>>,
    body: Option<Value>,
) -> Result<Value, String> {
    let m = method.unwrap_or_else(|| "GET".to_string());
    let req_method = reqwest::Method::from_bytes(m.as_bytes()).map_err(|e| e.to_string())?;
    let mut req = state.http.request(req_method, &url);
    if let Some(hdrs) = headers {
        for (k, v) in hdrs {
            req = req.header(k, v);
        }
    }
    if let Some(b) = body {
        req = req.json(&b);
    }
    let resp = req.send().await.map_err(|e| format!("Request error: {e}"))?;
    let status = resp.status().as_u16();
    let text = resp.text().await.map_err(|e| e.to_string())?;
    let parsed: Value = serde_json::from_str(&text).unwrap_or_else(|_| json!({ "raw": text }));
    Ok(json!({ "status": status, "data": parsed }))
}

#[tauri::command]
async fn proxy_ai_stream(
    app: AppHandle,
    state: State<'_, AppState>,
    request_id: String,
    url: String,
    headers: HashMap<String, String>,
    body: Value,
) -> Result<(), String> {
    let client = state.http.clone();
    let rid = request_id.clone();

    tauri::async_runtime::spawn(async move {
        let mut req = client.post(&url);
        for (k, v) in headers {
            req = req.header(k, v);
        }
        let resp = match req.json(&body).send().await {
            Ok(r) => r,
            Err(e) => {
                let _ = app.emit(
                    "ai-error",
                    AiErrorPayload {
                        request_id: rid,
                        error: format!("Network error: {e}"),
                    },
                );
                return;
            }
        };

        let status = resp.status().as_u16();
        if !resp.status().is_success() {
            let err_text = resp.text().await.unwrap_or_default();
            let _ = app.emit(
                "ai-error",
                AiErrorPayload {
                    request_id: rid,
                    error: format!("HTTP {status}: {err_text}"),
                },
            );
            return;
        }

        let mut stream = resp.bytes_stream();
        while let Some(item) = stream.next().await {
            match item {
                Ok(bytes) => {
                    let chunk = String::from_utf8_lossy(&bytes).to_string();
                    let _ = app.emit(
                        "ai-chunk",
                        AiChunkPayload {
                            request_id: rid.clone(),
                            chunk,
                        },
                    );
                }
                Err(e) => {
                    let _ = app.emit(
                        "ai-error",
                        AiErrorPayload {
                            request_id: rid,
                            error: format!("Stream error: {e}"),
                        },
                    );
                    return;
                }
            }
        }

        let _ = app.emit(
            "ai-done",
            AiDonePayload {
                request_id: rid,
                status,
            },
        );
    });

    Ok(())
}

#[derive(Deserialize)]
struct McpRequestArgs {
    transport: String,
    command: Option<String>,
    args: Option<Vec<String>>,
    env: Option<HashMap<String, String>>,
    url: Option<String>,
    tool_name: Option<String>,
    tool_args: Option<Value>,
}

fn run_stdio_mcp(
    command: &str,
    args: &[String],
    env: &Option<HashMap<String, String>>,
    tool_name: Option<&str>,
    tool_args: Option<Value>,
) -> Result<Value, String> {
    let mut cmd = Command::new(command);
    cmd.args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(e) = env {
        for (k, v) in e {
            cmd.env(k, v);
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn MCP server '{command}': {e}"))?;

    let mut stdin = child.stdin.take().ok_or("Missing MCP stdin")?;
    let stdout = child.stdout.take().ok_or("Missing MCP stdout")?;
    let mut reader = BufReader::new(stdout);

    let init_msg = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2024-11-05",
            "capabilities": {},
            "clientInfo": { "name": "vein", "version": "0.1.0" }
        }
    });
    writeln!(stdin, "{}", init_msg).map_err(|e| e.to_string())?;
    let initialized_notif = json!({
        "jsonrpc": "2.0",
        "method": "notifications/initialized"
    });
    writeln!(stdin, "{}", initialized_notif).map_err(|e| e.to_string())?;

    let req_id = 2;
    let action_msg = if let Some(name) = tool_name {
        json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "method": "tools/call",
            "params": { "name": name, "arguments": tool_args.unwrap_or_else(|| json!({})) }
        })
    } else {
        json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "method": "tools/list",
            "params": {}
        })
    };
    writeln!(stdin, "{}", action_msg).map_err(|e| e.to_string())?;
    stdin.flush().map_err(|e| e.to_string())?;

    let mut line = String::new();
    let mut target_resp: Option<Value> = None;
    for _ in 0..32 {
        line.clear();
        let n = reader.read_line(&mut line).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Ok(val) = serde_json::from_str::<Value>(trimmed) {
            if val.get("id").and_then(|v| v.as_i64()) == Some(req_id) {
                target_resp = Some(val);
                break;
            }
        }
    }

    let _ = child.kill();
    target_resp.ok_or_else(|| "MCP server closed before responding".to_string())
}

#[tauri::command]
async fn mcp_execute(state: State<'_, AppState>, args: McpRequestArgs) -> Result<Value, String> {
    if args.transport == "stdio" {
        let cmd = args.command.ok_or("Missing MCP command")?;
        let cmd_args = args.args.unwrap_or_default();
        let env = args.env;
        let tname = args.tool_name;
        let targs = args.tool_args;
        tokio::task::spawn_blocking(move || {
            run_stdio_mcp(&cmd, &cmd_args, &env, tname.as_deref(), targs)
        })
        .await
        .map_err(|e| e.to_string())?
    } else {
        let url = args.url.ok_or("Missing MCP URL")?;
        let payload = if let Some(name) = args.tool_name {
            json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": { "name": name, "arguments": args.tool_args.unwrap_or_else(|| json!({})) }
            })
        } else {
            json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/list",
                "params": {}
            })
        };
        let resp = state
            .http
            .post(&url)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("MCP HTTP error: {e}"))?;
        let val: Value = resp.json().await.map_err(|e| e.to_string())?;
        Ok(val)
    }
}

#[tauri::command]
fn list_folder_entries(path: String) -> Result<Vec<String>, String> {
    let entries = std::fs::read_dir(&path).map_err(|e| format!("Cannot read folder: {e}"))?;
    let mut out = Vec::new();
    for entry in entries.flatten().take(120) {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == "node_modules" || name == "target" {
            continue;
        }
        let suffix = if entry.path().is_dir() { "/" } else { "" };
        out.push(format!("{name}{suffix}"));
    }
    out.sort();
    Ok(out)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState {
        ptys: Arc::new(Mutex::new(HashMap::new())),
        http: reqwest::Client::new(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            spawn_pty,
            write_pty,
            resize_pty,
            kill_pty,
            proxy_http_json,
            proxy_ai_stream,
            mcp_execute,
            list_folder_entries
        ])
        .run(tauri::generate_context!())
        .expect("error while running VEIN");
}
