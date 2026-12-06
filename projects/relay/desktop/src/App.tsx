import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity, Bell, Check, ChevronDown, CircleHelp, Command, MessageCircle,
  MoreHorizontal, Plus, Search, Send, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, X, ArrowUpRight
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { platformCatalog, type PlatformDescriptor, type PlatformId } from "./platforms";
import { DEFAULT_BUBBLE_PREFERENCES, normalizeBubblePreferences, type BubblePreferences } from "./preferences";

type View = "inbox" | "platforms" | "accounts" | "settings";

const samples = [
  { id: "a", platformId: "telegram" as PlatformId, name: "Maya Chen", handle: "@mayachen", mark: "T", preview: "Sent you the updated frames. The timing feels much better now.", time: "09:42", unread: 2, avatar: "violet", messages: [{ from: "them", text: "I pushed the updated frames into the shared folder.", time: "09:38" }, { from: "you", text: "Nice. I will check the transitions after lunch.", time: "09:40" }, { from: "them", text: "Sent you the updated frames. The timing feels much better now.", time: "09:42" }] },
  { id: "b", platformId: "slack" as PlatformId, name: "Studio / product", handle: "#product", mark: "S", preview: "The review is ready whenever you are.", time: "08:16", unread: 0, avatar: "orange", messages: [{ from: "them", text: "I left notes on the latest interaction pass.", time: "08:02" }, { from: "them", text: "The review is ready whenever you are.", time: "08:16" }] },
  { id: "c", platformId: "messenger" as PlatformId, name: "Daniel Kim", handle: "Daniel Kim", mark: "M", preview: "That works. Send it over when it is ready.", time: "Yesterday", unread: 0, avatar: "blue", messages: [{ from: "you", text: "I can send a clean build this evening.", time: "Yesterday" }, { from: "them", text: "That works. Send it over when it is ready.", time: "Yesterday" }] },
  { id: "d", platformId: "whatsapp" as PlatformId, name: "Project group", handle: "4 members", mark: "W", preview: "A document was shared.", time: "Yesterday", unread: 0, avatar: "green", messages: [{ from: "them", text: "A document was shared.", time: "Yesterday" }] }
];

const navigation: { id: View; label: string; icon: typeof MessageCircle }[] = [
  { id: "inbox", label: "Inbox", icon: MessageCircle },
  { id: "platforms", label: "Platforms", icon: Command },
  { id: "accounts", label: "Accounts", icon: Activity },
  { id: "settings", label: "Preferences", icon: Settings2 }
];

function Mark({ platform, large = false }: { platform: PlatformDescriptor; large?: boolean }) {
  return <span className={`platform-mark platform-${platform.id} ${large ? "large" : ""}`}>{platform.mark}</span>;
}

function readinessLabel(readiness: PlatformDescriptor["readiness"]) {
  return ({ "client-api": "CLIENT API", "official-api": "OFFICIAL API", restricted: "RESTRICTED", research: "RESEARCH" })[readiness];
}

