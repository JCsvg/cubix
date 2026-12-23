import { readLink, share } from "./study";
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
const shared = readLink(location.hash);
function initialOrientation() {
  if (shared) return { top: shared.top, front: shared.front };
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
  const [state, set] = useState(() => shared?.state ?? scramble());
  const [expanded, expand] = useState(false),
    [ghost, preview] = useState(false),
    [teacher, teach] = useState(false);
  const [link, copy] = useState("");
  const [comparison, compare] = useState<{
    moves: string[] | null;
    visited: number;
    ms: number;
  }>();
  const [runtime, timing] = useState(0);
  const [original, keep] = useState<string[]>([]);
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
    view.current?.paint(displayed, next, expanded, ghost);
  }, [displayed, next, expanded, ghost]);
  useEffect(() => {
    copy("");
  }, [state, top, front]);
  function reset(s: string) {
    worker.current?.terminate();
    worker.current = null;
    compare(undefined);
    keep([]);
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
      if (data.comparison) {
        compare(data.comparison);
        return;
      }
      wait(false);
      if (data.error) {
        warn(data.error);
        return;
      }
      timing(data.ms);
      keep(data.moves);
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
          <i aria-hidden="true">
            {[1, 2, 0, 4, 3, 5, 5, 0, 1].map((c, i) => (
              <b key={i} style={{ background: colors[c] }} />
            ))}
          </i>
          Cubix
        </strong>
        <span>Laboratório 3D</span>
        <button disabled={disabled} onClick={() => reset(scramble())}>
          Embaralhar
        </button>
        <button disabled={disabled} onClick={() => reset(solved)}>
          Restaurar
        </button>
      </header>
      <div className="study">
        <button
          disabled={disabled}
          onClick={async () => {
            const url = location.href.split("#")[0] + share(state, top, front);
            try {
              await navigator.clipboard.writeText(url);
              copy("Copiado");
            } catch {
              copy(url);
            }
          }}
        >
          Compartilhar cubo
        </button>
        <button
          disabled={disabled}
          aria-pressed={expanded}
          onClick={() => expand(!expanded)}
        >
          Vista expandida
        </button>
        <button
          disabled={disabled}
          aria-pressed={ghost}
          onClick={() => preview(!ghost)}
        >
          Modo fantasma
        </button>
        <button aria-pressed={teacher} onClick={() => teach(!teacher)}>
          Modo professor
        </button>
        {link === "Copiado" ? (
          <small>Link copiado</small>
        ) : (
          link && (
            <input
              aria-label="Link do cubo"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
          )
        )}
      </div>
      {ghost && (
        <p>
          {next
            ? "As cores menores mostram como as peças ficarão após o próximo giro."
            : "Resolva o cubo para antecipar as cores do próximo movimento."}
        </p>
      )}
      {teacher && (
        <div className="lesson">
          <b>
            {next
              ? "Passo " + (step + 1) + " · " + next
              : "Como ler uma solução"}
          </b>
          <p>
            {next
              ? instruction(next) +
                " Olhe diretamente para o centro " +
                colorNames[frame.axes[faces.indexOf(next[0])]].toLowerCase() +
                ". O giro move quatro cantos e quatro arestas. " +
                [...state].filter((v, i) => v === solved[i]).length +
                " adesivos estão na face correta agora. Após o giro serão " +
                [...rotate(state, frame.logicalMove(next))].filter(
                  (v, i) => v === solved[i],
                ).length +
                ". Uma etapa intermediária pode desfazer acertos."
              : "U, R, F, D, L e B indicam as faces superior, direita, frontal, inferior, esquerda e traseira. O apóstrofo inverte o sentido e 2 indica meia volta."}
          </p>
          <p>
            Kociemba primeiro orienta os cantos e as arestas e leva as quatro
            arestas centrais à camada intermediária. A segunda fase usa giros de
            cima e de baixo e meias-voltas laterais para posicionar as peças. A
            busca por profundidade crescente testa caminhos de 0, 1, 2, 3 e 4
            giros. A primeira solução encontrada nessa busca é mínima quando
            cada meia-volta conta como um giro.
          </p>
        </div>
      )}
      {active && (
        <details className="lesson" open={teacher}>
          <summary>Comparar algoritmos</summary>
          <p>
            Kociemba · {original.length} movimentos · {runtime.toFixed(1)} ms,
            incluindo preparo.
          </p>
          <p>
            Profundidade crescente ·{" "}
            {comparison
              ? (comparison.moves
                  ? comparison.moves.length + " movimentos"
                  : "sem solução em até 4 giros") +
                " · " +
                comparison.visited +
                " estados visitados · " +
                comparison.ms.toFixed(1) +
                " ms"
              : "calculando…"}
          </p>
          {comparison?.moves && step === 0 && (
            <button
              disabled={disabled || auto}
              onClick={() =>
                setMoves(solution === original ? comparison.moves! : original)
              }
            >
              {solution === original ? "Usar solução mínima" : "Usar Kociemba"}
            </button>
          )}
          <p>
            Tempos neste navegador. Para testar os dois métodos, restaure o cubo
            e faça até 4 giros.
          </p>
        </details>
      )}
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
          <h1>
            {finished
              ? "Cubo resolvido"
              : active
                ? "Passo a passo"
                : "Embaralhe ou pinte"}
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
                          style={{ background: palette[i] }}
                          onClick={() => animate(f + s)}
                        >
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
                    style={{ background: palette[faces.indexOf(next[0])] }}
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
