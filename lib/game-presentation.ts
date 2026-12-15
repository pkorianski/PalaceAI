import { canPlayCards, getPlayerPhase, getTopPileCard, wouldBurn, type GameState } from "./palace-engine";
/** Uses only the player's currently visible cards. Blind-card ranks never inform guidance. */
export function presentTurn(state: GameState, selected: string[] = []) {
  const player = state.players[0],
    phase = getPlayerPhase(player);
  const active = state.phase === "playing" && state.players[state.currentPlayerIndex].isHuman;
  const visible = phase === "hand" ? player.hand : phase === "faceup" ? player.faceUpPalace : [];
  const playableIds = active ? visible.filter(card => canPlayCards([card], state.pile)).map(card => card.id) : [];
  const cards = visible.filter(card => selected.includes(card.id));
  const canPlay = active && cards.length > 0 && cards.length === selected.length && canPlayCards(cards, state.pile);
  let heading = "Choose your palace",
    hint = "Choose three cards from your hand to keep for the endgame.";
  if (state.phase === "game_over") {
    heading = state.winner === "human" ? "You win!" : "Round finished";
    hint = "Your result is being saved.";
  } else if (state.phase === "playing") {
    const name = state.players[state.currentPlayerIndex].name;
    const reset = getTopPileCard(state.pile)?.rank === "2";
    const effect = state.lastBurned ? "Pile burned" : reset ? "Reset by 2" : "";
    heading = active ? "Your turn" : `${name}’s turn`;
    if (effect) heading = `${effect} · ${active ? "Play again" : `${name} plays again`}`;
    if (!active) hint = `${name} is choosing a move.`;
    else if (phase === "facedown") hint = "Tap a face-down card to flip it.";
    else if (!playableIds.length) hint = "No playable cards. Pick up the pile.";
    else if (selected.length && !canPlay) hint = "You can’t play that. Try an outlined card.";
    else if (canPlay) {
      const rank = cards[0].rank;
      const finalPlay = cards.length === visible.length && !state.deck.length &&
        (phase === "faceup" || !player.faceUpPalace.length) && !player.faceDownPalace.some(Boolean);
      if (finalPlay) hint = "Tap Play to win the round.";
      else if (wouldBurn(cards, state.pile)) hint = "Burn the pile and play again.";
      else if (rank === "2") hint = "Reset the pile and play again.";
      else hint = cards.length === 1 ? `Selected: ${rank}. Tap Play.` : `${cards.length} selected (rank ${rank}). Tap Play.`;
    } else if (reset || !state.pile.length) hint = "Choose any card, then tap Play.";
    else hint = "Choose an outlined card, then tap Play.";
  }
  return {
    active,
    phase,
    playableIds,
    canPlay,
    heading,
    hint
  };
}

// Compare committed turns, so restoring a save never replays its last move.
export function pileChange(before: GameState, after: GameState) {
  if (before.phase !== "playing" || after.phase !== "playing" || before === after) return null;
  const actor = before.players[before.currentPlayerIndex];
  if (after.burnPile.length > before.burnPile.length) {
    return { kind: "burn" as const, card: getTopPileCard(after.burnPile) };
  }
  if (before.pile.length && !after.pile.length) {
    const count = after.players[before.currentPlayerIndex].hand.length - actor.hand.length;
    return {
      kind: "pickup" as const, card: getTopPileCard(before.pile), human: actor.isHuman,
      label: `${actor.isHuman ? "You" : actor.name} took ${count} ${count === 1 ? "card" : "cards"}`,
    };
  }
  if (!actor.isHuman && after.pile.length > before.pile.length) {
    return { kind: "opponent" as const, card: getTopPileCard(after.pile) };
  }
  return null;
}
