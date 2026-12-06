use serde_json::Value;

/// Authorization states emitted by TDLib's updateAuthorizationState updates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TelegramAuthorizationState {
    WaitingTdlibParameters,
    WaitingPhoneNumber,
    WaitingEmailAddress,
    WaitingEmailCode,
    WaitingCode,
    WaitingRegistration,
    WaitingPassword,
    Ready,
    Closing,
    Closed,
    Unknown,
}

/// Extract a TDLib authorization state from a full JSON update.
pub fn authorization_state_from_update(
    update: &Value,
) -> Option<TelegramAuthorizationState> {
    if update.get("@type")?.as_str()? != "updateAuthorizationState" {
        return None;
    }

    let state_type = update
        .get("authorization_state")?
        .get("@type")?
        .as_str()?;

    Some(match state_type {
        "authorizationStateWaitTdlibParameters" => TelegramAuthorizationState::WaitingTdlibParameters,
        "authorizationStateWaitPhoneNumber" => TelegramAuthorizationState::WaitingPhoneNumber,
        "authorizationStateWaitEmailAddress" => TelegramAuthorizationState::WaitingEmailAddress,
        "authorizationStateWaitEmailCode" => TelegramAuthorizationState::WaitingEmailCode,
        "authorizationStateWaitCode" => TelegramAuthorizationState::WaitingCode,
        "authorizationStateWaitRegistration" => TelegramAuthorizationState::WaitingRegistration,
        "authorizationStateWaitPassword" => TelegramAuthorizationState::WaitingPassword,
        "authorizationStateReady" => TelegramAuthorizationState::Ready,
        "authorizationStateClosing" => TelegramAuthorizationState::Closing,
        "authorizationStateClosed" => TelegramAuthorizationState::Closed,
        _ => TelegramAuthorizationState::Unknown,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_supported_tdlib_authorization_states() {
        let states = [
            ("authorizationStateWaitTdlibParameters", TelegramAuthorizationState::WaitingTdlibParameters),
            ("authorizationStateWaitPhoneNumber", TelegramAuthorizationState::WaitingPhoneNumber),
            ("authorizationStateWaitEmailAddress", TelegramAuthorizationState::WaitingEmailAddress),
            ("authorizationStateWaitEmailCode", TelegramAuthorizationState::WaitingEmailCode),
            ("authorizationStateWaitCode", TelegramAuthorizationState::WaitingCode),
            ("authorizationStateWaitRegistration", TelegramAuthorizationState::WaitingRegistration),
            ("authorizationStateWaitPassword", TelegramAuthorizationState::WaitingPassword),
            ("authorizationStateReady", TelegramAuthorizationState::Ready),
            ("authorizationStateClosing", TelegramAuthorizationState::Closing),
            ("authorizationStateClosed", TelegramAuthorizationState::Closed),
        ];

        for (state_name, expected) in states {
            let update = serde_json::json!({
                "@type": "updateAuthorizationState",
                "authorization_state": { "@type": state_name }
            });
            assert_eq!(authorization_state_from_update(&update), Some(expected));
        }
    }

    #[test]
    fn ignores_non_authorization_updates_and_unknown_states_safely() {
        let unrelated = serde_json::json!({ "@type": "updateNewMessage" });
        assert_eq!(authorization_state_from_update(&unrelated), None);

        let unknown = serde_json::json!({
            "@type": "updateAuthorizationState",
            "authorization_state": { "@type": "authorizationStateFuture" }
        });
        assert_eq!(authorization_state_from_update(&unknown), Some(TelegramAuthorizationState::Unknown));
    }
}
