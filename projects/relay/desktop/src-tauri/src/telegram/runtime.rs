//! One process-wide TDLib actor.
//!
//! The actor owns the dynamic library, all client IDs, and the only td_receive loop.
//! Tauri commands communicate through a bounded command queue; ordered TDLib updates
//! are emitted through a separately bounded event queue.

use super::{
    authorization::{authorization_state_from_update, TelegramAuthorizationState},
    tdjson::TdJsonClient,
};
use serde_json::{json, Value};
use std::{
    collections::{HashSet, VecDeque},
    convert::TryFrom,
    path::{Path, PathBuf},
    sync::mpsc::{
        self, Receiver, SyncSender, TryRecvError, TrySendError,
    },
    thread::{self, JoinHandle},
    time::Duration,
};

const COMMAND_QUEUE_CAPACITY: usize = 64;
const EVENT_QUEUE_CAPACITY: usize = 128;
const RECEIVE_POLL_INTERVAL: Duration = Duration::from_millis(40);
const PENDING_EVENT_RETRY_INTERVAL: Duration = Duration::from_millis(4);

enum Command {
    CreateClient {
        reply: SyncSender<Result<i32, String>>,
    },
    SendJson {
        client_id: i32,
        request: Value,
        reply: SyncSender<Result<(), String>>,
    },
    Shutdown {
        reply: SyncSender<Result<(), String>>,
    },
}

#[derive(Debug, PartialEq)]
pub enum TelegramRuntimeEvent {
    Update {
        client_id: i32,
        payload: Value,
    },
    UnroutedUpdate {
        payload: Value,
    },
    RuntimeError {
        message: String,
    },
}

struct ShutdownState {
    remaining_clients: HashSet<i32>,
    reply: Option<SyncSender<Result<(), String>>>,
    error: Option<String>,
}

/// Handle to a running TDLib actor. This type owns the worker and shuts it down on drop.
pub struct TelegramRuntime {
    commands: SyncSender<Command>,
    events: Receiver<TelegramRuntimeEvent>,
    worker: Option<JoinHandle<()>>,
}

impl TelegramRuntime {
    /// Start TDLib from the application-controlled resource directory.
    ///
    /// The library is loaded on the worker thread. A missing or invalid runtime fails
    /// startup before a handle is returned.
    pub fn start(resource_dir: impl AsRef<Path>) -> Result<Self, String> {
        let library_path = super::tdjson::runtime_library_path(resource_dir.as_ref());
        Self::start_with_library_path(library_path)
    }

    /// Start TDLib from an exact path. This is useful for packaged resources and tests.
    pub fn start_with_library_path(path: impl Into<PathBuf>) -> Result<Self, String> {
        let library_path = path.into();
        let (command_tx, command_rx) = mpsc::sync_channel(COMMAND_QUEUE_CAPACITY);
        let (event_tx, event_rx) = mpsc::sync_channel(EVENT_QUEUE_CAPACITY);
        let (ready_tx, ready_rx) = mpsc::sync_channel(1);

        let worker = thread::Builder::new()
            .name("relay-tdlib-actor".into())
            .spawn(move || {
                let mut tdlib = match TdJsonClient::load(&library_path) {
                    Ok(tdlib) => tdlib,
                    Err(error) => {
                        let _ = ready_tx.send(Err(error));
                        return;
                    }
                };

                if ready_tx.send(Ok(())).is_err() {
                    return;
                }

                run_actor(&mut tdlib, command_rx, event_tx);
            })
            .map_err(|error| format!("Could not start the TDLib actor thread: {error}"))?;

        match ready_rx.recv() {
            Ok(Ok(())) => Ok(Self {
                commands: command_tx,
                events: event_rx,
                worker: Some(worker),
            }),
            Ok(Err(error)) => {
                let _ = worker.join();
                Err(error)
            }
            Err(error) => {
                let _ = worker.join();
                Err(format!("TDLib actor exited during startup: {error}"))
            }
        }
    }

    /// Allocate a distinct TDLib client ID for one RELAY account.
    pub fn create_client(&self) -> Result<i32, String> {
        let (reply_tx, reply_rx) = mpsc::sync_channel(1);
        self.commands
            .send(Command::CreateClient { reply: reply_tx })
            .map_err(|_| "TDLib actor is not running.".to_string())?;

        reply_rx
            .recv()
            .map_err(|_| "TDLib actor stopped before creating a client.".to_string())?
    }

