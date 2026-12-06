//! Telegram adapter foundations.
//!
//! Provider operations are not enabled until the pinned TDLib runtime, application
//! credentials, encrypted per-account storage, and native authorization flow exist.

pub mod authorization;
pub mod credentials;
pub mod runtime;
pub mod tdjson;
