//! REST API server for external AI control of FluxSlate.
//! Runs on port 18425. Every route bridges to the LIVE frontend workspace store
//! (app/src/api/workspaceBridge.ts -> app/src/store/workspaceSlice.ts) via the
//! api-request event -> query_frontend("<action>", params) path. Action strings
//! and params here MUST match workspaceBridge.ts exactly so every route works
//! end-to-end against the real app.

use axum::{
    extract::{DefaultBodyLimit, Json, Path, Request, State},
    http::{HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::IntoResponse,
    routing::{get, post},
    Router,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::{oneshot, Mutex, RwLock};
use tower_http::cors::CorsLayer;

// ─── Per-session auth token ─────────────────────────────────────
static API_TOKEN: std::sync::OnceLock<String> = std::sync::OnceLock::new();

fn get_or_init_token() -> Result<&'static str, String> {
    if let Some(token) = API_TOKEN.get() { return Ok(token); }
    let token = generate_token_with(|bytes| getrandom::getrandom(bytes).map_err(|e| e.to_string()))?;
    let _ = API_TOKEN.set(token);
    API_TOKEN.get().map(String::as_str).ok_or_else(|| "Failed to initialize API token".into())
}

fn generate_token_with(mut fill: impl FnMut(&mut [u8]) -> Result<(), String>) -> Result<String, String> {
    let mut bytes = [0u8; 32];
    fill(&mut bytes).map_err(|e| format!("Failed to generate API token: {}", e))?;
    Ok(bytes.iter().map(|b| format!("{:02x}", b)).collect::<String>())
}

async fn bind_api_listener_with(port: u16, fill: impl FnMut(&mut [u8]) -> Result<(), String>) -> Result<tokio::net::TcpListener, String> {
    let token = generate_token_with(fill)?;
    let _ = API_TOKEN.set(token);
    tokio::net::TcpListener::bind(format!("127.0.0.1:{}", port))
        .await
        .map_err(|e| format!("Failed to bind port {}: {}", port, e))
}

#[tauri::command]
pub async fn get_api_token() -> Result<String, String> {
    Ok(get_or_init_token()?.to_string())
}

async fn auth_middleware(req: Request, next: Next) -> impl IntoResponse {
    let path = req.uri().path().to_string();
    if path == "/" || path == "/api" || path == "/api/health" {
        return next.run(req).await;
    }
    let token = match get_or_init_token() {
        Ok(token) => token,
        Err(_) => return (StatusCode::INTERNAL_SERVER_ERROR, "API token unavailable").into_response(),
    };
    match req.headers().get("x-api-token") {
        Some(val) if constant_time_eq(val.as_bytes(), token.as_bytes()) => next.run(req).await,
        _ => (StatusCode::UNAUTHORIZED, "Missing or invalid X-Api-Token header").into_response(),
    }
}

/// Constant-time byte comparison to avoid leaking the token via timing.
/// The token length is fixed (64 hex chars) and not secret, so a length
/// mismatch can short-circuit; the equal-length path uses subtle's ct_eq.
fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    use subtle::ConstantTimeEq;
    if a.len() != b.len() {
        return false;
    }
    a.ct_eq(b).into()
}

// ─── Shared State ────────────────────────────────────────────────

type PendingRequests = Arc<Mutex<HashMap<String, oneshot::Sender<serde_json::Value>>>>;

#[derive(Clone)]
pub struct ApiState {
    pub app: AppHandle,
    pub pending: PendingRequests,
}

#[derive(Serialize)]
pub struct ApiResponse {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl ApiResponse {
    fn success(data: serde_json::Value) -> Self {
        Self { ok: true, data: Some(data), error: None }
    }
    fn error(msg: impl Into<String>) -> Self {
        Self { ok: false, data: None, error: Some(msg.into()) }
    }
}

#[derive(Serialize, Clone)]
pub struct FrontendRequest {
    pub request_id: String,
    pub action: String,
    pub params: serde_json::Value,
}

pub struct ApiPendingState(pub PendingRequests);

// ─── Server lifecycle ────────────────────────────────────────────

static API_SERVER: std::sync::OnceLock<RwLock<Option<tokio::task::JoinHandle<()>>>> =
    std::sync::OnceLock::new();

fn server_lock() -> &'static RwLock<Option<tokio::task::JoinHandle<()>>> {
    API_SERVER.get_or_init(|| RwLock::new(None))
}