    /// Queue a JSON request for a client. Add @extra when the response needs correlation.
    pub fn send_json(&self, client_id: i32, request: Value) -> Result<(), String> {
        let (reply_tx, reply_rx) = mpsc::sync_channel(1);
        self.commands
            .send(Command::SendJson {
                client_id,
                request,
                reply: reply_tx,
            })
            .map_err(|_| "TDLib actor is not running.".to_string())?;

        reply_rx
            .recv()
            .map_err(|_| "TDLib actor stopped before accepting the request.".to_string())?
    }

    /// Read the next ordered update or actor error without blocking the UI thread.
    pub fn try_recv_event(&self) -> Result<Option<TelegramRuntimeEvent>, String> {
        match self.events.try_recv() {
            Ok(event) => Ok(Some(event)),
            Err(TryRecvError::Empty) => Ok(None),
            Err(TryRecvError::Disconnected) => {
                Err("TDLib actor event channel has closed.".into())
            }
        }
    }

    /// Close all active TDLib clients and wait for their authorizationStateClosed updates.
    pub fn shutdown(mut self) -> Result<(), String> {
        self.stop_worker()
    }

    fn stop_worker(&mut self) -> Result<(), String> {
        let Some(worker) = self.worker.take() else {
            return Ok(());
        };

        let (reply_tx, reply_rx) = mpsc::sync_channel(1);
        let send_result = self.commands.send(Command::Shutdown { reply: reply_tx });

        let result = if send_result.is_ok() {
            loop {
                match reply_rx.recv_timeout(Duration::from_millis(20)) {
                    Ok(result) => break result,
                    Err(mpsc::RecvTimeoutError::Timeout) => {
                        // The event queue is bounded. Drain it while awaiting close updates
                        // so shutdown cannot deadlock behind an unread UI event backlog.
                        while self.events.try_recv().is_ok() {}
                    }
                    Err(mpsc::RecvTimeoutError::Disconnected) => {
                        break Err("TDLib actor stopped before shutdown completed.".into());
                    }
                }
            }
        } else {
            Err("TDLib actor stopped before shutdown could be requested.".into())
        };

        let join_result = worker
            .join()
            .map_err(|_| "TDLib actor thread terminated unexpectedly.".to_string());

        match (result, join_result) {
            (Err(error), _) => Err(error),
            (Ok(()), Err(error)) => Err(error),
            (Ok(()), Ok(())) => Ok(()),
        }
    }
}

impl Drop for TelegramRuntime {
    fn drop(&mut self) {
        let _ = self.stop_worker();
    }
}

fn client_id_from_update(update: &Value) -> Option<i32> {
    let raw = update.get("@client_id")?.as_i64()?;
    i32::try_from(raw).ok()
}

fn is_authorization_closed(update: &Value) -> bool {
    authorization_state_from_update(update) == Some(TelegramAuthorizationState::Closed)
}

fn route_update(update: Value) -> TelegramRuntimeEvent {
    match client_id_from_update(&update) {
        Some(client_id) => TelegramRuntimeEvent::Update {
            client_id,
            payload: update,
        },
        None => TelegramRuntimeEvent::UnroutedUpdate { payload: update },
    }
}

fn begin_shutdown(
    tdlib: &mut TdJsonClient,
    clients: &HashSet<i32>,
    reply: Option<SyncSender<Result<(), String>>>,
) -> ShutdownState {
    let mut state = ShutdownState {
        remaining_clients: clients.clone(),
        reply,
        error: None,
    };

    for client_id in clients {
        if let Err(error) = tdlib.send_json(*client_id, &json!({ "@type": "close" })) {
            state.remaining_clients.remove(client_id);
            state.error.get_or_insert(error);
        }
    }

    state
}

fn flush_pending_events(
    event_tx: &SyncSender<TelegramRuntimeEvent>,
    pending: &mut VecDeque<TelegramRuntimeEvent>,
    event_sink_disconnected: &mut bool,
) {
    while let Some(event) = pending.pop_front() {
        match event_tx.try_send(event) {
            Ok(()) => {}
            Err(TrySendError::Full(event)) => {
                pending.push_front(event);
                break;
            }
            Err(TrySendError::Disconnected(_)) => {
                *event_sink_disconnected = true;
                pending.clear();
                break;
            }
        }
    }
}

fn finish_shutdown(mut state: ShutdownState) {
    if let Some(reply) = state.reply.take() {
        let result = state.error.take().map_or(Ok(()), Err);
        let _ = reply.send(result);
    }
}

