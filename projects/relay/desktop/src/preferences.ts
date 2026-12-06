export interface BubblePreferences {
  bubbleSizeLogicalPx: number;
  tuckRatio: number;
  autoTuckEnabled: boolean;
  autoTuckDelayMs: number;
  preferredEdge: "left" | "right";
}

export const DEFAULT_BUBBLE_PREFERENCES: BubblePreferences = {
  bubbleSizeLogicalPx: 84,
  tuckRatio: 0.75,
  autoTuckEnabled: true,
  autoTuckDelayMs: 850,
  preferredEdge: "right"
};

export function normalizeBubblePreferences(value: unknown): BubblePreferences {
  if (!value || typeof value !== "object") return { ...DEFAULT_BUBBLE_PREFERENCES };

  const candidate = value as Partial<BubblePreferences>;
  const defaults = DEFAULT_BUBBLE_PREFERENCES;
  const size = Number(candidate.bubbleSizeLogicalPx);
  const ratio = Number(candidate.tuckRatio);
  const delay = Number(candidate.autoTuckDelayMs);

  return {
    bubbleSizeLogicalPx: Number.isFinite(size) ? Math.round(Math.min(112, Math.max(64, size))) : defaults.bubbleSizeLogicalPx,
    tuckRatio: Number.isFinite(ratio) ? Math.min(0.9, Math.max(0.5, ratio)) : defaults.tuckRatio,
    autoTuckEnabled: typeof candidate.autoTuckEnabled === "boolean" ? candidate.autoTuckEnabled : defaults.autoTuckEnabled,
    autoTuckDelayMs: Number.isFinite(delay) ? Math.round(Math.min(3000, Math.max(300, delay))) : defaults.autoTuckDelayMs,
    preferredEdge: candidate.preferredEdge === "left" ? "left" : "right"
  };
}
