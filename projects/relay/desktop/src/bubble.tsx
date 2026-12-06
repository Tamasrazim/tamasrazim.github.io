import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { normalizeBubblePreferences, type BubblePreferences } from "./preferences";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ArrowDownToLine, Minus, Send, X } from "lucide-react";
import "./bubble.css";

const nativeWindow = getCurrentWindow();
const accountId = nativeWindow.label.replace(/^bubble-/, "");
const platformKey = accountId.split(/[-_]/)[0]?.toLowerCase() || "relay";

const platformInfo: Record<string, { name: string; mark: string }> = {
  telegram: { name: "Telegram", mark: "T" },
  messenger: { name: "Messenger", mark: "M" },
  whatsapp: { name: "WhatsApp", mark: "W" },
  instagram: { name: "Instagram", mark: "IG" },
  slack: { name: "Slack", mark: "S" },
  discord: { name: "Discord", mark: "D" },
  signal: { name: "Signal", mark: "Si" }
};
const platform = platformInfo[platformKey] ?? { name: "RELAY", mark: platformKey.slice(0, 2).toUpperCase() };

interface PreviewMessage {
  id: number;
  direction: "incoming" | "outgoing";
  text: string;
  time: string;
}

const initialMessages: PreviewMessage[] = [
  { id: 1, direction: "incoming", text: "This is a local conversation preview in RELAY.", time: "Preview" },
  { id: 2, direction: "incoming", text: "Nothing is connected to a messaging service. Try sending a local test message below.", time: "Preview" }
];

