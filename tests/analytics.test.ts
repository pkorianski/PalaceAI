import assert from "node:assert/strict";
import { test } from "node:test";
import { createEventRecorder, createBudgetedSender, DAILY_EVENT_LIMIT, type EventProperties } from "../lib/analytics-model";

test("consent gates capture; duplicate receipts and retries emit once", () => {
  const sent: unknown[] = [];
  const recorder = createEventRecorder((name, properties) => sent.push({ name, properties }));
  const result = { name: "game_finished", mode: "quick_play", won: true, turns: 10, pickups: 2, burns: 3 } as const;
  recorder.record(result, "round-1");
  assert.equal(sent.length, 0);
  recorder.setEnabled(true);
  recorder.record(result, "round-1");
  recorder.record(result, "round-1");
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], { name: "game_finished", properties: { mode: "quick_play", won: true, turns: 10, pickups: 2, burns: 3, $insert_id: "palace:game_finished:round-1" } });
  recorder.setEnabled(false);
  recorder.record(result, "round-2");
  assert.equal(sent.length, 1);
});

test("telemetry errors never escape; failed capture can be retried", () => {
  let fail = true, captured = 0;
  const recorder = createEventRecorder(() => { if (fail) throw Error("offline"); captured++; });
  recorder.setEnabled(true);
  assert.doesNotThrow(() => recorder.record({ name: "guide_completed", guide: "learn_palace" }, "visit"));
  fail = false;
  recorder.record({ name: "guide_completed", guide: "learn_palace" }, "visit");
  assert.equal(captured, 1);
});

test("event schema drops unexpected free text and saved game objects", () => {
  let properties: EventProperties = {};
  const recorder = createEventRecorder((_, p) => { properties = p; });
  recorder.setEnabled(true);
  recorder.record({ name: "game_started", mode: "tour", rival_id: "joey", tier: 0, email: "private", game: { hand: [] } } as never, "round");
  assert.deepEqual(properties, { mode: "tour", rival_id: "joey", tier: 0, $insert_id: "palace:game_started:round" });
});

test("persisted daily budget serializes bursts, survives relaunch and resets next UTC day", async () => {
  let saved: string | null = null, sent = 0, now = Date.parse("2026-12-23T12:00:00Z");
  const options = { load: async () => saved, save: async (v: string) => { saved = v; }, send: () => { sent++; }, enabled: () => true, now: () => now };
  const first = createBudgetedSender(options);
  await Promise.all(Array.from({ length: DAILY_EVENT_LIMIT + 10 }, () => first("game_started", {})));
  assert.equal(sent, DAILY_EVENT_LIMIT);
  await createBudgetedSender(options)("game_started", {});
  assert.equal(sent, DAILY_EVENT_LIMIT);
  now += 86400000;
  await createBudgetedSender(options)("game_started", {});
  assert.equal(sent, DAILY_EVENT_LIMIT + 1);
});

test("app opens are throttled across relaunches; opt-out and storage failures drop pending work", async () => {
  let saved: string | null = null, sent = 0, enabled = true;
  let now = Date.parse("2026-12-23T12:00:00Z");
  const options = { load: async () => saved, save: async (v: string) => { saved = v; }, send: () => { sent++; }, enabled: () => enabled, now: () => now };
  await createBudgetedSender(options)("app_opened", {});
  await createBudgetedSender(options)("app_opened", {});
  assert.equal(sent, 1);
  now += 1800000;
  await createBudgetedSender(options)("app_opened", {});
  assert.equal(sent, 2);
  const pending = createBudgetedSender(options)("game_started", {});
  enabled = false;
  await pending;
  assert.equal(sent, 2);
  enabled = true;
  await createBudgetedSender({ ...options, load: async () => { throw Error("disk unavailable"); } })("game_started", {});
  saved = "corrupt";
  await createBudgetedSender(options)("game_started", {});
  assert.equal(sent, 2);
});

test("duplicate round receipts are suppressed after a new recorder is created", async () => {
  let saved: string | null = null, sent = 0;
  const options = { load: async () => saved, save: async (v: string) => { saved = v; }, send: () => { sent++; }, enabled: () => true, now: () => Date.parse("2026-12-23T12:00:00Z") };
  const first = createBudgetedSender(options);
  await Promise.all([first("game_finished", { $insert_id: "round:1" }), first("game_finished", { $insert_id: "round:1" })]);
  await createBudgetedSender(options)("game_finished", { $insert_id: "round:1" });
  assert.equal(sent, 1);
});