#[tauri::command]
pub async fn api_start(port: Option<u16>, app: AppHandle) -> Result<String, String> {
    let port = port.unwrap_or(18425);
    {
        let guard = server_lock().read().await;
        if guard.is_some() { return Err("API server already running".into()); }
    }

    let pending: PendingRequests = Arc::new(Mutex::new(HashMap::new()));
    let state = ApiState { app: app.clone(), pending: pending.clone() };
    app.manage(ApiPendingState(pending));

    let router = build_router(state);
    let listener = bind_api_listener_with(port, |bytes| getrandom::getrandom(bytes).map_err(|e| e.to_string())).await?;

    let handle = tokio::spawn(async move {
        let _ = axum::serve(listener, router).await;
    });

    { let mut guard = server_lock().write().await; *guard = Some(handle); }
    let _ = app.emit("api-server-status", serde_json::json!({"running": true, "port": port}));
    // The token is NOT written to disk. The in-process frontend obtains it via the
    // get_api_token IPC command; external callers must be handed it deliberately.
    Ok(format!("API server running on http://127.0.0.1:{}", port))
}

#[tauri::command]
pub async fn api_stop(app: AppHandle) -> Result<String, String> {
    let mut guard = server_lock().write().await;
    if let Some(handle) = guard.take() {
        handle.abort();
        let _ = app.emit("api-server-status", serde_json::json!({"running": false}));
        Ok("API server stopped".into())
    } else { Err("API server not running".into()) }
}

#[tauri::command]
pub async fn api_status() -> Result<serde_json::Value, String> {
    let guard = server_lock().read().await;
    Ok(serde_json::json!({"running": guard.is_some(), "port": 18425}))
}

#[tauri::command]
pub async fn api_respond(
    request_id: String,
    result: serde_json::Value,
    state: tauri::State<'_, ApiPendingState>,
) -> Result<(), String> {
    let mut pending = state.0.lock().await;
    if let Some(tx) = pending.remove(&request_id) { let _ = tx.send(result); }
    Ok(())
}

// ─── Frontend bridge ─────────────────────────────────────────────

async fn query_frontend(state: &ApiState, action: &str, params: serde_json::Value) -> Result<serde_json::Value, String> {
    let request_id = format!("api-{:x}-{:x}",
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs(),
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().subsec_nanos());
    let (tx, rx) = oneshot::channel();
    { let mut pending = state.pending.lock().await; pending.insert(request_id.clone(), tx); }

    state.app.emit("api-request", FrontendRequest {
        request_id: request_id.clone(), action: action.to_string(), params,
    }).map_err(|e| format!("Failed to emit: {}", e))?;

    match tokio::time::timeout(std::time::Duration::from_secs(10), rx).await {
        Ok(Ok(result)) => Ok(result),
        Ok(Err(_)) => Err("Frontend response channel closed".into()),
        Err(_) => {
            let mut pending = state.pending.lock().await;
            pending.remove(&request_id);
            Err("Timeout waiting for frontend".into())
        }
    }
}

/// Dispatch helper: query the live workspace bridge and shape the HTTP response.
/// `created` controls 200 vs 201 on success.
async fn dispatch(state: &ApiState, action: &str, params: serde_json::Value, created: bool) -> (StatusCode, Json<ApiResponse>) {
    match query_frontend(state, action, params).await {
        Ok(d) => (
            if created { StatusCode::CREATED } else { StatusCode::OK },
            Json(ApiResponse::success(d)),
        ),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(ApiResponse::error(e))),
    }
}

// ─── Router ──────────────────────────────────────────────────────
//
// Only routes that map 1:1 to a live workspaceBridge.ts action are exposed. The
// legacy tab-model / panel-toggle / encryption / export routes (which targeted
// the dead appStore bridge and returned "Unknown action") were removed.