function Bubble() {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<PreviewMessage[]>(initialMessages);
  const [busy, setBusy] = useState(false);
  const messagesEnd = useRef<HTMLDivElement | null>(null);
  const tuckTimer = useRef<number | null>(null);
  const pointerSequence = useRef(0);

  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | undefined;

    const applySize = (size: number) => {
      document.documentElement.style.setProperty("--bubble-window-size", `${size}px`);
    };

    invoke<BubblePreferences>("get_bubble_preferences")
      .then((value) => {
        if (mounted) applySize(normalizeBubblePreferences(value).bubbleSizeLogicalPx);
      })
      .catch((error) => console.error("RELAY could not load bubble size", error));

    listen<BubblePreferences>("relay://preferences/bubble-updated", (event) => {
      applySize(normalizeBubblePreferences(event.payload).bubbleSizeLogicalPx);
    }).then((dispose) => {
      if (mounted) unlisten = dispose;
      else dispose();
    }).catch((error) => console.error("RELAY preference listener failed", error));

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [expanded, messages]);

  function clearTuckTimer() {
    if (tuckTimer.current !== null) {
      window.clearTimeout(tuckTimer.current);
      tuckTimer.current = null;
    }
  }

  useEffect(() => clearTuckTimer, []);

  async function reveal() {
    pointerSequence.current += 1;
    clearTuckTimer();
    try {
      await invoke("reveal_bubble", { accountId });
    } catch (error) {
      console.error("RELAY bubble reveal failed", error);
    }
  }

  async function scheduleTuck() {
    clearTuckTimer();
    const sequence = ++pointerSequence.current;

    try {
      const preferences = normalizeBubblePreferences(
        await invoke<BubblePreferences>("get_bubble_preferences")
      );
      if (!preferences.autoTuckEnabled || sequence !== pointerSequence.current) return;

      tuckTimer.current = window.setTimeout(() => {
        if (sequence !== pointerSequence.current) return;
        void invoke("auto_tuck_bubble", { accountId }).catch((error) => {
          console.error("RELAY automatic tuck failed", error);
        });
      }, preferences.autoTuckDelayMs);
    } catch (error) {
      console.error("RELAY could not read auto-tuck preferences", error);
    }
  }

  async function startDrag() {
    try {
      await nativeWindow.startDragging();
    } catch (error) {
      console.error("RELAY bubble drag failed", error);
    }
  }

  async function setExpandedView(next: boolean) {
    clearTuckTimer();
    pointerSequence.current += 1;
    setBusy(true);
    try {
      await invoke("set_bubble_expanded", { accountId, expanded: next });
      setExpanded(next);
    } catch (error) {
      console.error("RELAY conversation window resize failed", error);
    } finally {
      setBusy(false);
    }
  }

  async function dock() {
    try {
      await invoke("dock_bubble", { accountId });
    } catch (error) {
      console.error("RELAY bubble docking failed", error);
    }
  }

  async function close() {
    try {
      await invoke("close_bubble", { accountId });
    } catch (error) {
      console.error("RELAY bubble close failed", error);
    }
  }

  function sendPreviewMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      {
        id: Date.now(),
        direction: "outgoing",
        text,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);
    setDraft("");
  }

  return (
    <main
      className={expanded ? "bubble-stage expanded" : "bubble-stage"}
      aria-label={`${platform.name} RELAY preview bubble`}
      onMouseEnter={() => {
        if (!expanded && !busy) void reveal();
      }}
      onMouseLeave={() => {
        if (!expanded && !busy) void scheduleTuck();
      }}
    >
      {!expanded ? (
        <>
          <button
            className="bubble-avatar"
            type="button"
            title={`Open ${platform.name} conversation preview`}
            aria-label={`Open ${platform.name} conversation preview`}
            disabled={busy}
            onPointerDown={(event) => {
              if (event.button === 0) void startDrag();
            }}
            onClick={() => void setExpandedView(true)}
          >
            <span>{platform.mark}</span>
            <i className="bubble-status" />
          </button>

          <div className="bubble-tools" aria-label="Bubble controls">
            <button type="button" title="Snap to screen edge" aria-label="Snap to screen edge" onPointerDown={(event) => event.stopPropagation()} onClick={() => void dock()}>
              <ArrowDownToLine size={12} />
            </button>
            <button type="button" title="Close bubble" aria-label="Close bubble" onPointerDown={(event) => event.stopPropagation()} onClick={() => void close()}>
              <X size={12} />
            </button>
          </div>
        </>
      ) : (
        <section className="chat-card" aria-label={`${platform.name} local conversation preview`}>
          <header className="chat-header">
            <div className="chat-drag-area" onPointerDown={() => void startDrag()}>
              <span className={`chat-platform-mark platform-${platformKey}`}>{platform.mark}</span>
              <div className="chat-heading">
                <strong>{platform.name} preview</strong>
                <small>LOCAL ONLY · NOT CONNECTED</small>
              </div>
            </div>
            <div className="chat-header-actions">
              <button type="button" title="Collapse conversation" aria-label="Collapse conversation" onPointerDown={(event) => event.stopPropagation()} onClick={() => void setExpandedView(false)}>
                <Minus size={14} />
              </button>
              <button type="button" title="Close bubble" aria-label="Close bubble" onPointerDown={(event) => event.stopPropagation()} onClick={() => void close()}>
                <X size={14} />
              </button>
            </div>
          </header>

          <div className="chat-preview-notice">
            <span /> Preview mode. Messages stay on this device and are not sent.
          </div>

          <div className="chat-messages">
            <div className="chat-day-divider"><span>LOCAL PREVIEW</span></div>
            {messages.map((message) => (
              <article className={message.direction === "outgoing" ? "chat-message outgoing" : "chat-message incoming"} key={message.id}>
                <p>{message.text}</p>
                <time>{message.time}</time>
              </article>
            ))}
            <div ref={messagesEnd} />
          </div>

          <form className="chat-composer" onSubmit={sendPreviewMessage}>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a local test message…"
              aria-label="Local preview message"
            />
            <button type="submit" aria-label="Add local preview message" disabled={!draft.trim()}>
              <Send size={15} />
            </button>
          </form>
        </section>
      )}
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Bubble />
  </React.StrictMode>
);
