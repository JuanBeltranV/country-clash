// Pure state transitions: one accepted answer and one resolution per round.
export const initialGame = {
  phase: "loading", pool: [], left: null, right: null, nextIndex: 2,
  score: 0, bestScore: 0, leftKnown: false, correct: null, selectedSide: null, round: 0,
};

export function shuffleCountries(countries, random = Math.random) {
  const shuffled = [...countries];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function start(state, pool) {
  if (!Array.isArray(pool) || pool.length < 2) {
    return { ...state, phase: "error", round: state.round + 1 };
  }
  return {
    ...initialGame, phase: "playing", pool,
    left: pool[0], right: pool[1], bestScore: state.bestScore,
    round: state.round + 1,
  };
}

export function gameReducer(state, action) {
  switch (action.type) {
    case "LOADED":
      return state.phase === "loading" ? start(state, action.pool) : state;
    case "LOAD_FAILED":
      return state.phase === "loading" ? { ...state, phase: "error" } : state;
    case "RETRY":
      return state.phase === "error" ? { ...state, phase: "loading" } : state;
    case "RESTART":
      return ["won", "lost"].includes(state.phase) ? start(state, action.pool) : state;
    case "CHOOSE": {
      if (state.phase !== "playing" || action.round !== state.round ||
          !["left", "right"].includes(action.side)) return state;
      const chosen = action.side === "left" ? state.left : state.right;
      const other = action.side === "left" ? state.right : state.left;
      return { ...state, phase: "revealing", selectedSide: action.side, correct: chosen.population >= other.population };
    }
    case "RESOLVE": {
      if (state.phase !== "revealing" || action.round !== state.round) return state;
      if (!state.correct) return { ...state, phase: "lost", correct: null };
      const score = state.score + 1;
      const bestScore = Math.max(state.bestScore, score);
      if (state.nextIndex >= state.pool.length) {
        return { ...state, phase: "won", score, bestScore, correct: null };
      }
      // Preserve the original gameplay: the previous right-hand challenger
      // becomes the next known country, regardless of which choice was correct.
      return {
        ...state, phase: "playing", left: state.right,
        right: state.pool[state.nextIndex], nextIndex: state.nextIndex + 1,
        score, bestScore, leftKnown: true, correct: null, selectedSide: null, round: state.round + 1,
      };
    }
    default:
      return state;
  }
}
