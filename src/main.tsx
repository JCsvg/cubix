import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  colors,
  faces,
  names,
  inverse,
  rotate,
  solved,
  scramble,
} from "./model";
import { orientation, colorNames, validFront, opposite } from "./orientation";
import { createScene } from "./scene";
import "./style.css";

function instruction(m: string) {
  const angle = m.endsWith("2")
    ? "180°"
    : m.endsWith("'")
      ? "90° no sentido anti-horário"
      : "90° no sentido horário";
  return "Gire a face " + names[faces.indexOf(m[0])] + " " + angle + ".";
}
const orientationKey = "cubix-orientation-v1";
function initialOrientation() {
  try {
    const { top, front } = JSON.parse(
      localStorage.getItem(orientationKey) ?? "{}",
    );
    if (Number.isInteger(top) && top >= 0 && top < 6 && validFront(top, front))
      return { top: Number(top), front: Number(front) };
  } catch {}
  return { top: 0, front: 2 };
}
function Cubix() {
  const [{ top, front }, orient] = useState(initialOrientation);
  const frame = useMemo(() => orientation(top, front), [top, front]);
  function setAxes(up: number, facing: number) {
    const selection = {
      top: up,
      front: validFront(up, facing)
        ? facing
        : [2, 0, 1].find((n) => validFront(up, n))!,
    };
    orient(selection);
    try {
      localStorage.setItem(orientationKey, JSON.stringify(selection));
    } catch {}
    view.current?.home();
  }
  const [state, set] = useState(scramble);
  const [mode, changeMode] = useState("Girar");
  const [brush, select] = useState("F");
  const [history, remember] = useState<string[]>([]);
  const [solution, setMoves] = useState<string[]>([]);
  const moves = solution.map(frame.visibleMove);
  const displayed = frame.display(state);
  const palette = frame.axes.map((i) => colors[i]);
  const [step, seek] = useState(0);
  const [loading, wait] = useState(false);
  const [auto, play] = useState(false);
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const [speed, setSpeed] = useState(1);
  const [flat, showFlat] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof createScene> | null>(null);
  const worker = useRef<Worker | null>(null);
  const onTile = useRef<(i: number) => void>(() => {});
  const next = moves[step];
  const disabled = busy || loading;
  const active = !!moves.length;
  const finished = active && !next;
  useLayoutEffect(() => {
    try {
      view.current = createScene(canvas.current!, (i) => onTile.current(i));
    } catch {
      showFlat(true);
    }
    return () => {
      view.current?.dispose();
      worker.current?.terminate();
    };
  }, []);
  useLayoutEffect(() => {
    view.current?.paint(displayed, next);
  }, [displayed, next]);
  function reset(s: string) {
    set(s);
    seek(0);
    setMoves([]);
    play(false);
    warn("");
    remember([]);
    changeMode("Girar");
  }
  function edit(s: string) {
    if (disabled || active || s === state) return;
    remember([...history, state]);
    set(s);
    warn("");
  }
  function paint(i: number) {
    if (i % 9 === 4) return;
    const tile = frame.indices[i];
    edit(state.slice(0, tile) + brush + state.slice(tile + 1));
  }
  onTile.current = (i) => {
    if (mode === "Pintar") paint(i);
  };
  function animate(m: string, position?: number) {
    if (disabled) return;
    lock(true);
    const finish = () => {
      const s = rotate(state, frame.logicalMove(m));
      if (position === undefined) edit(s);
      else {
        set(s);
        seek(position);
        if (position === moves.length) play(false);
      }
      lock(false);
    };
    if (view.current)
      view.current.animate(
        m,
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : 580 / speed,
        finish,
      );
    else finish();
  }
  function advance() {
    if (next) animate(next, step + 1);
  }
  function back() {
    play(false);
    if (step) animate(inverse(moves[step - 1]), step - 1);
  }
  useEffect(() => {
    if (auto && !disabled && next) {
      const t = setTimeout(advance, 400 / speed);
      return () => clearTimeout(t);
    }
  });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.code !== "Space" ||
        !active ||
        e.target instanceof HTMLSelectElement
      )
        return;
      e.preventDefault();
      if (e.repeat || disabled) return;
      if (auto) play(false);
      else advance();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function solve() {
    if (disabled || state === solved) return;
    wait(true);
    warn("");
    const thread = (worker.current ??= new Worker(
      new URL("./worker.ts", import.meta.url),
      { type: "module" },
    ));
    thread.onmessage = ({ data }) => {
      wait(false);
      if (data.error) {
        warn(data.error);
        return;
      }
      setMoves(data.moves);
      seek(0);
      remember([]);
      changeMode("Girar");
    };
    thread.onerror = () => {
      thread.terminate();
      worker.current = null;
      wait(false);
      warn("Falha ao carregar o solucionador. Tente novamente.");
    };
    thread.postMessage(state);
  }
  return (
    <main>
      <header>
        <strong>
          <i /> Cubix
        </strong>
        <span>Laboratório 3D</span>
        <button disabled={disabled} onClick={() => reset(scramble())}>
          Embaralhar
        </button>
        <button disabled={disabled} onClick={() => reset(solved)}>
          Restaurar
        </button>
      </header>
      <div className="layout">
        <section className="stage">
          <div className="toolbar">
            <span>3 × 3 × 3</span>
            <button onClick={() => view.current?.home()}>Centralizar</button>
          </div>
          <canvas
            ref={canvas}
            aria-label="Cubo interativo. Arraste para mudar o ângulo."
          />
          <div className="axes" role="group" aria-label="Orientação do cubo">
            {(
              [
                ["Em cima", top],
                ["Embaixo", opposite(top)],
                ["Frente", front],
              ] as const
            ).map(([label, value], i) => (
              <label key={label}>
                <span>
                  <i style={{ background: colors[value] }} />
                  {label}
                </span>
                <select
                  aria-label={label}
                  disabled={disabled || auto}
                  value={value}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (i === 2) setAxes(top, n);
                    else setAxes(i === 0 ? n : opposite(n), front);
                    e.currentTarget.blur();
                  }}
                >
                  {colorNames.map((name, j) =>
                    i === 2 && !validFront(top, j) ? null : (
                      <option key={j} value={j}>
                        {name}
                      </option>
                    ),
                  )}
                </select>
              </label>
            ))}
          </div>
          <small>
            {view.current || !flat
              ? "Arraste para girar a câmera · Role para aproximar"
              : "Vista planificada"}
          </small>
        </section>
        <section className="controls">
          <div className="eyebrow">
            {active ? "RESOLUÇÃO GUIADA" : "CONFIGURAÇÃO"}
          </div>
          <h1>
            {finished
              ? "Cubo resolvido"
              : active
                ? "Passo a passo"
                : "Prepare o cubo"}
          </h1>
          {!active ? (
            <>
              <div className="switch">
                {["Girar", "Pintar"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={mode === m}
                    disabled={disabled}
                    onClick={() => changeMode(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {mode === "Girar" ? (
                <>
                  <p>
                    Escolha uma face. O apóstrofo indica um giro anti-horário,
                    olhando de frente para ela.
                  </p>
                  <div className="turns">
                    {["", "'"].flatMap((s) =>
                      [...faces].map((f, i) => (
                        <button
                          key={f + s}
                          title={instruction(f + s)}
                          disabled={disabled}
                          onClick={() => animate(f + s)}
                        >
                          <i style={{ background: palette[i] }} />
                          {f + s}
                        </button>
                      )),
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Escolha uma cor e toque nas peças do cubo ou do desenho. Os
                    centros são fixos.
                  </p>
                  <div className="palette">
                    {[...faces].map((f, i) => (
                      <button
                        key={f}
                        disabled={disabled}
                        aria-pressed={brush === faces[frame.axes[i]]}
                        aria-label={
                          "Cor da face " +
                          names[i] +
                          ", " +
                          colorNames[frame.axes[i]]
                        }
                        style={{ background: palette[i] }}
                        onClick={() => select(faces[frame.axes[i]])}
                      >
                        {state.split(faces[frame.axes[i]]).length - 1}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                className="undo"
                disabled={disabled || !history.length}
                onClick={() => {
                  set(history.at(-1)!);
                  remember(history.slice(0, -1));
                  warn("");
                }}
              >
                ↶ Desfazer
              </button>
              {error && <p role="alert">{error}</p>}
              <button
                className="primary"
                disabled={disabled || state === solved}
                onClick={solve}
              >
                {loading
                  ? "Calculando…"
                  : state === solved
                    ? "Cubo resolvido"
                    : "▶  Resolver"}
              </button>
              {loading && (
                <button
                  onClick={() => {
                    worker.current?.terminate();
                    worker.current = null;
                    wait(false);
                  }}
                >
                  Cancelar
                </button>
              )}
            </>
          ) : (
            <>
              <div className="progress">
                <span style={{ width: (100 * step) / moves.length + "%" }} />
              </div>
              <p role="status">
                {step} de {moves.length} movimentos
              </p>
              {next && (
                <>
                  <div
                    className="notation"
                    style={{ color: palette[faces.indexOf(next[0])] }}
                  >
                    {next}
                  </div>
                  <p>
                    {instruction(next)} Centro{" "}
                    {colorNames[
                      frame.axes[faces.indexOf(next[0])]
                    ].toLowerCase()}
                    .
                  </p>
                </>
              )}
              <div className="sequence">
                {moves.map((m, i) => (
                  <span
                    key={i}
                    className={step === i ? "current" : step > i ? "past" : ""}
                  >
                    {m}
                  </span>
                ))}
              </div>
              <div className="actions">
                <button disabled={disabled || !step} onClick={back}>
                  Voltar
                </button>
                <button disabled={finished} onClick={() => play(!auto)}>
                  {auto ? "Pausar" : "Automático"}
                </button>
                <select
                  aria-label="Velocidade"
                  value={speed}
                  onChange={(e) => setSpeed(+e.target.value)}
                >
                  {[0.5, 1, 2, 4].map((v) => (
                    <option key={v} value={v}>
                      {v}×
                    </option>
                  ))}
                </select>
              </div>
              {finished ? (
                <button
                  className="primary"
                  disabled={disabled}
                  onClick={() => reset(scramble())}
                >
                  Novo cubo
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={disabled || auto}
                  onClick={advance}
                >
                  Avançar <kbd>Espaço</kbd>
                </button>
              )}
              <button
                disabled={disabled}
                className="undo"
                onClick={() => reset(state)}
              >
                Editar posição atual
              </button>
            </>
          )}
        </section>
      </div>
      <details
        open={flat || mode === "Pintar"}
        onToggle={(e) => showFlat(e.currentTarget.open)}
      >
        <summary>Faces planificadas</summary>
        <div className="net">
          {[...faces].map((f, i) => (
            <div
              key={f}
              style={{
                gridArea: ["1/2", "2/3", "2/2", "3/2", "2/1", "2/4"][i],
              }}
            >
              {Array.from({ length: 9 }, (_, j) => {
                const n = i * 9 + j;
                return (
                  <button
                    key={j}
                    disabled={
                      disabled || active || mode !== "Pintar" || j === 4
                    }
                    aria-label={
                      names[i] +
                      " " +
                      (j + 1) +
                      ", " +
                      colorNames[faces.indexOf(displayed[n])]
                    }
                    style={{ background: colors[faces.indexOf(displayed[n])] }}
                    onClick={() => paint(n)}
                  >
                    {j === 4 ? f : ""}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>Como funciona?</summary>
        <p>
          As 54 cores são lidas na ordem U, R, F, D, L, B. Cada giro reposiciona
          uma camada de peças e muda a orientação de suas faces. O solucionador
          verifica as combinações das 12 arestas e dos 8 cantos antes da busca.
        </p>
        <p>
          O método de Kociemba, implementado pela biblioteca cubejs, primeiro
          orienta as peças e coloca as quatro arestas centrais na camada
          intermediária. Depois posiciona as peças com um conjunto menor de
          movimentos. A sequência pode ter mais movimentos que a solução mínima.
        </p>
        <code>{[...displayed].map((c) => frame.visibleMove(c)).join("")}</code>
      </details>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Cubix />);
