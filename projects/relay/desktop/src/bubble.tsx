import React, { useEffect, useRef } from "react";
import ReactDOM from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ArrowDownToLine, X } from "lucide-react";
import "./bubble.css";

const nativeWindow = getCurrentWindow();
const accountId = nativeWindow.label.replace(/^bubble-/, "");
const platformKey = accountId.split(/[-_]/)[0]?.toLowerCase() || "relay";
const platformMarks: Record<string, string> = {
  telegram: "T",
  messenger: "M",
  whatsapp: "W",
  instagram: "IG",
  slack: "S",
  discord: "D",
  signal: "Si"
};
const platformMark = platformMarks[platformKey] ?? platformKey.slice(0, 2).toUpperCase();

function Bubble() {
  const tuckTimer = useRef<number | null>(null);

  function clearTuckTimer() {
    if (tuckTimer.current !== null) {
      window.clearTimeout(tuckTimer.current);
      tuckTimer.current = null;
    }
  }

  useEffect(() => clearTuckTimer, []);

  async function reveal() {
    clearTuckTimer();
    try {
      await invoke("reveal_bubble", { accountId });
    } catch (error) {
      console.error("RELAY bubble reveal failed", error);
    }
  }

  function scheduleTuck() {
    clearTuckTimer();
    tuckTimer.current = window.setTimeout(() => {
      void invoke("auto_tuck_bubble", { accountId }).catch((error) => {
        console.error("RELAY automatic tuck failed", error);
      });
    }, 850);
  }

  async function startDrag() {
    try {
      await nativeWindow.startDragging();
    } catch (error) {
      console.error("RELAY bubble drag failed", error);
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

  async function openDashboard() {
    try {
      await invoke("focus_dashboard");
    } catch (error) {
      console.error("RELAY dashboard focus failed", error);
    }
  }

  return (
    <main
      className="bubble-stage"
      aria-label="RELAY floating chat head"
      onMouseEnter={() => void reveal()}
      onMouseLeave={scheduleTuck}
    >
      <button
        className="bubble-avatar"
        type="button"
        title="Open RELAY dashboard"
        aria-label="Open RELAY dashboard"
        onPointerDown={(event) => {
          if (event.button === 0) void startDrag();
        }}
        onClick={() => void openDashboard()}
      >
        <span>{platformMark}</span>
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
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Bubble />
  </React.StrictMode>
);
