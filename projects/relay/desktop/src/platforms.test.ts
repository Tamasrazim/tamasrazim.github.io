import { describe, expect, it } from "vitest";
import {
  PlatformRegistry,
  platformCatalog,
  type PlatformAdapter,
  type PlatformId
} from "./platforms";

function createAdapter(platformId: PlatformId): PlatformAdapter {
  const descriptor = platformCatalog.find((item) => item.id === platformId);
  if (!descriptor) throw new Error(`No catalogue descriptor exists for ${platformId}`);

  return {
    descriptor,
    beginAuthorization: async () => ({
      transactionId: "local-test-transaction",
      expiresAt: "2030-01-01T00:00:00.000Z"
    }),
    completeAuthorization: async () => ({
      id: "relay-account-test",
      externalId: "provider-account-test",
      platformId,
      displayName: "Test account",
      state: "connected"
    }),
    disconnect: async () => undefined,
    getAccountCapabilities: async () => descriptor.capabilities,
    listConversations: async () => [],
    listMessages: async () => ({ items: [], hasMore: false }),
    sendMessage: async () => {
      throw new Error("The test adapter does not send messages.");
    },
    markConversationRead: async () => undefined
  };
}

describe("PlatformRegistry", () => {
  it("registers and retrieves an adapter by its stable platform ID", () => {
    const registry = new PlatformRegistry();
    const telegram = createAdapter("telegram");

    registry.register(telegram);

    expect(registry.has("telegram")).toBe(true);
    expect(registry.get("telegram")).toBe(telegram);
    expect(registry.get("slack")).toBeUndefined();
  });

  it("rejects a second adapter for the same platform", () => {
    const registry = new PlatformRegistry();
    registry.register(createAdapter("telegram"));

    expect(() => registry.register(createAdapter("telegram"))).toThrow(
      "Adapter already registered: telegram"
    );
  });

  it("returns snapshots rather than exposing the internal registry map", () => {
    const registry = new PlatformRegistry();
    registry.register(createAdapter("telegram"));

    const snapshot = registry.list();
    snapshot.pop();

    expect(registry.list()).toHaveLength(1);
    expect(registry.descriptors()).toHaveLength(1);
  });
});

describe("platform catalogue", () => {
  it("contains unique IDs and navigable HTTPS documentation", () => {
    const ids = platformCatalog.map((platform) => platform.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const platform of platformCatalog) {
      expect(platform.documentation).toMatch(/^https:\/\//);
    }
  });

  it("keeps restricted and research services from claiming personal-account access", () => {
    const discord = platformCatalog.find((platform) => platform.id === "discord")!;
    const signal = platformCatalog.find((platform) => platform.id === "signal")!;

    expect(discord.readiness).toBe("restricted");
    expect(discord.capabilities.personalAccounts).toBe(false);
    expect(signal.readiness).toBe("research");
    expect(Object.keys(signal.capabilities)).toHaveLength(0);
  });

  it("does not claim Page-linked Instagram login requirements", () => {
    const instagram = platformCatalog.find((platform) => platform.id === "instagram")!;

    expect(instagram.route).toContain("Instagram Login");
    expect(instagram.boundary).toContain("A linked Facebook Page is not required");
  });
});
