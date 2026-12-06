import { useMemo, useState, type ReactNode } from "react";
import {
  Activity, Bell, Check, ChevronDown, CircleHelp, Command, MessageCircle,
  MoreHorizontal, Plus, Search, Send, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, X, ArrowUpRight
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { platformCatalog, type PlatformDescriptor, type PlatformId } from "./platforms";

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

  async function launchTestBubble() {
    if (!window.__TAURI_INTERNALS__) {
      notify("Native bubbles run in the desktop build. Start RELAY with npm run tauri dev.");
      return;
    }

    try {
      const label = await invoke<string>("create_bubble", { accountId: "telegram-preview" });
      notify(`Floating preview bubble opened: ${label}`);
    } catch (error) {
      notify(`Could not create bubble: ${String(error)}`);
    }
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
        <div className="page-heading"><div><div className="eyebrow"><i /> UNIFIED MESSAGING WORKSPACE</div><h1>All conversations<span>.</span></h1><p>Every conversation, one place. Your platform sessions stay separate.</p></div><div className="heading-actions"><button className="secondary-btn" onClick={launchTestBubble}><Command size={15} /> Launch preview bubble</button><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Add platform</button></div></div>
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

      {view === "platforms" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> SERVICE ADAPTERS</div><h1>Platforms<span>.</span></h1><p>Each service gets its own adapter, permissions and session boundary.</p></div><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Add platform</button></div><div className="platform-grid">{platformCatalog.map((platform) => <article key={platform.id} className={selectedPlatform === platform.id ? "platform-card selected" : "platform-card"}><div className="platform-top"><Mark platform={platform} large /><em className={`readiness ${platform.readiness}`}>{readinessLabel(platform.readiness)}</em></div><h3>{platform.name}</h3><p>{platform.description}</p><div className="route"><small>INTEGRATION ROUTE</small><b>{platform.route}</b></div><div className="platform-bottom"><span><i /> Not connected</span><button onClick={() => { setSelectedPlatform(platform.id); setDialog(true); }}>Review <ArrowUpRight size={14} /></button></div></article>)}</div><div className="policy-note"><ShieldCheck size={16} /> A platform appearing here does not mean an integration is already available. RELAY will only enable account flows supported by each provider.</div></section>}

      {view === "accounts" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> SESSION MANAGEMENT</div><h1>Accounts<span>.</span></h1><p>Keep every account isolated, identifiable and under your control.</p></div><button className="primary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Connect account</button></div><div className="empty-state"><div className="orbit"><i /><i /><i /></div><div className="eyebrow">NO ACTIVE SESSIONS</div><h2>Your accounts will live here.</h2><p>Connect a supported platform to create its first isolated account profile. Credentials will be handled by the native layer, not stored in the web interface.</p><button className="secondary-btn" onClick={() => setDialog(true)}><Plus size={16} /> Explore platforms</button></div></section>}

      {view === "settings" && <section className="page standard-page"><div className="page-heading"><div><div className="eyebrow"><i /> APPLICATION CONTROL</div><h1>Preferences<span>.</span></h1><p>These are local interface preferences while the native shell is being built.</p></div></div><div className="settings-list"><div className="settings-title">GENERAL <small>01</small></div><Setting icon={<Bell size={17} />} title="Quiet mode" description="Pause all RELAY notification surfaces." checked={quiet} onChange={setQuiet} /><Setting icon={<Activity size={17} />} title="Launch at startup" description="Start RELAY when you sign in to your desktop." checked={startup} onChange={setStartup} /><div className="settings-title">PRIVACY & STORAGE <small>02</small></div><div className="setting-info"><ShieldCheck size={17} /><span><b>Local-first by design</b><small>No RELAY cloud service is configured. OS credential-vault integration is part of the native milestone.</small></span><em>PLANNED</em></div><div className="setting-info"><Settings2 size={17} /><span><b>Per-platform permissions</b><small>Each adapter will declare its own capabilities and requested scopes.</small></span><em>PLANNED</em></div></div></section>}

      <footer className="statusbar"><span><i /> SYSTEM READY</span><span>RELAY FOUNDATION BUILD <i /> LOCAL-ONLY PREVIEW</span><small>v0.1.0</small></footer>
    </main>

    {dialog && <div className="backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(false); }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="dialog-top"><span>PLATFORM DIRECTORY</span><button className="icon-btn" onClick={() => setDialog(false)} aria-label="Close"><X size={17} /></button></div><h2 id="dialog-title">Choose a platform<span>.</span></h2><p>Review the integration route. This build does not request credentials or start a login flow.</p><div className="directory">{platformCatalog.map((platform) => <button key={platform.id} onClick={() => queuePlatform(platform.id)}><Mark platform={platform} /><span><b>{platform.name}</b><small>{platform.route}</small></span><em>{queued.includes(platform.id) ? <><Check size={13} /> QUEUED</> : readinessLabel(platform.readiness)}</em></button>)}</div><div className="dialog-foot"><ShieldCheck size={14} /> No tokens, cookies or passwords are collected in this prototype.</div></section></div>}
    {toast && <div className="toast"><Check size={15} />{toast}</div>}
  </div>;
}

function Setting({ icon, title, description, checked, onChange }: { icon: ReactNode; title: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="setting-row"><span>{icon}</span><div><b>{title}</b><small>{description}</small></div><button className={checked ? "toggle on" : "toggle"} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}><i /></button></div>;
}

declare global {
  interface Window { __TAURI_INTERNALS__?: unknown; }
}
