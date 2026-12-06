//! Safe Rust wrapper around TDLib's modern client-ID JSON interface.

mod ffi;

use serde_json::Value;
use std::{
    ffi::CString,
    path::{Path, PathBuf},
    time::Duration,
};

pub struct TdJsonClient {
    api: ffi::Api,
}

impl TdJsonClient {
    /// Load TDLib from an application-controlled resource path.
    pub fn load(path: &Path) -> Result<Self, String> {
        Ok(Self { api: ffi::Api::load(path)? })
    }

    /// Create one independent TDLib client ID within this process-wide runtime.
    pub fn create_client_id(&mut self) -> i32 {
        self.api.create_client_id()
    }

    /// Send a JSON request for one client. Use @extra to correlate responses.
    pub fn send_json(&mut self, client_id: i32, request: &Value) -> Result<(), String> {
        let encoded = encode_request(request)?;
        self.api.send(client_id, &encoded);
        Ok(())
    }

    /// Receive the next update or response. Call from one dedicated receiver thread only.
    pub fn receive_json(&mut self, timeout: Duration) -> Result<Option<Value>, String> {
        let Some(raw) = self.api.receive(timeout)? else {
            return Ok(None);
        };

        serde_json::from_str(&raw)
            .map(Some)
            .map_err(|error| format!("TDLib returned invalid JSON: {error}"))
    }
}

fn encode_request(request: &Value) -> Result<CString, String> {
    let json = serde_json::to_vec(request)
        .map_err(|error| format!("Could not encode TDLib request: {error}"))?;
    CString::new(json).map_err(|_| "TDLib request contained an invalid NUL byte.".into())
}

/// Resolve the bundled TDLib binary. Never search the process PATH or arbitrary folders.
pub fn runtime_library_path(resource_dir: &Path) -> PathBuf {
    let filename = if cfg!(target_os = "windows") {
        "tdjson.dll"
    } else if cfg!(target_os = "macos") {
        "libtdjson.dylib"
    } else {
        "libtdjson.so"
    };

    resource_dir.join("telegram").join(filename)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_a_tdlib_request_and_preserves_the_correlation_id() {
        let request = serde_json::json!({
            "@type": "getMe",
            "@extra": "relay-request-001"
        });

        let encoded = encode_request(&request).unwrap();
        let decoded: Value = serde_json::from_slice(encoded.to_bytes()).unwrap();

        assert_eq!(decoded["@type"], "getMe");
        assert_eq!(decoded["@extra"], "relay-request-001");
    }

    #[test]
    fn runtime_path_uses_the_application_telegram_resource_folder() {
        let path = runtime_library_path(Path::new("relay-resources"));
        assert!(path.to_string_lossy().contains("telegram"));
        assert!(path.file_name().is_some());
    }
}