fn build_router(state: ApiState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin([
            "http://localhost:1423".parse::<HeaderValue>().unwrap(),
            "http://tauri.localhost".parse::<HeaderValue>().unwrap(),
            "https://tauri.localhost".parse::<HeaderValue>().unwrap(),
        ])
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers(tower_http::cors::Any);

    Router::new()
        .route("/", get(health))
        .route("/api", get(list_endpoints))
        .route("/api/health", get(health))
        // Workspace + tree
        .route("/api/state", get(get_state))
        .route("/api/tree", get(get_tree))
        .route("/api/tree/refresh", post(refresh_tree))
        .route("/api/workspace/open", post(open_workspace))
        // Files
        .route("/api/files/open", post(open_file))
        .route("/api/files", post(create_file))
        .route("/api/notes", post(create_note))
        .route("/api/folders", post(create_folder))
        .route("/api/save", post(save_active))
        .route("/api/save-all", post(save_all))
        // Entries (tree paths)
        .route("/api/entries/rename", post(rename_entry))
        .route("/api/entries/move", post(move_entry))
        .route("/api/entries/delete", post(delete_entry))
        // Tabs
        .route("/api/content", get(get_active_content))
        .route("/api/tabs/{id}/content", get(get_tab_content).post(set_content))
        .route("/api/tabs/{id}/caret", post(set_caret))
        .route("/api/tabs/{id}/outline", post(set_outline))
        .route("/api/tabs/{id}/activate", post(set_active_tab))
        .route("/api/tabs/{id}/close", post(close_tab))
        // UI state
        .route("/api/ui/find-replace", post(set_find_replace_open))
        .route("/api/ui/quick-open", post(set_quick_open_open))
        .route("/api/ui/quick-open/query", post(set_quick_open_query))
        // Generic passthrough to any live workspace action
        .route("/api/action", post(generic_action))
        .layer(middleware::from_fn(auth_middleware))
        .layer(DefaultBodyLimit::max(2 * 1024 * 1024))
        .layer(cors)
        .with_state(state)
}

// ─── Health + self-listing ───────────────────────────────────────

async fn health() -> impl IntoResponse {
    Json(serde_json::json!({"service": "FluxSlate API", "version": "2.0.0", "status": "running"}))
}

async fn list_endpoints() -> impl IntoResponse {
    Json(serde_json::json!({
        "endpoints": [
            {"method": "GET",  "path": "/api/state", "action": "getState", "description": "Workspace + tabs summary"},
            {"method": "GET",  "path": "/api/tree", "action": "getTree", "description": "Workspace file tree"},
            {"method": "POST", "path": "/api/tree/refresh", "action": "refreshTree", "description": "Re-read the tree from disk"},
            {"method": "POST", "path": "/api/workspace/open", "action": "openWorkspace", "description": "Open a workspace folder", "body": {"path": "string"}},
            {"method": "POST", "path": "/api/files/open", "action": "openFile", "description": "Open a file into a tab", "body": {"path": "string"}},
            {"method": "POST", "path": "/api/files", "action": "createFile", "description": "Create a file", "body": {"parentPath": "string", "name": "string", "template": "string?"}},
            {"method": "POST", "path": "/api/notes", "action": "createNote", "description": "Create a new untitled note"},
            {"method": "POST", "path": "/api/folders", "action": "createFolder", "description": "Create a folder", "body": {"parentPath": "string", "name": "string"}},
            {"method": "POST", "path": "/api/save", "action": "saveActive", "description": "Save the active tab"},
            {"method": "POST", "path": "/api/save-all", "action": "saveAll", "description": "Save all dirty tabs"},
            {"method": "POST", "path": "/api/entries/rename", "action": "rename", "description": "Rename a tree entry", "body": {"path": "string", "nextName": "string"}},
            {"method": "POST", "path": "/api/entries/move", "action": "move", "description": "Move a tree entry", "body": {"sourcePath": "string", "targetDirectoryPath": "string"}},
            {"method": "POST", "path": "/api/entries/delete", "action": "delete", "description": "Delete a tree entry", "body": {"path": "string"}},
            {"method": "GET",  "path": "/api/content", "action": "getContent", "description": "Active tab content"},
            {"method": "GET",  "path": "/api/tabs/:id/content", "action": "getContent", "description": "Content of a specific tab"},
            {"method": "POST", "path": "/api/tabs/:id/content", "action": "setContent", "description": "Replace a tab's content", "body": {"content": "string"}},
            {"method": "POST", "path": "/api/tabs/:id/caret", "action": "setCaret", "description": "Set a tab's caret position", "body": {"position": "number"}},
            {"method": "POST", "path": "/api/tabs/:id/outline", "action": "setOutline", "description": "Set a tab's outline", "body": {"outline": "array"}},
            {"method": "POST", "path": "/api/tabs/:id/activate", "action": "setActiveTab", "description": "Activate a tab"},
            {"method": "POST", "path": "/api/tabs/:id/close", "action": "closeTab", "description": "Close a tab"},
            {"method": "POST", "path": "/api/ui/find-replace", "action": "setFindReplaceOpen", "description": "Open/close find-replace", "body": {"open": "boolean"}},
            {"method": "POST", "path": "/api/ui/quick-open", "action": "setQuickOpenOpen", "description": "Open/close quick-open", "body": {"open": "boolean"}},
            {"method": "POST", "path": "/api/ui/quick-open/query", "action": "setQuickOpenQuery", "description": "Set quick-open query", "body": {"query": "string"}},
            {"method": "POST", "path": "/api/action", "action": "<any>", "description": "Invoke any live workspace action", "body": {"action": "string", "params": "object?"}}
        ]
    }))
}

