export type PlatformId =
  | "telegram"
  | "messenger"
  | "whatsapp"
  | "instagram"
  | "slack"
  | "discord"
  | "signal";

export type Readiness = "client-api" | "official-api" | "restricted" | "research";
export type AccountConnectionState = "disconnected" | "authorizing" | "connected" | "needs-attention";
export type ConversationKind = "direct" | "group" | "channel";
export type MessageDirection = "incoming" | "outgoing";
export type MessageDelivery = "pending" | "sent" | "delivered" | "read" | "failed";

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
  /** RELAY-generated identifier. Never use provider IDs as global primary keys. */
  id: string;
  platformId: PlatformId;
  /** Identifier assigned by the provider, scoped to this service. */
  externalId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  state: AccountConnectionState;
  connectedAt?: string;
  lastSynchronizedAt?: string;
}

export interface Conversation {
  /** RELAY-generated ID, unique within an account. */
  id: string;
  /** Provider conversation ID, scoped to the connected account. */
  externalId: string;
  accountId: string;
  platformId: PlatformId;
  title: string;
  subtitle?: string;
  avatarUrl?: string;
  kind: ConversationKind;
  unreadCount: number;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  isMuted?: boolean;
  isPinned?: boolean;
}

export interface MessageAttachment {
  id: string;
  kind: "image" | "video" | "audio" | "file";
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  /** A provider URL may be short-lived. Resolve it in the adapter/native layer. */
  remoteUrl?: string;
  downloadState?: "remote" | "downloading" | "local" | "failed";
}

export interface MessageRecord {
  /** RELAY-generated ID, unique within an account/conversation. */
  id: string;
  externalId: string;
  conversationId: string;
  accountId: string;
  platformId: PlatformId;
  senderId: string;
  senderName: string;
  text?: string;
  sentAt: string;
  direction: MessageDirection;
  delivery?: MessageDelivery;
  attachments: MessageAttachment[];
  replyToMessageId?: string;
  editedAt?: string;
}

export interface MessagePage {
  items: MessageRecord[];
  nextCursor?: string;
  hasMore: boolean;
}

export interface SendMessageInput {
  text?: string;
  attachmentIds?: string[];
  replyToMessageId?: string;
}

export interface AuthorizationRequest {
  /** Opaque local transaction ID; never a provider token. */
  transactionId: string;
  authorizationUrl?: string;
  expiresAt: string;
}

export interface DisconnectOptions {
  revokeProviderAccess: boolean;
  removeLocalHistory: boolean;
}

export type PlatformErrorCode =
  | "authorization-required"
  | "authorization-expired"
  | "permission-missing"
  | "rate-limited"
  | "network-unavailable"
  | "provider-unavailable"
  | "unsupported-operation"
  | "account-restricted"
  | "invalid-payload";

export interface PlatformErrorDetails {
  code: PlatformErrorCode;
  message: string;
  retryable: boolean;
  retryAfterMs?: number;
  providerCode?: string;
}

/** Safe error shape returned to the UI. Never attach tokens, headers, or raw provider payloads. */
export class PlatformError extends Error {
  readonly code: PlatformErrorCode;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly providerCode?: string;

  constructor(details: PlatformErrorDetails) {
    super(details.message);
    this.name = "PlatformError";
    this.code = details.code;
    this.retryable = details.retryable;
    this.retryAfterMs = details.retryAfterMs;
    this.providerCode = details.providerCode;
  }
}

export interface PlatformAdapter {
  readonly descriptor: PlatformDescriptor;

  beginAuthorization(accountHint?: string): Promise<AuthorizationRequest>;
  completeAuthorization(transactionId: string, callbackPayload: unknown): Promise<AccountProfile>;
  disconnect(accountId: string, options: DisconnectOptions): Promise<void>;

  getAccountCapabilities(accountId: string): Promise<Partial<PlatformCapabilities>>;
  listConversations(accountId: string, cursor?: string): Promise<Conversation[]>;
  listMessages(conversationId: string, cursor?: string): Promise<MessagePage>;
  sendMessage(conversationId: string, input: SendMessageInput): Promise<MessageRecord>;
  markConversationRead(conversationId: string): Promise<void>;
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
    if (this.adapters.has(id)) {
      throw new Error(`Adapter already registered: ${id}`);
    }
    this.adapters.set(id, adapter);
  }

  get(id: PlatformId): PlatformAdapter | undefined {
    return this.adapters.get(id);
  }

  has(id: PlatformId): boolean {
    return this.adapters.has(id);
  }

  list(): PlatformAdapter[] {
    return [...this.adapters.values()];
  }

  descriptors(): PlatformDescriptor[] {
    return this.list().map((adapter) => adapter.descriptor);
  }
}

export const platformRegistry = new PlatformRegistry();
