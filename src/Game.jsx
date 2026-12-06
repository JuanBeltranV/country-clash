import { useEffect, useReducer, useRef } from "react";
import { fetchCountries } from "./api/restCountries";
import { CountryCard } from "./components/CountryCard";
import { gameReducer, initialGame, shuffleCountries } from "./game/engine.js";

import { readRecord, saveRecord } from "./game/records.js";

const REVEAL_DELAY_MS = 1200;

function restoreGame() {
  try { return { ...initialGame, bestScore: readRecord(window.localStorage) }; }
  catch { return initialGame; }
}


export default function Game() {
  const [state, dispatch] = useReducer(gameReducer, undefined, restoreGame);
  const resultButton = useRef(null);
  const firstCard = useRef(null);
  const keyboardUsed = useRef(false);
  const shouldRestoreFocus = useRef(false);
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

  useEffect(() => {
    try { saveRecord(window.localStorage, bestScore); } catch { /* storage may be unavailable */ }
  }, [bestScore]);

  useEffect(() => {
    if (phase !== "playing") return;
    if (shouldRestoreFocus.current || keyboardUsed.current) {
      firstCard.current?.focus({ preventScroll: true });
      shouldRestoreFocus.current = false;
    }
    function onKey(event) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
      const stacked = window.matchMedia("(max-aspect-ratio: 4/5)").matches;
      const side = event.key === "1" || (stacked ? event.key === "ArrowUp" : event.key === "ArrowLeft") ? "left"
        : event.key === "2" || (stacked ? event.key === "ArrowDown" : event.key === "ArrowRight") ? "right" : null;
      if (!side) return;
      event.preventDefault();
      keyboardUsed.current = true;
      dispatch({ type: "CHOOSE", side, round });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, round]);

  function trapResultFocus(event) {
    if (event.key === "Tab") {
      event.preventDefault();
      resultButton.current?.focus();
    }
  }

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
  const restart = () => {
    shouldRestoreFocus.current = true;
    dispatch({ type: "RESTART", pool: shuffleCountries(pool) });
  };
  const result = revealing ? (state.correct ? "¡Correcto!" : "Incorrecto") : "";
  const populationText = revealing ? `${left.name.common}: ${left.population.toLocaleString("es-CL")}; ${right.name.common}: ${right.population.toLocaleString("es-CL")} habitantes.` : "";

  return (
    <div className="wrapper">
      <header className="top">
        <h1>Country Clash</h1>
        <p>¿Qué país tiene más población?</p>
      </header>

      <main className="board" aria-hidden={ended} inert={ended}>
        <CountryCard
          country={left}
          buttonRef={firstCard}
          outcome={revealing && state.selectedSide === "left" ? (state.correct ? "correct" : "incorrect") : ""}
          showPopulation={leftKnown || revealing || ended}
          emphasize={revealing}
          size={360}
          disabled={phase !== "playing"}
          onPick={() => choose("left")}
        />
        <div className="vs" aria-hidden="true">VS</div>
        <CountryCard
          country={right}
          outcome={revealing && state.selectedSide === "right" ? (state.correct ? "correct" : "incorrect") : ""}
          showPopulation={revealing || ended}
          emphasize={revealing}
          size={360}
          disabled={phase !== "playing"}
          onPick={() => choose("right")}
        />
      </main>

      <footer className="footer">
        <div className="score" aria-live="polite" aria-atomic="true">
          Puntaje: {score} &nbsp;|&nbsp; Mejor: {bestScore}
        </div>
      </footer>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{result} {populationText}</div>

      {ended && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="result-title" onKeyDown={trapResultFocus}>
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