// ─── Request bodies ──────────────────────────────────────────────

#[derive(Deserialize)]
struct PathBody { path: String }

#[derive(Deserialize)]
struct CreateFileBody {
    #[serde(rename = "parentPath")]
    parent_path: String,
    name: String,
    #[serde(default)]
    template: Option<String>,
}

#[derive(Deserialize)]
struct CreateFolderBody {
    #[serde(rename = "parentPath")]
    parent_path: String,
    name: String,
}

#[derive(Deserialize)]
struct ContentBody { content: String }

#[derive(Deserialize)]
struct CaretBody { position: i64 }

#[derive(Deserialize)]
struct OutlineBody { #[serde(default)] outline: serde_json::Value }

#[derive(Deserialize)]
struct RenameBody {
    path: String,
    #[serde(rename = "nextName")]
    next_name: String,
}

#[derive(Deserialize)]
struct MoveBody {
    #[serde(rename = "sourcePath")]
    source_path: String,
    #[serde(rename = "targetDirectoryPath")]
    target_directory_path: String,
}

#[derive(Deserialize)]
struct OpenBody { #[serde(default)] open: bool }

#[derive(Deserialize)]
struct QueryBody { #[serde(default)] query: String }

#[derive(Deserialize)]
struct ActionRequest { action: String, #[serde(default)] params: serde_json::Value }

// ─── Handlers (one per live workspaceBridge.ts action) ───────────

async fn get_state(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "getState", serde_json::json!({}), false).await
}

async fn get_tree(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "getTree", serde_json::json!({}), false).await
}

async fn refresh_tree(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "refreshTree", serde_json::json!({}), false).await
}

async fn open_workspace(State(state): State<ApiState>, Json(req): Json<PathBody>) -> impl IntoResponse {
    dispatch(&state, "openWorkspace", serde_json::json!({"path": req.path}), false).await
}

async fn open_file(State(state): State<ApiState>, Json(req): Json<PathBody>) -> impl IntoResponse {
    dispatch(&state, "openFile", serde_json::json!({"path": req.path}), false).await
}

async fn create_file(State(state): State<ApiState>, Json(req): Json<CreateFileBody>) -> impl IntoResponse {
    dispatch(
        &state,
        "createFile",
        serde_json::json!({"parentPath": req.parent_path, "name": req.name, "template": req.template}),
        true,
    )
    .await
}

async fn create_note(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "createNote", serde_json::json!({}), true).await
}

