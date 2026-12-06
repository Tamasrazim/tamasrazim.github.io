export type PlatformId = "telegram" | "messenger" | "whatsapp" | "instagram" | "slack" | "discord" | "signal";
export type Readiness = "client-api" | "official-api" | "restricted" | "research";

export interface PlatformCapabilities {
  listConversations: boolean;
  receiveMessages: boolean;
  sendMessages: boolean;
  attachments: boolean;
  reactions: boolean;
  editMessages: boolean;
  voiceCalls: boolean;
  personalAccounts: boolean;
}

export interface PlatformDescriptor {
  id: PlatformId;
  name: string;
  mark: string;
  description: string;
  route: string;
  readiness: Readiness;
  boundary: string;
  documentation: string;
  capabilities: Partial<PlatformCapabilities>;
}

export interface AccountProfile {
  id: string;
  platformId: PlatformId;
  displayName: string;
  state: "disconnected" | "authorizing" | "connected" | "needs-attention";
}

export interface Conversation {
  id: string;
  accountId: string;
  platformId: PlatformId;
  title: string;
  kind: "direct" | "group" | "channel";
  unreadCount: number;
}

export interface PlatformAdapter {
  readonly descriptor: PlatformDescriptor;
  beginAuthorization(accountHint?: string): Promise<{ authorizationUrl?: string; state: string }>;
  completeAuthorization(payload: unknown): Promise<AccountProfile>;
  disconnect(accountId: string): Promise<void>;
  listConversations(accountId: string): Promise<Conversation[]>;
  sendMessage(conversationId: string, text: string): Promise<void>;
}

export const platformCatalog: PlatformDescriptor[] = [
  {
    id: "telegram", name: "Telegram", mark: "T",
    description: "Personal and group conversations through Telegram's client API.",
    route: "Telegram API / TDLib", readiness: "client-api",
    boundary: "Custom-client authorization; API credentials and a per-account session are required.",
    documentation: "https://core.telegram.org/api",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, attachments: true, reactions: true, editMessages: true, personalAccounts: true }
  },
  {
    id: "messenger", name: "Messenger", mark: "M",
    description: "Business Page conversations through Meta's supported messaging APIs.",
    route: "Meta Messenger Platform", readiness: "official-api",
    boundary: "Page messaging permissions; not unrestricted access to personal Messenger inboxes.",
    documentation: "https://developers.facebook.com/docs/graph-api/reference/page/conversations",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, attachments: true, personalAccounts: false }
  },
  {
    id: "whatsapp", name: "WhatsApp", mark: "W",
    description: "Business messaging through the supported WhatsApp Business Platform.",
    route: "WhatsApp Business Cloud API", readiness: "official-api",
    boundary: "Business number and provider onboarding; not a general personal WhatsApp client.",
    documentation: "https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, attachments: true, personalAccounts: false }
  },
  {
    id: "instagram", name: "Instagram", mark: "IG",
    description: "Professional-account messaging through Instagram's dedicated login/API route.",
    route: "Instagram API with Instagram Login", readiness: "official-api",
    boundary: "Professional accounts and granted business messaging permissions; this is not full consumer-inbox parity. A linked Facebook Page is not required for the Instagram Login route.",
    documentation: "https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, attachments: true, personalAccounts: false }
  },
  {
    id: "slack", name: "Slack", mark: "S",
    description: "Workspace conversations using OAuth and explicitly granted API scopes.",
    route: "Slack OAuth v2 + Web API", readiness: "official-api",
    boundary: "Workspace installation and granular scopes; access follows installed-app permissions.",
    documentation: "https://docs.slack.dev/authentication/installing-with-oauth/",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, attachments: true, reactions: true, personalAccounts: false }
  },
  {
    id: "discord", name: "Discord", mark: "D",
    description: "Application and bot-supported conversations only.",
    route: "Discord OAuth2 + bot/application APIs", readiness: "restricted",
    boundary: "Normal user-account automation (self-bots) is prohibited; no user-token login.",
    documentation: "https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots",
    capabilities: { listConversations: true, receiveMessages: true, sendMessages: true, personalAccounts: false }
  },
  {
    id: "signal", name: "Signal", mark: "Si",
    description: "Kept on the research list until a supported route is verified.",
    route: "Feasibility research", readiness: "research",
    boundary: "No unofficial protocol or account automation will be shipped as a supported connection.",
    documentation: "https://signal.org/docs/",
    capabilities: {}
  }
];

export class PlatformRegistry {
  private readonly adapters = new Map<PlatformId, PlatformAdapter>();

  register(adapter: PlatformAdapter): void {
    const id = adapter.descriptor.id;
    if (this.adapters.has(id)) throw new Error(`Adapter already registered: ${id}`);
    this.adapters.set(id, adapter);
  }

  get(id: PlatformId): PlatformAdapter | undefined {
    return this.adapters.get(id);
  }

  list(): PlatformAdapter[] {
    return [...this.adapters.values()];
  }
}

export const platformRegistry = new PlatformRegistry();
