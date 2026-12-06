import { useEffect, useReducer, useRef } from "react";
import { fetchCountries } from "./api/restCountries";
import { CountryCard } from "./components/CountryCard";
import { gameReducer, initialGame, shuffleCountries } from "./game/engine.js";

const REVEAL_DELAY_MS = 1200;

export default function Game() {
  const [state, dispatch] = useReducer(gameReducer, initialGame);
  const resultButton = useRef(null);
  const { phase, pool, left, right, score, bestScore, leftKnown, round } = state;
  const ended = phase === "won" || phase === "lost";
  const revealing = phase === "revealing";

  useEffect(() => {
    if (phase !== "loading") return;
    let cancelled = false;
    async function load() {
      try {
        const data = await fetchCountries();
        if (!cancelled) dispatch({ type: "LOADED", pool: shuffleCountries(data) });
      } catch {
        if (!cancelled) dispatch({ type: "LOAD_FAILED" });
      }
    }
    load();
    return () => { cancelled = true; };
  }, [phase]);

  useEffect(() => {
    if (!revealing) return;
    const timer = setTimeout(() => dispatch({ type: "RESOLVE", round }), REVEAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [revealing, round]);

  useEffect(() => {
    if (ended) resultButton.current?.focus();
  }, [ended]);

  if (phase === "loading") {
    return (
      <main className="loading-screen" role="status">
        <div className="loader" aria-hidden="true" />
        <p>Cargando países...</p>
      </main>
    );
  }

  if (phase === "error") {
    return (
      <main className="loading-screen">
        <p role="alert">No se pudieron cargar suficientes países.</p>
        <button className="btn btn-primary" onClick={() => dispatch({ type: "RETRY" })}>
          Reintentar
        </button>
      </main>
    );
  }

  const choose = side => dispatch({ type: "CHOOSE", side, round });
  const restart = () => dispatch({ type: "RESTART", pool: shuffleCountries(pool) });

  return (
    <div className="wrapper">
      <header className="top">
        <h1>Country Clash</h1>
        <p>¿Qué país tiene más población?</p>
      </header>

      <main className="board" aria-hidden={ended}>
        <CountryCard
          country={left}
          showPopulation={leftKnown || revealing || ended}
          emphasize={revealing}
          size={360}
          disabled={phase !== "playing"}
          onPick={() => choose("left")}
        />
        <div className="vs">VS</div>
        <CountryCard
          country={right}
          showPopulation={revealing || ended}
          emphasize={revealing}
          size={360}
          disabled={phase !== "playing"}
          onPick={() => choose("right")}
        />
      </main>

      <footer className="footer">
        <div className="score">
          Puntaje: {score} &nbsp;|&nbsp; Mejor: {bestScore}
        </div>
      </footer>

      {ended && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
            <h2 id="result-title">{phase === "won" ? "¡Ganaste!" : "Perdiste"}</h2>
            <p className="modal-sub">
              Puntaje obtenido: <b>{score}</b>
            </p>
            <button ref={resultButton} className="btn btn-primary" onClick={restart}>
              Reiniciar partida
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