async fn create_folder(State(state): State<ApiState>, Json(req): Json<CreateFolderBody>) -> impl IntoResponse {
    dispatch(
        &state,
        "createFolder",
        serde_json::json!({"parentPath": req.parent_path, "name": req.name}),
        true,
    )
    .await
}

async fn save_active(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "saveActive", serde_json::json!({}), false).await
}

async fn save_all(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "saveAll", serde_json::json!({}), false).await
}

async fn rename_entry(State(state): State<ApiState>, Json(req): Json<RenameBody>) -> impl IntoResponse {
    dispatch(&state, "rename", serde_json::json!({"path": req.path, "nextName": req.next_name}), false).await
}

async fn move_entry(State(state): State<ApiState>, Json(req): Json<MoveBody>) -> impl IntoResponse {
    dispatch(
        &state,
        "move",
        serde_json::json!({"sourcePath": req.source_path, "targetDirectoryPath": req.target_directory_path}),
        false,
    )
    .await
}

async fn delete_entry(State(state): State<ApiState>, Json(req): Json<PathBody>) -> impl IntoResponse {
    dispatch(&state, "delete", serde_json::json!({"path": req.path}), false).await
}

async fn get_active_content(State(state): State<ApiState>) -> impl IntoResponse {
    dispatch(&state, "getContent", serde_json::json!({}), false).await
}

async fn get_tab_content(State(state): State<ApiState>, Path(id): Path<String>) -> impl IntoResponse {
    dispatch(&state, "getContent", serde_json::json!({"tabId": id}), false).await
}

async fn set_content(State(state): State<ApiState>, Path(id): Path<String>, Json(req): Json<ContentBody>) -> impl IntoResponse {
    dispatch(&state, "setContent", serde_json::json!({"tabId": id, "content": req.content}), false).await
}

async fn set_caret(State(state): State<ApiState>, Path(id): Path<String>, Json(req): Json<CaretBody>) -> impl IntoResponse {
    dispatch(&state, "setCaret", serde_json::json!({"tabId": id, "position": req.position}), false).await
}

async fn set_outline(State(state): State<ApiState>, Path(id): Path<String>, Json(req): Json<OutlineBody>) -> impl IntoResponse {
    dispatch(&state, "setOutline", serde_json::json!({"tabId": id, "outline": req.outline}), false).await
}

async fn set_active_tab(State(state): State<ApiState>, Path(id): Path<String>) -> impl IntoResponse {
    dispatch(&state, "setActiveTab", serde_json::json!({"tabId": id}), false).await
}

async fn close_tab(State(state): State<ApiState>, Path(id): Path<String>) -> impl IntoResponse {
    dispatch(&state, "closeTab", serde_json::json!({"tabId": id}), false).await
}

async fn set_find_replace_open(State(state): State<ApiState>, Json(req): Json<OpenBody>) -> impl IntoResponse {
    dispatch(&state, "setFindReplaceOpen", serde_json::json!({"open": req.open}), false).await
}

async fn set_quick_open_open(State(state): State<ApiState>, Json(req): Json<OpenBody>) -> impl IntoResponse {
    dispatch(&state, "setQuickOpenOpen", serde_json::json!({"open": req.open}), false).await
}

async fn set_quick_open_query(State(state): State<ApiState>, Json(req): Json<QueryBody>) -> impl IntoResponse {
    dispatch(&state, "setQuickOpenQuery", serde_json::json!({"query": req.query}), false).await
}

async fn generic_action(State(state): State<ApiState>, Json(req): Json<ActionRequest>) -> impl IntoResponse {
    dispatch(&state, &req.action, req.params, false).await
}

#[cfg(test)]
mod tests {
    use super::bind_api_listener_with;

    #[test]
    fn api_start_fails_without_csprng() {
        let runtime = tokio::runtime::Runtime::new().unwrap();
        runtime.block_on(async {
            let reservation = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let port = reservation.local_addr().unwrap().port();
            drop(reservation);

            let result = bind_api_listener_with(port, |_| Err("injected RNG failure".into())).await;
            assert!(result.is_err());

            let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{}", port)).await;
            assert!(listener.is_ok(), "api_start must not bind after RNG failure");
        });
    }
}
