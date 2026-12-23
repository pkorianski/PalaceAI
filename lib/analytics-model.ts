/** Deliberately small event vocabulary: never pass save data, card values or free text. */
export type PlayMode = "quick_play" | "tour" | "circuit";
export type GameplayEvent =
  | { name: "game_started"; mode: PlayMode; rival_id?: string; tier?: number }
  | { name: "game_finished"; mode: PlayMode; won: boolean; turns: number; pickups: number; burns: number }
  | { name: "game_left"; mode: PlayMode; resumable: boolean; phase: string }
  | { name: "tour_series_finished"; mode: "tour" | "circuit"; rival_id: string; tier: number; won: boolean }
  | { name: "guide_started" | "guide_completed"; guide: "learn_palace" | "palace_setup" }
  | { name: "app_opened" };
export type EventProperties = Record<string, string | number | boolean>;
export const ANALYTICS_BUDGET_KEY = "palace_analytics_budget_v1";
export const DAILY_EVENT_LIMIT = 200;
/** Persisted quota survives relaunches; storage/network errors fail closed for telemetry only. */
export function createBudgetedSender(options: {
  load: () => Promise<string | null>;
  save: (value: string) => Promise<void>;
  send: (name: string, properties: EventProperties) => void;
  enabled: () => boolean;
  now: () => number;
}) {
  let pending = Promise.resolve();
  return (name: string, properties: EventProperties) => {
    pending = pending.catch(() => {}).then(async () => {
      if (!options.enabled()) return;
      const now = options.now(), day = new Date(now).toISOString().slice(0, 10);
      const raw = await options.load();
      const saved = raw ? JSON.parse(raw) : { day, count: 0, lastOpen: 0, receipts: [] };
      if (typeof saved.day !== "string" || !Number.isSafeInteger(saved.count) || saved.count < 0 || !Number.isFinite(saved.lastOpen)) return;
      const receipts: string[] = Array.isArray(saved.receipts) ? saved.receipts.filter((x: unknown) => typeof x === "string").slice(-256) : [];
      const receipt = properties.$insert_id;
      if (typeof receipt === "string" && receipts.includes(receipt)) return;
      const budget = saved.day === day ? saved : { day, count: 0, lastOpen: saved.lastOpen };
      if (budget.count >= DAILY_EVENT_LIMIT || (name === "app_opened" && now - budget.lastOpen < 30 * 60 * 1000)) return;
      if (!options.enabled()) return;
      await options.save(JSON.stringify({ day, count: budget.count + 1, lastOpen: name === "app_opened" ? now : budget.lastOpen, receipts: typeof receipt === "string" ? [...receipts, receipt].slice(-256) : receipts }));
      if (options.enabled()) options.send(name, properties);
    }).catch(() => {});
    return pending;
  };
}
export function eventProperties(event: GameplayEvent): EventProperties {
  switch (event.name) {
    case "game_started": return { mode: event.mode, ...(event.rival_id ? { rival_id: event.rival_id } : {}), ...(event.tier !== undefined ? { tier: event.tier } : {}) };
    case "game_finished": return { mode: event.mode, won: event.won, turns: event.turns, pickups: event.pickups, burns: event.burns };
    case "game_left": return { mode: event.mode, resumable: event.resumable, phase: event.phase };
    case "tour_series_finished": return { mode: event.mode, rival_id: event.rival_id, tier: event.tier, won: event.won };
    case "guide_started": case "guide_completed": return { guide: event.guide };
    case "app_opened": return {};
  }
}
/** The caller never awaits analytics. Duplicate effects/retries share an insertion ID. */
export function createEventRecorder(send: (name: string, properties: EventProperties) => void) {
  let enabled = false;
  const seen = new Set<string>();
  return {
    setEnabled(value: boolean) { enabled = value; },
    record(event: GameplayEvent, receipt?: string) {
      if (!enabled) return;
      const key = receipt ? `${event.name}:${receipt}` : undefined;
      if (key && seen.has(key)) return;
      try {
        send(event.name, { ...eventProperties(event), ...(key ? { $insert_id: `palace:${key}` } : {}) });
        if (key) {
          seen.add(key);
          if (seen.size > 256) seen.delete(seen.values().next().value!);
        }
      } catch { /* Telemetry must never interrupt a move or a save. */ }
    },
  };
}
