//! OS-backed credential storage for Telegram application and account secrets.
//!
//! Secrets are kept out of preferences, JSON account records, frontend state, and logs.
//! This module intentionally exposes no Tauri command that can read a secret into a webview.

use keyring::{Entry, Error as KeyringError};
use zeroize::Zeroizing;

const SERVICE_NAME: &str = "com.tamasrazim.relay";
const MAX_SECRET_BYTES: usize = 4096;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TelegramSecretScope {
    Application,
    Account(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TelegramSecretPurpose {
    ApiHash,
    DatabaseEncryptionKey,
    TwoStepVerificationPassword,
}

impl TelegramSecretPurpose {
    fn key_name(self) -> &'static str {
        match self {
            Self::ApiHash => "api-hash",
            Self::DatabaseEncryptionKey => "database-encryption-key",
            Self::TwoStepVerificationPassword => "two-step-verification-password",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TelegramCredentialKey {
    scope: TelegramSecretScope,
    purpose: TelegramSecretPurpose,
}

impl TelegramCredentialKey {
    pub fn application_api_hash() -> Self {
        Self {
            scope: TelegramSecretScope::Application,
            purpose: TelegramSecretPurpose::ApiHash,
        }
    }

    pub fn account(
        account_id: impl Into<String>,
        purpose: TelegramSecretPurpose,
    ) -> Result<Self, String> {
        let account_id = account_id.into();
        validate_account_id(&account_id)?;
        if purpose == TelegramSecretPurpose::ApiHash {
            return Err("Telegram API hash is application-scoped, not account-scoped.".into());
        }

        Ok(Self {
            scope: TelegramSecretScope::Account(account_id),
            purpose,
        })
    }

    fn username(&self) -> String {
        match &self.scope {
            TelegramSecretScope::Application => {
                format!("telegram:application:{}", self.purpose.key_name())
            }
            TelegramSecretScope::Account(account_id) => {
                format!("telegram:account:{account_id}:{}", self.purpose.key_name())
            }
        }
    }
}

fn validate_account_id(account_id: &str) -> Result<(), String> {
    if account_id.is_empty()
        || account_id.len() > 48
        || !account_id.chars().all(|character| {
            character.is_ascii_alphanumeric() || character == '-' || character == '_'
        })
    {
        return Err("Account ID must be 1–48 ASCII letters, numbers, hyphens, or underscores.".into());
    }

    Ok(())
}

fn entry_for(key: &TelegramCredentialKey) -> Result<Entry, String> {
    Entry::new(SERVICE_NAME, &key.username())
        .map_err(|error| format!("Could not open the operating-system credential store: {error}"))
}

/// Store bytes in the current user's native credential vault.
/// The value is never written to RELAY's config directory or returned to the frontend.
pub fn store_telegram_secret(
    key: &TelegramCredentialKey,
    secret: &[u8],
) -> Result<(), String> {
    if secret.is_empty() || secret.len() > MAX_SECRET_BYTES {
        return Err(format!(
            "Credential must contain between 1 and {MAX_SECRET_BYTES} bytes."
        ));
    }

    entry_for(key)?
        .set_secret(secret)
        .map_err(|error| format!("Could not store the credential in the operating-system vault: {error}"))
}

/// Retrieve a secret into zeroizing memory. The caller must keep its lifetime short.
pub fn get_telegram_secret(
    key: &TelegramCredentialKey,
) -> Result<Option<Zeroizing<Vec<u8>>>, String> {
    match entry_for(key)?.get_secret() {
        Ok(secret) => Ok(Some(Zeroizing::new(secret))),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(error) => Err(format!(
            "Could not read the credential from the operating-system vault: {error}"
        )),
    }
}

/// Delete one named credential. Returns false when it was already absent.
pub fn delete_telegram_secret(key: &TelegramCredentialKey) -> Result<bool, String> {
    match entry_for(key)?.delete_credential() {
        Ok(()) => Ok(true),
        Err(KeyringError::NoEntry) => Ok(false),
        Err(error) => Err(format!(
            "Could not delete the credential from the operating-system vault: {error}"
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn application_api_hash_uses_an_application_scoped_key() {
        let key = TelegramCredentialKey::application_api_hash();
        assert_eq!(key.username(), "telegram:application:api-hash");
    }

    #[test]
    fn account_secrets_use_distinct_account_scopes() {
        let database_key = TelegramCredentialKey::account(
            "telegram-main",
            TelegramSecretPurpose::DatabaseEncryptionKey,
        ).unwrap();
        let password = TelegramCredentialKey::account(
            "telegram-work",
            TelegramSecretPurpose::TwoStepVerificationPassword,
        ).unwrap();

        assert_eq!(
            database_key.username(),
            "telegram:account:telegram-main:database-encryption-key"
        );
        assert_eq!(
            password.username(),
            "telegram:account:telegram-work:two-step-verification-password"
        );
        assert_ne!(database_key.username(), password.username());
    }

    #[test]
    fn rejects_unsafe_or_overlong_account_ids() {
        assert!(TelegramCredentialKey::account(
            "../other-account",
            TelegramSecretPurpose::DatabaseEncryptionKey
        ).is_err());
        assert!(TelegramCredentialKey::account(
            "x".repeat(49),
            TelegramSecretPurpose::DatabaseEncryptionKey
        ).is_err());
        assert!(TelegramCredentialKey::account(
            "",
            TelegramSecretPurpose::DatabaseEncryptionKey
        ).is_err());
    }

    #[test]
    fn api_hash_cannot_be_mis_scoped_to_an_account() {
        assert!(TelegramCredentialKey::account(
            "telegram-main",
            TelegramSecretPurpose::ApiHash
        ).is_err());
    }

    #[test]
    fn rejects_empty_and_oversized_secret_payloads_before_vault_access() {
        let key = TelegramCredentialKey::application_api_hash();
        assert!(store_telegram_secret(&key, &[]).is_err());
        assert!(store_telegram_secret(&key, &vec![0_u8; MAX_SECRET_BYTES + 1]).is_err());
    }
}
