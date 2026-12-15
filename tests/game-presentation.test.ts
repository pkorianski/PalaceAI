import test from "node:test";
import assert from "node:assert/strict";
import { pickUpPile, playCards, type Card } from "../lib/palace-engine";
import { playing as fixture } from "./helpers/fixtures";
import { pileChange, presentTurn } from "../lib/game-presentation";
const card = (rank: Card["rank"], suit: Card["suit"] = "hearts"): Card => ({
  rank,
  suit,
  id: `${rank}-${suit}`,
});
function playing() {
  const s = fixture();
  s.phase = "playing";
  s.currentPlayerIndex = 0;
  s.pile = [card("K")];
  s.players[0].hand = [card("3"), card("A"), card("2"), card("10")];
  return s;
}
test("move guidance uses engine legality, including resets and burns", () => {
  const s = playing(),
    v = presentTurn(s);
  assert.deepEqual(v.playableIds, ["A-hearts", "2-hearts", "10-hearts"]);
  assert.match(v.hint, /outlined/);
  assert.equal(presentTurn(s, ["3-hearts"]).canPlay, false);
  assert.match(presentTurn(s, ["3-hearts"]).hint, /can’t play/);
  assert.equal(presentTurn(s, ["A-hearts"]).canPlay, true);
});
test("same rank multiple play is explained; mixed or missing selections never enable Play", () => {
  const s = playing();
  s.players[0].hand.push(card("A", "clubs"));
  assert.equal(presentTurn(s, ["A-hearts", "A-clubs"]).canPlay, true);
  assert.equal(presentTurn(s, ["A-hearts", "2-hearts"]).canPlay, false);
  assert.equal(presentTurn(s, ["A-hearts", "missing"]).canPlay, false);
});
test("blind guidance never depends on unknown ranks and exposes no playable IDs", () => {
  const s = playing();
  s.players[0].hand = [];
  s.players[0].faceUpPalace = [];
  const a = presentTurn(s);
  s.players[0].faceDownPalace = [card("A"), card("2"), card("10")];
  assert.deepEqual(presentTurn(s), a);
  assert.deepEqual(a.playableIds, []);
  assert.equal(a.canPlay, false);
  assert.match(a.hint, /flip/);
});
test("face-up phase guides the visible palace, not the empty hand", () => {
  const s = playing();
  s.players[0].hand = [];
  s.players[0].faceUpPalace = [card("3")];
  assert.match(presentTurn(s).hint, /Pick up/);
  s.pile = [];
  assert.equal(presentTurn(s, ["3-hearts"]).canPlay, true);
});
test("opponent turn never presents the human hand as playable", () => {
  const s = playing();
  s.currentPlayerIndex = 1;
  assert.deepEqual(presentTurn(s, ["A-hearts"]).playableIds, []);
  assert.equal(presentTurn(s, ["A-hearts"]).canPlay, false);
  assert.match(presentTurn(s).hint, /choosing a move/);
});

test("setup and finished games never expose playable moves", () => {
  const s = playing();
  s.phase = "choose_palace";
  assert.equal(presentTurn(s).heading, "Choose your palace");
  assert.deepEqual(presentTurn(s).playableIds, []);
  s.phase = "game_over";
  s.winner = "human";
  assert.equal(presentTurn(s).heading, "You win!");
  assert.equal(presentTurn(s, ["A-hearts"]).canPlay, false);
  s.winner = "ai";
  assert.equal(presentTurn(s).heading, "Round finished");
});

test("special cards preview the effect before committing the play", () => {
  const s = playing();
  assert.match(presentTurn(s, ["2-hearts"]).hint, /Reset.*play again/);
  assert.match(presentTurn(s, ["10-hearts"]).hint, /Burn.*play again/);
  s.pile = [card("2", "spades"), card("2", "clubs"), card("2", "diamonds")];
  assert.match(presentTurn(s, ["2-hearts"]).hint, /Burn/);
});
test("repeat turns identify who goes again and why", () => {
  const s = playing();
  s.pile = [card("2", "clubs")];
  assert.match(presentTurn(s).heading, /Reset by 2.*Play again/);
  s.pile = [];
  s.lastBurned = true;
  s.currentPlayerIndex = 1;
  assert.match(presentTurn(s).heading, /Pile burned.*Opponent plays again/);
});
test("a winning ten does not promise another turn", () => {
  const s = playing();
  s.players[0].hand = [];
  s.players[0].faceUpPalace = [card("10")];
  s.players[0].faceDownPalace = [null, null, null];
  assert.match(presentTurn(s, ["10-hearts"]).hint, /win the round/);
});

test("pile feedback only animates a new move, never a restored or unchanged board", () => {
  const s = playing();
  assert.equal(pileChange(s, s), null);
  assert.equal(pileChange({ ...s, phase: "choose_palace" }, s), null);
  const next = playCards(s, 0, ["A-hearts"]);
  assert.equal(pileChange(s, next), null);
  next.players[1].hand = [card("2", "clubs")];
  const reset = playCards(next, 1, ["2-clubs"]);
  assert.deepEqual(pileChange(next, reset), { kind: "opponent", card: card("2", "clubs") });
  assert.equal(pileChange(reset, { ...reset }), null);
});

test("burn feedback uses the actual card that cleared the pile", () => {
  const s = playing();
  const after = playCards(s, 0, ["10-hearts"]);
  assert.deepEqual(pileChange(s, after), { kind: "burn", card: card("10") });
});

test("pickup direction and count follow the actor, including failed blind flips", () => {
  const s = playing();
  s.currentPlayerIndex = 1;
  assert.deepEqual(pileChange(s, pickUpPile(s, 1)), {
    kind: "pickup", human: false, card: card("K"), label: "Opponent took 1 card",
  });
  s.currentPlayerIndex = 0;
  s.players[0].hand = [];
  s.players[0].faceUpPalace = [];
  s.players[0].faceDownPalace = [card("3"), null, null];
  const after = playCards(s, 0, ["fd-0"]);
  assert.deepEqual(pileChange(s, after), {
    kind: "pickup", human: true, card: card("K"), label: "You took 2 cards",
  });
});
