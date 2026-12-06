//! The only module that performs unsafe calls into TDLib's C ABI.

use libloading::Library;
use std::{
    ffi::{CStr, c_char},
    path::Path,
    time::Duration,
};

const CREATE_CLIENT_ID_SYMBOL: &[u8] = b"td_create_client_id\0";
const SEND_SYMBOL: &[u8] = b"td_send\0";
const RECEIVE_SYMBOL: &[u8] = b"td_receive\0";

type CreateClientId = unsafe extern "C" fn() -> i32;
type SendRequest = unsafe extern "C" fn(i32, *const c_char);
type ReceiveUpdate = unsafe extern "C" fn(f64) -> *const c_char;

pub(super) struct Api {
    _library: Library,
    create_client_id: CreateClientId,
    send_request: SendRequest,
    receive_update: ReceiveUpdate,
}

impl Api {
    pub(super) fn load(path: &Path) -> Result<Self, String> {
        if !path.is_file() {
            return Err("TDLib runtime file is missing from the RELAY resources directory.".into());
        }

        // Keep the Library alive for as long as any copied function pointer can be called.
        let library = unsafe { Library::new(path) }
            .map_err(|error| format!("Could not load TDLib runtime: {error}"))?;

        let create_client_id = unsafe {
            library.get::<CreateClientId>(CREATE_CLIENT_ID_SYMBOL)
        }
        .map(|symbol| *symbol)
        .map_err(|error| format!("TDLib runtime is missing td_create_client_id: {error}"))?;

        let send_request = unsafe {
            library.get::<SendRequest>(SEND_SYMBOL)
        }
        .map(|symbol| *symbol)
        .map_err(|error| format!("TDLib runtime is missing td_send: {error}"))?;

        let receive_update = unsafe {
            library.get::<ReceiveUpdate>(RECEIVE_SYMBOL)
        }
        .map(|symbol| *symbol)
        .map_err(|error| format!("TDLib runtime is missing td_receive: {error}"))?;

        Ok(Self {
            _library: library,
            create_client_id,
            send_request,
            receive_update,
        })
    }

    pub(super) fn create_client_id(&mut self) -> i32 {
        // TDLib returns a new opaque client ID. Responses include this ID in @client_id.
        unsafe { (self.create_client_id)() }
    }

    pub(super) fn send(&mut self, client_id: i32, request: &CStr) {
        // The request is NUL-terminated and remains valid for the duration of the call.
        unsafe { (self.send_request)(client_id, request.as_ptr()) };
    }

    pub(super) fn receive(&mut self, timeout: Duration) -> Result<Option<String>, String> {
        // TDLib permits only one simultaneous td_receive call. The mutable borrow keeps
        // this wrapper single-reader; the returned pointer is copied before another read.
        let pointer = unsafe { (self.receive_update)(timeout.as_secs_f64()) };
        if pointer.is_null() {
            return Ok(None);
        }

        let owned = unsafe { CStr::from_ptr(pointer) }
            .to_string_lossy()
            .into_owned();
        Ok(Some(owned))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exported_symbol_names_are_nul_terminated() {
        for symbol in [CREATE_CLIENT_ID_SYMBOL, SEND_SYMBOL, RECEIVE_SYMBOL] {
            assert_eq!(symbol.last(), Some(&0));
        }
    }
}