fn run_actor(
    tdlib: &mut TdJsonClient,
    command_rx: Receiver<Command>,
    event_tx: SyncSender<TelegramRuntimeEvent>,
) {
    let mut clients = HashSet::new();
    let mut shutdown: Option<ShutdownState> = None;
    let mut pending_events = VecDeque::new();
    let mut event_sink_disconnected = false;

    loop {
        let mut command_channel_disconnected = false;

        loop {
            match command_rx.try_recv() {
                Ok(Command::CreateClient { reply }) => {
                    if shutdown.is_some() {
                        let _ = reply.send(Err("TDLib actor is shutting down.".into()));
                        continue;
                    }

                    let client_id = tdlib.create_client_id();
                    clients.insert(client_id);
                    let _ = reply.send(Ok(client_id));
                }
                Ok(Command::SendJson {
                    client_id,
                    request,
                    reply,
                }) => {
                    if shutdown.is_some() {
                        let _ = reply.send(Err("TDLib actor is shutting down.".into()));
                    } else if !clients.contains(&client_id) {
                        let _ = reply.send(Err("Unknown TDLib client ID.".into()));
                    } else {
                        let _ = reply.send(tdlib.send_json(client_id, &request));
                    }
                }
                Ok(Command::Shutdown { reply }) => {
                    if shutdown.is_some() {
                        let _ = reply.send(Err("TDLib shutdown is already in progress.".into()));
                    } else {
                        shutdown = Some(begin_shutdown(tdlib, &clients, Some(reply)));
                    }
                }
                Err(TryRecvError::Empty) => break,
                Err(TryRecvError::Disconnected) => {
                    command_channel_disconnected = true;
                    break;
                }
            }
        }

        if command_channel_disconnected && shutdown.is_none() {
            shutdown = Some(begin_shutdown(tdlib, &clients, None));
        }

        if !event_sink_disconnected {
            flush_pending_events(&event_tx, &mut pending_events, &mut event_sink_disconnected);
        } else {
            pending_events.clear();
        }

        if shutdown
            .as_ref()
            .map(|state| state.remaining_clients.is_empty() && pending_events.is_empty())
            .unwrap_or(false)
        {
            if let Some(state) = shutdown.take() {
                finish_shutdown(state);
            }
            break;
        }

        // Do not call td_receive while an event is waiting for capacity. This keeps
        // memory bounded and preserves every update in its original receive order.
        if !pending_events.is_empty() {
            thread::sleep(PENDING_EVENT_RETRY_INTERVAL);
            continue;
        }

        match tdlib.receive_json(RECEIVE_POLL_INTERVAL) {
            Ok(Some(update)) => {
                if let Some(client_id) = client_id_from_update(&update) {
                    if is_authorization_closed(&update) {
                        clients.remove(&client_id);
                        if let Some(state) = shutdown.as_mut() {
                            state.remaining_clients.remove(&client_id);
                        }
                    }
                }

                if !event_sink_disconnected {
                    pending_events.push_back(route_update(update));
                }
            }
            Ok(None) => {}
            Err(error) => {
                if !event_sink_disconnected {
                    pending_events.push_back(TelegramRuntimeEvent::RuntimeError {
                        message: error,
                    });
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes_updates_by_the_tdlib_client_id() {
        let update = json!({
            "@type": "updateNewMessage",
            "@client_id": 17,
            "message": { "id": 4 }
        });

        assert_eq!(
            route_update(update.clone()),
            TelegramRuntimeEvent::Update {
                client_id: 17,
                payload: update
            }
        );
    }

    #[test]
    fn retains_unroutable_payloads_instead_of_dropping_them() {
        let update = json!({ "@type": "updateNewMessage" });

        assert_eq!(
            route_update(update.clone()),
            TelegramRuntimeEvent::UnroutedUpdate { payload: update }
        );
    }

    #[test]
    fn recognizes_only_the_closed_authorization_state() {
        let closed = json!({
            "@type": "updateAuthorizationState",
            "@client_id": 8,
            "authorization_state": { "@type": "authorizationStateClosed" }
        });
        let ready = json!({
            "@type": "updateAuthorizationState",
            "@client_id": 8,
            "authorization_state": { "@type": "authorizationStateReady" }
        });

        assert!(is_authorization_closed(&closed));
        assert!(!is_authorization_closed(&ready));
    }

    #[test]
    fn rejects_client_ids_outside_the_native_integer_range() {
        let invalid = json!({ "@client_id": 9_999_999_999_i64 });
        assert_eq!(client_id_from_update(&invalid), None);
    }
}
