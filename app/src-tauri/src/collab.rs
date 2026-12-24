/// FluxSlate real-time collaboration server.
///
/// Implements the y-websocket wire protocol so TipTap + Yjs clients can
/// connect and sync documents with CRDT-level conflict resolution.
///
/// Protocol: every message is a binary frame. The first byte is the message
/// type (sync step 1 = 0, sync step 2 / update = 1, awareness = 3).
/// Rooms are keyed by document ID in the URL path.

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Query, State,
    },
    http::{HeaderMap, HeaderValue, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use std::{
    collections::HashMap,
    net::SocketAddr,
    sync::{Arc, OnceLock},
};
use tokio::sync::{broadcast, Mutex};
use tower_http::cors::CorsLayer;

const COLLAB_PORT: u16 = 18436;
/// Maximum number of concurrent collaboration rooms. Past this, new rooms are
/// refused to bound memory against a malicious loopback client opening many rooms.
const MAX_ROOMS: usize = 256;
/// Maximum size of a single inbound binary frame (2 MiB), mirroring the REST body cap.
const MAX_FRAME_BYTES: usize = 2 * 1024 * 1024;

/// Origins permitted to open a collaboration WebSocket. The collab server is
/// loopback-only, but validating Origin blocks a malicious web page (loaded in a
/// normal browser on the same machine) from driving CRDT traffic.
fn origin_allowed(headers: &HeaderMap) -> bool {
    match headers.get("origin") {
        None => true, // Native (non-browser) clients may omit Origin.
        Some(value) => matches!(
            value.to_str().unwrap_or(""),
            "tauri://localhost"
                | "https://tauri.localhost"
                | "http://tauri.localhost"
                | "http://localhost:1423"
        ),
    }
}

/// Shared state: map from room_id → broadcast channel for raw binary frames
type Rooms = Arc<Mutex<HashMap<String, broadcast::Sender<Vec<u8>>>>>;
static COLLAB_TOKEN: OnceLock<Result<String, String>> = OnceLock::new();

/// Return the per-process collaboration credential to the trusted renderer.
#[tauri::command]
pub fn collab_token() -> Result<String, String> {
    COLLAB_TOKEN.get_or_init(generate_token).clone()
}

fn generate_token() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::getrandom(&mut bytes).map_err(|error| format!("Failed to generate collaboration token: {error}"))?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

#[cfg(test)]
mod tests {
    use super::{collab_token, generate_token};

    #[test]
    fn token_is_64_hex_chars_and_stable_for_process() {
        let token = generate_token().expect("secure token generation should succeed");
        assert_eq!(token.len(), 64);
        assert!(token.chars().all(|character| character.is_ascii_hexdigit()));
        assert_eq!(collab_token().unwrap(), collab_token().unwrap());
    }
}

#[derive(Clone)]
struct CollabState {
    rooms: Rooms,
}

pub async fn start_collab_server() {
    let state = CollabState {
        rooms: Arc::new(Mutex::new(HashMap::new())),
    };

    let cors = CorsLayer::new()
        .allow_origin([
            "http://localhost:1423".parse::<HeaderValue>().unwrap(),
            "tauri://localhost".parse::<HeaderValue>().unwrap(),
            "https://tauri.localhost".parse::<HeaderValue>().unwrap(),
            "http://tauri.localhost".parse::<HeaderValue>().unwrap(),
        ])
        .allow_methods([Method::GET]);

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/{room_id}", get(ws_handler))
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], COLLAB_PORT));
    let listener = match tokio::net::TcpListener::bind(addr).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("[collab] Failed to bind port {}: {}", COLLAB_PORT, e);
            return;
        }
    };

    eprintln!("[collab] Listening on ws://127.0.0.1:{}", COLLAB_PORT);
    axum::serve(listener, app).await.unwrap_or_else(|e| {
        eprintln!("[collab] Server error: {}", e);
    });
}

async fn health_handler() -> &'static str {
    "ok"
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    Path(room_id): Path<String>,
    Query(query): Query<HashMap<String, String>>,
    headers: HeaderMap,
    State(state): State<CollabState>,
) -> Response {
    let expected_token = match collab_token() {
        Ok(token) => token,
        Err(error) => return (StatusCode::INTERNAL_SERVER_ERROR, error).into_response(),
    };
    if query.get("token").map(String::as_str) != Some(expected_token.as_str()) {
        return (StatusCode::UNAUTHORIZED, "Invalid collaboration token").into_response();
    }
    if !origin_allowed(&headers) {
        return (StatusCode::FORBIDDEN, "Origin not allowed").into_response();
    }
    ws.on_upgrade(move |socket| handle_socket(socket, room_id, state))
}

async fn handle_socket(mut socket: WebSocket, room_id: String, state: CollabState) {
    // Get or create room broadcast channel, enforcing the concurrent-room cap.
    let channel = {
        let mut rooms = state.rooms.lock().await;
        if let Some(tx) = rooms.get(&room_id) {
            Some(tx.clone())
        } else if rooms.len() >= MAX_ROOMS {
            None
        } else {
            let (tx, _) = broadcast::channel(256);
            rooms.insert(room_id.clone(), tx.clone());
            Some(tx)
        }
    };
    let tx = match channel {
        Some(tx) => tx,
        None => {
            // Room cap reached; close the socket cleanly.
            let _ = socket.send(Message::Close(None)).await;
            return;
        }
    };
    let mut rx = tx.subscribe();

    // Pump messages between this socket and the room broadcast
    loop {
        tokio::select! {
            // Incoming from this client → forward to all others
            msg = socket.recv() => {
                match msg {
                    Some(Ok(Message::Binary(data))) => {
                        // Drop oversized frames instead of broadcasting them.
                        if data.len() > MAX_FRAME_BYTES {
                            break;
                        }
                        // Broadcast to all other subscribers (ignore send errors if no listeners)
                        let _ = tx.send(data.to_vec());
                    }
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Err(_)) => break,
                    _ => {}
                }
            }
            // Incoming from other clients in the room → forward to this socket
            bcast = rx.recv() => {
                match bcast {
                    Ok(data) => {
                        if socket.send(Message::Binary(data.into())).await.is_err() {
                            break;
                        }
                    }
                    Err(broadcast::error::RecvError::Lagged(_)) => { /* skip old messages */ }
                    Err(broadcast::error::RecvError::Closed) => break,
                }
            }
        }
    }

    // Clean up empty rooms
    let mut rooms = state.rooms.lock().await;
    if let Some(room_tx) = rooms.get(&room_id) {
        if room_tx.receiver_count() == 0 {
            rooms.remove(&room_id);
        }
    }
}