export default function App() {
  const [view, setView] = useState<View>("inbox");
  const [activeId, setActiveId] = useState("a");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(false);
  const [queued, setQueued] = useState<PlatformId[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>("telegram");
  const [draft, setDraft] = useState("");
  const [localMessages, setLocalMessages] = useState<Record<string, { from: string; text: string; time: string }[]>>({});
  const [toast, setToast] = useState("");
  const [quiet, setQuiet] = useState(false);
  const [startup, setStartup] = useState(false);
  const [bubblePreferences, setBubblePreferences] = useState<BubblePreferences>({ ...DEFAULT_BUBBLE_PREFERENCES });
  const [savedBubblePreferences, setSavedBubblePreferences] = useState<BubblePreferences>({ ...DEFAULT_BUBBLE_PREFERENCES });
  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [nativeBubbles, setNativeBubbles] = useState<BubbleWindowInfo[]>([]);
  const [bubblesLoading, setBubblesLoading] = useState(false);
  const [bubbleAction, setBubbleAction] = useState("");
  const [telegramRuntime, setTelegramRuntime] = useState<TelegramRuntimeStatus | null>(null);
  const [telegramRuntimeBusy, setTelegramRuntimeBusy] = useState(false);

  const isDesktop = Boolean(window.__TAURI_INTERNALS__);
  const preferencesDirty = JSON.stringify(bubblePreferences) !== JSON.stringify(savedBubblePreferences);

  useEffect(() => {
    if (view !== "accounts" || !isDesktop) return;
    void refreshNativeBubbles();
    const timer = window.setInterval(() => void refreshNativeBubbles(), 2000);
    return () => window.clearInterval(timer);
  }, [view, isDesktop]);

  useEffect(() => {
    if (view !== "platforms" || !isDesktop) return;
    void refreshTelegramRuntime();
  }, [view, isDesktop]);

  useEffect(() => {
    if (!isDesktop) return;
    let mounted = true;
    setPreferencesLoading(true);
    invoke<BubblePreferences>("get_bubble_preferences")
      .then((value) => {
        if (!mounted) return;
        const normalized = normalizeBubblePreferences(value);
        setBubblePreferences(normalized);
        setSavedBubblePreferences(normalized);
      })
      .catch((error) => {
        if (mounted) notify(`Could not load bubble preferences: ${String(error)}`);
      })
      .finally(() => {
        if (mounted) setPreferencesLoading(false);
      });
    return () => { mounted = false; };
  }, [isDesktop]);

  const active = samples.find((thread) => thread.id === activeId) ?? samples[0];
  const descriptor = platformCatalog.find((item) => item.id === active.platformId)!;
  const filtered = useMemo(() => samples.filter((thread) =>
    `${thread.name} ${thread.preview} ${thread.platformId}`.toLowerCase().includes(query.toLowerCase())
  ), [query]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }

  function queuePlatform(id: PlatformId) {
    setQueued((previous) => previous.includes(id) ? previous : [...previous, id]);
    setDialog(false);
    notify("Added to the integration queue. No account was connected.");
  }

  async function refreshTelegramRuntime() {
    if (!isDesktop) {
      setTelegramRuntime(null);
      return;
    }
    try {
      const status = await invoke<TelegramRuntimeStatus>("telegram_runtime_status");
      setTelegramRuntime(status);
    } catch (error) {
      notify(`Could not inspect Telegram runtime: ${String(error)}`);
    }
  }

  async function toggleTelegramRuntime() {
    if (!isDesktop) {
      notify("The Telegram runtime is available only in the native desktop app.");
      return;
    }

    setTelegramRuntimeBusy(true);
    try {
      const command = telegramRuntime?.runtimeLoaded ? "telegram_runtime_stop" : "telegram_runtime_start";
      const status = await invoke<TelegramRuntimeStatus>(command);
      setTelegramRuntime(status);
      notify(status.runtimeLoaded
        ? "TDLib runtime loaded. No Telegram account has been connected."
        : "TDLib runtime stopped.");
    } catch (error) {
      notify(String(error));
      await refreshTelegramRuntime();
    } finally {
      setTelegramRuntimeBusy(false);
    }
  }

  async function refreshNativeBubbles() {
    if (!isDesktop) {
      setNativeBubbles([]);
      return;
    }
    setBubblesLoading(true);
    try {
      const bubbles = await invoke<BubbleWindowInfo[]>("list_bubbles");
      setNativeBubbles(bubbles);
    } catch (error) {
      notify(`Could not inspect native bubbles: ${String(error)}`);
    } finally {
      setBubblesLoading(false);
    }
  }

  async function closeManagedBubble(accountId: string) {
    setBubbleAction(accountId);
    try {
      await invoke("close_bubble", { accountId });
      await refreshNativeBubbles();
    } catch (error) {
      notify(`Could not close bubble: ${String(error)}`);
    } finally {
      setBubbleAction("");
    }
  }

  async function dockManagedBubble(accountId: string) {
    setBubbleAction(accountId);
    try {
      await invoke("dock_bubble", { accountId });
      await refreshNativeBubbles();
    } catch (error) {
      notify(`Could not dock bubble: ${String(error)}`);
    } finally {
      setBubbleAction("");
    }
  }

  async function launchTestBubble(platformId: PlatformId) {
    if (!window.__TAURI_INTERNALS__) {
      notify("Native bubbles run in the desktop build. Start RELAY with npm run tauri dev.");
      return;
    }

    try {
      const label = await invoke<string>("create_bubble", { accountId: `${platformId}-preview` });
      notify(`Floating preview bubble opened: ${label}`);
      await refreshNativeBubbles();
    } catch (error) {
      notify(`Could not create bubble: ${String(error)}`);
    }
  }

  function updateBubblePreference<K extends keyof BubblePreferences>(key: K, value: BubblePreferences[K]) {
    setBubblePreferences((current) => normalizeBubblePreferences({ ...current, [key]: value }));
  }

  async function saveBubblePreferences() {
    if (!isDesktop) {
      notify("Bubble preferences can be saved in the native desktop app.");
      return;
    }
    setPreferencesSaving(true);
    try {
      const saved = normalizeBubblePreferences(await invoke<BubblePreferences>("save_bubble_preferences", {
        preferences: bubblePreferences
      }));
      setBubblePreferences(saved);
      setSavedBubblePreferences(saved);
      notify("Bubble preferences saved on this device.");
    } catch (error) {
      notify(`Could not save bubble preferences: ${String(error)}`);
    } finally {
      setPreferencesSaving(false);
    }
  }

  function resetBubblePreferences() {
    setBubblePreferences({ ...DEFAULT_BUBBLE_PREFERENCES });
  }

  function addPreviewMessage() {
    const text = draft.trim();
    if (!text) return;
    setLocalMessages((previous) => ({
      ...previous,
      [activeId]: [...(previous[activeId] ?? []), { from: "you", text, time: "Now" }]
    }));
    setDraft("");
    notify("Added locally to preview data. Nothing was sent.");
  }

  const messages = [...active.messages, ...(localMessages[activeId] ?? [])];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-glyph"><i /></span><b>RELAY</b><small>0.1</small></div>
      <button className="workspace"><span className="workspace-icon">R</span><span><b>Personal workspace</b><small>Local environment</small></span><ChevronDown size={14} /></button>
      <div className="side-label">WORKSPACE</div>
      <nav>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? "nav-item active" : "nav-item"} onClick={() => setView(id)}><Icon size={17} /><span>{label}</span>{id === "inbox" && <small>2</small>}</button>)}</nav>
      <div className="side-rule" />
      <div className="side-label side-label-row"><span>PLATFORMS</span><button className="mini-icon" onClick={() => setDialog(true)} aria-label="Add platform"><Plus size={14} /></button></div>
      <div className="shortcuts">{platformCatalog.slice(0, 5).map((platform) => <button key={platform.id} onClick={() => { setSelectedPlatform(platform.id); setView("platforms"); }}><Mark platform={platform} /><span>{platform.name}</span><i className={queued.includes(platform.id) ? "queue-dot queued" : "queue-dot"} /></button>)}</div>
      <div className="sidebar-bottom"><div className="local-state"><i /> LOCAL PREVIEW</div><button className="profile" onClick={() => setView("settings")}><span>TR</span><b>Tamasrazim<small>Personal</small></b><MoreHorizontal size={16} /></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar" data-tauri-drag-region>
        <div className="breadcrumb"><span>RELAY</span><i>/</i><b>{navigation.find((item) => item.id === view)?.label}</b></div>
        <div className="top-actions"><span className="runtime"><i />{window.__TAURI_INTERNALS__ ? "DESKTOP RUNTIME" : "BROWSER PREVIEW"}</span><button className="icon-btn" onClick={() => notify("See the project README for the current foundation scope.")} aria-label="Help"><CircleHelp size={17} /></button><button className="icon-btn" onClick={() => notify("Provider notifications are not connected yet.")} aria-label="Notifications"><Bell size={17} /></button><span className="user-dot">R</span></div>
      </header>

      {view === "inbox" && <section className="page inbox-page">
        <div className="page-heading"><div><div className="eyebrow"><i /> UNIFIED MESSAGING WORKSPACE</div><h1>All conversations<span>.</span></h1><p>Every conversation, one place. Your platform sessions stay separate.</p></div><div className="heading-actions"><button className="secondary-btn" onClick={() => launchTestBubble(active.platformId)}><Command size={15} /> Launch ${descriptor.name} bubble</button><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Add platform</button></div></div>
        <div className="preview-banner"><span><Sparkles size={15} /></span><div><b>Preview environment</b><small>Sample conversations only. No messaging accounts are connected and no data is leaving this device.</small></div><em>LOCAL DEMO</em></div>
        <div className="inbox-grid">
          <section className="thread-panel">
            <div className="panel-title"><div><b>Inbox</b><small>4 sample conversations</small></div><button className="icon-btn muted" onClick={() => notify("Inbox filters will be configurable per platform.")} aria-label="Filter"><SlidersHorizontal size={16} /></button></div>
            <label className="search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" /><kbd>/</kbd></label>
            <div className="thread-list">{filtered.map((thread) => {
              const platform = platformCatalog.find((item) => item.id === thread.platformId)!;
              return <button key={thread.id} className={activeId === thread.id ? "thread active" : "thread"} onClick={() => setActiveId(thread.id)}>
                <span className={`avatar avatar-${thread.avatar}`}>{thread.name.slice(0, 1)}</span>
                <span className="thread-copy"><span className="thread-title"><b>{thread.name}</b><time>{thread.time}</time></span><small>{thread.preview}</small><span className="thread-platform"><Mark platform={platform} />{platform.name}</span></span>
                {thread.unread > 0 && <em>{thread.unread}</em>}
              </button>;
            })}{filtered.length === 0 && <div className="no-results">No conversations match that search.</div>}</div>
            <div className="list-foot"><span>Showing sample data</span><span>4 / 4</span></div>
          </section>

          <section className="conversation">
            <div className="conversation-head"><span className={`avatar small avatar-${active.avatar}`}>{active.name.slice(0, 1)}</span><div><b>{active.name}</b><small>{active.handle} <i /> {descriptor.name}</small></div><em>DEMO THREAD</em><button className="icon-btn muted" onClick={() => notify("Actions will be provided by each platform adapter.")} aria-label="Conversation options"><MoreHorizontal size={17} /></button></div>
            <div className="messages"><div className="date-divider"><span />TODAY<span /></div><div className="thread-context"><Mark platform={descriptor} large /><span><b>{descriptor.name} preview</b><small>Locally generated sample content</small></span></div>
              {messages.map((message, index) => <div key={index} className={message.from === "you" ? "message outgoing" : "message"}>{message.from !== "you" && <span className={`message-avatar avatar-${active.avatar}`}>{active.name.slice(0, 1)}</span>}<div><p>{message.text}</p><time>{message.time}</time></div>{message.from === "you" && <span className="message-avatar own">TR</span>}</div>)}
              <div className="stream-end">END OF PREVIEW HISTORY</div>
            </div>
            <div className="composer-wrap"><div className="composer-note"><ShieldCheck size={13} /> Local preview — sending is disabled</div><div className="composer"><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addPreviewMessage(); }} placeholder="Write a local preview message…" /><button onClick={addPreviewMessage} aria-label="Add preview message"><Send size={16} /></button></div><div className="composer-foot"><span>Enter adds a local sample message</span><span>NOT CONNECTED</span></div></div>
          </section>
        </div>
      </section>}

      {view === "platforms" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> SERVICE ADAPTERS</div><h1>Platforms<span>.</span></h1><p>Each service gets its own adapter, permissions and session boundary.</p></div><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Add platform</button></div><div className="platform-grid">{platformCatalog.map((platform) => <article key={platform.id} className={selectedPlatform === platform.id ? "platform-card selected" : "platform-card"}><div className="platform-top"><Mark platform={platform} large /><em className={`readiness ${platform.readiness}`}>{readinessLabel(platform.readiness)}</em></div><h3>{platform.name}</h3><p>{platform.description}</p><div className="route"><small>INTEGRATION ROUTE</small><b>{platform.route}</b></div><div className="platform-bottom"><span><i /> Not connected</span><div className="platform-actions"><button onClick={() => launchTestBubble(platform.id)}>Preview bubble</button><button onClick={() => { setSelectedPlatform(platform.id); setDialog(true); }}>Review <ArrowUpRight size={14} /></button></div></div></article>)}</div><section className="runtime-card"><div className="runtime-card-copy"><div className="eyebrow"><i /> TELEGRAM NATIVE ENGINE</div><h2>TDLib runtime</h2><p>Load the locally packaged Telegram client engine. This does not sign in, connect an account, or send messages.</p><small>{telegramRuntime ? (telegramRuntime.runtimeLoaded ? "RUNTIME LOADED" : telegramRuntime.runtimeAvailable ? "BINARY AVAILABLE" : `MISSING · ${telegramRuntime.expectedFilename}`) : "STATUS NOT CHECKED"}</small></div><div className="runtime-card-actions"><button className="text-btn" onClick={() => void refreshTelegramRuntime()} disabled={!isDesktop || telegramRuntimeBusy}>Check runtime</button><button className="primary-btn" onClick={() => void toggleTelegramRuntime()} disabled={!isDesktop || telegramRuntimeBusy || (!telegramRuntime?.runtimeAvailable && !telegramRuntime?.runtimeLoaded)}>{telegramRuntimeBusy ? "Working…" : telegramRuntime?.runtimeLoaded ? "Stop runtime" : "Load runtime"}</button></div></section><div className="policy-note"><ShieldCheck size={16} /> A platform appearing here does not mean an integration is already available. RELAY will only enable account flows supported by each provider.</div></section>

      {view === "accounts" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> SESSION MANAGEMENT</div><h1>Accounts<span>.</span></h1><p>Manage native floating windows independently from provider login sessions.</p></div><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Connect account</button></div><section className="settings-card bubble-manager"><div className="settings-card-heading"><div><div className="settings-title">NATIVE WINDOWS <small>01</small></div><h2>Floating bubbles</h2><p>These are local preview windows. No messaging service is authenticated yet.</p></div><div className="bubble-manager-actions"><span className="save-state">{nativeBubbles.length} OPEN</span><button className="icon-btn muted" onClick={refreshNativeBubbles} disabled={!isDesktop || bubblesLoading} aria-label="Refresh bubbles"><Activity size={15} /></button></div></div>{!isDesktop && <div className="preview-settings-note"><ShieldCheck size={15} /> Open RELAY as a Tauri desktop app to inspect and control real native bubble windows.</div>}{isDesktop && nativeBubbles.length === 0 && <div className="bubble-empty"><div className="orbit"><i /><i /><i /></div><strong>{bubblesLoading ? "Checking native windows…" : "No floating bubbles are open."}</strong><span>Launch a platform preview to test the native window manager.</span><button className="secondary-btn" onClick={() => launchTestBubble("telegram")} disabled={bubblesLoading}><Plus size={15} /> Launch Telegram preview</button></div>}{nativeBubbles.length > 0 && <div className="bubble-window-list">{nativeBubbles.map((bubble) => { const platform = platformCatalog.find((item) => item.id === bubble.platformId); const busy = bubbleAction === bubble.accountId; return <article className="bubble-window-row" key={bubble.accountId}><span className="bubble-window-mark">{platform?.mark ?? "?"}</span><div className="bubble-window-copy"><strong>{platform?.name ?? bubble.platformId} <span>{bubble.accountId.endsWith("-preview") ? "PREVIEW" : "ACCOUNT"}</span></strong><small>{bubble.accountId} · {bubble.width} × {bubble.height} px · {bubble.x}, {bubble.y}</small></div><span className={bubble.tucked ? "bubble-window-state tucked" : bubble.visible ? "bubble-window-state" : "bubble-window-state hidden"}>{bubble.tucked ? "TUCKED" : bubble.visible ? "VISIBLE" : "HIDDEN"}</span><div className="bubble-window-actions"><button onClick={() => dockManagedBubble(bubble.accountId)} disabled={busy} title="Dock to nearest screen edge">Dock</button><button onClick={() => closeManagedBubble(bubble.accountId)} disabled={busy} title="Close floating window"><X size={14} /></button></div></article>; })}</div>}</section><section className="settings-card platform-launcher"><div className="settings-card-heading"><div><div className="settings-title">PREVIEW DIRECTORY <small>02</small></div><h2>Launch a platform bubble</h2><p>Creates a separate native window with a platform marker. It is not a provider login.</p></div></div><div className="platform-launch-grid">{platformCatalog.map((platform) => <button key={platform.id} onClick={() => launchTestBubble(platform.id)} disabled={!isDesktop}><span className={`platform-launch-mark platform-${platform.id}`}>{platform.mark}</span><span>{platform.name}</span><Plus size={14} /></button>)}</div></section></section>}

      {view === "settings" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> APPLICATION CONTROL</div><h1>Preferences<span>.</span></h1><p>Bubble behavior is stored locally by the native application.</p></div></div><div className="settings-layout"><section className="settings-card"><div className="settings-card-heading"><div><div className="settings-title">FLOATING BUBBLES <small>01</small></div><h2>Movement and size</h2><p>Changes apply to open bubbles and are saved in your local RELAY config.</p></div><span className={preferencesLoading ? "save-state pending" : preferencesDirty ? "save-state unsaved" : "save-state"}>{preferencesLoading ? "LOADING" : preferencesDirty ? "UNSAVED CHANGES" : "SAVED"}</span></div><div className="range-setting"><div><b>Bubble diameter</b><small>Native window size in logical pixels.</small></div><output>{bubblePreferences.bubbleSizeLogicalPx}px</output><input type="range" min="64" max="112" step="4" value={bubblePreferences.bubbleSizeLogicalPx} onChange={(event) => updateBubblePreference("bubbleSizeLogicalPx", Number(event.target.value))} disabled={!isDesktop || preferencesLoading} /></div><div className="select-setting"><div><b>Default spawn side</b><small>Where new bubbles appear first. The other side is fallback.</small></div><select value={bubblePreferences.preferredEdge} onChange={(event) => updateBubblePreference("preferredEdge", event.target.value as BubblePreferences["preferredEdge"])} disabled={!isDesktop || preferencesLoading}><option value="right">Right edge</option><option value="left">Left edge</option></select></div><div className="range-setting"><div><b>Edge tuck amount</b><small>How much of the bubble moves beyond the screen edge.</small></div><output>{Math.round(bubblePreferences.tuckRatio * 100)}%</output><input type="range" min="0.5" max="0.9" step="0.05" value={bubblePreferences.tuckRatio} onChange={(event) => updateBubblePreference("tuckRatio", Number(event.target.value))} disabled={!isDesktop || preferencesLoading} /></div><Setting icon={<Activity size={17} />} title="Automatic edge tuck" description="Tuck a bubble after the pointer leaves it, but only when it is near a screen edge." checked={bubblePreferences.autoTuckEnabled} onChange={(value) => updateBubblePreference("autoTuckEnabled", value)} /><div className="range-setting"><div><b>Auto-tuck delay</b><small>Wait before moving a near-edge bubble out of the way.</small></div><output>{(bubblePreferences.autoTuckDelayMs / 1000).toFixed(2)}s</output><input type="range" min="300" max="3000" step="50" value={bubblePreferences.autoTuckDelayMs} onChange={(event) => updateBubblePreference("autoTuckDelayMs", Number(event.target.value))} disabled={!isDesktop || preferencesLoading || !bubblePreferences.autoTuckEnabled} /></div><div className="settings-actions"><button className="text-btn" onClick={resetBubblePreferences} disabled={!isDesktop || preferencesLoading || preferencesSaving}>Reset defaults</button><button className="primary-btn" onClick={saveBubblePreferences} disabled={!isDesktop || preferencesLoading || preferencesSaving || !preferencesDirty}>{preferencesSaving ? "Saving…" : "Save preferences"}</button></div>{!isDesktop && <div className="preview-settings-note"><ShieldCheck size={15} /> Open RELAY as a Tauri desktop app to load and persist bubble settings. Browser preview cannot change native window behavior.</div>}</section><section className="settings-card"><div className="settings-card-heading"><div><div className="settings-title">GENERAL <small>02</small></div><h2>Application behavior</h2><p>Additional desktop controls will be connected as their native services are implemented.</p></div></div><Setting icon={<Bell size={17} />} title="Quiet mode" description="Pause all RELAY notification surfaces." checked={quiet} onChange={setQuiet} /><Setting icon={<Activity size={17} />} title="Launch at startup" description="Start RELAY when you sign in to your desktop." checked={startup} onChange={setStartup} /></section><section className="settings-card"><div className="settings-card-heading"><div><div className="settings-title">PRIVACY & STORAGE <small>03</small></div><h2>Local-first by design</h2><p>No RELAY cloud service is configured.</p></div></div><div className="setting-info"><ShieldCheck size={17} /><span><b>Preferences</b><small>Non-secret bubble preferences are stored in the operating system's application config directory.</small></span><em>LOCAL</em></div><div className="setting-info"><Settings2 size={17} /><span><b>Credentials</b><small>Provider tokens and account keys will use an OS-backed credential vault. That integration is not implemented yet.</small></span><em>PLANNED</em></div></section></div></section>}

      <footer className="statusbar"><span><i /> SYSTEM READY</span><span>RELAY FOUNDATION BUILD <i /> LOCAL-ONLY PREVIEW</span><small>v0.1.0</small></footer>
    </main>

    {dialog && <div className="backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(false); }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="dialog-top"><span>PLATFORM DIRECTORY</span><button className="icon-btn" onClick={() => setDialog(false)} aria-label="Close"><X size={17} /></button></div><h2 id="dialog-title">Choose a platform<span>.</span></h2><p>Review the integration route. This build does not request credentials or start a login flow.</p><div className="directory">{platformCatalog.map((platform) => <button key={platform.id} onClick={() => queuePlatform(platform.id)}><Mark platform={platform} /><span><b>{platform.name}</b><small>{platform.route}</small></span><em>{queued.includes(platform.id) ? <><Check size={13} /> QUEUED</> : readinessLabel(platform.readiness)}</em></button>)}</div><div className="dialog-foot"><ShieldCheck size={14} /> No tokens, cookies or passwords are collected in this prototype.</div></section></div>}
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </div>;
}

function Setting({ icon, title, description, checked, onChange }: { icon: ReactNode; title: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="setting-row"><span>{icon}</span><div><b>{title}</b><small>{description}</small></div><button className={checked ? "toggle on" : "toggle"} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}><i /></button></div>;
}

interface TelegramRuntimeStatus {
  runtimeAvailable: boolean;
  runtimeLoaded: boolean;
  expectedFilename: string;
}

interface BubbleWindowInfo {
  accountId: string;
  platformId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  tucked: boolean;
}

declare global {
  interface Window { __TAURI_INTERNALS__?: unknown; }
}
