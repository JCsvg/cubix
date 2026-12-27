import { share } from "./study";
import { start, keyAction, positionKey } from "./session";
import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  colors,
  faces,
  names,
  inverse,
  rotate,
  solved,
  scrambleMoves,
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
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
// o link vale uma vez: depois o endereço fica limpo e o F5 usa o cubo salvo
function clearHash() {
  if (location.hash)
    history.replaceState(null, "", location.pathname + location.search);
}
const boot = start(location.hash, read(positionKey));
const shared = boot.link;
if (shared) save(orientationKey, { top: shared.top, front: shared.front });
clearHash();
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
    save(orientationKey, selection);
    view.current?.home();
  }
  const [first] = useState(() => boot.position ?? scrambleMoves());
  const [notice, note] = useState(boot.notice);
  // giros pedidos pelo teclado: saem um por vez, na ordem digitada
  const [queue, setQueue] = useState<string[]>([]);
  // vale na hora: duas teclas podem chegar antes de a tela redesenhar
  const turning = useRef(false);
  const [state, set] = useState(first.state);
  const [mixed, mix] = useState<string[]>(first.moves);
  const [phase, split] = useState(0);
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
  useEffect(() => {
    save(positionKey, { state, mixed });
  }, [state, mixed]);
  // link colado na mesma aba
  useEffect(() => {
    function open() {
      const next = start(location.hash, read(positionKey));
      if (next.link) {
        if (turning.current) return location.reload();
        reset(next.link.state);
        orient({ top: next.link.top, front: next.link.front });
        save(orientationKey, { top: next.link.top, front: next.link.front });
      } else note(next.notice);
      clearHash();
    }
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  });
  function shuffle() {
    const { state, moves } = scrambleMoves();
    reset(state);
    mix(moves);
  }
  function reset(s: string) {
    setQueue([]);
    note("");
    mix([]);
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
    mix([]);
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
    if (disabled || turning.current) return;
    turning.current = true;
    lock(true);
    const finish = () => {
      const s = rotate(state, frame.logicalMove(m));
      if (position === undefined) edit(s);
      else {
        set(s);
        seek(position);
        if (position === moves.length) play(false);
      }
      turning.current = false;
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
      const action = keyAction(e, (e.target as Element).tagName);
      if (!action) return;
      if (action === "advance") {
        if (!active) return;
        e.preventDefault();
        if (e.repeat || disabled) return;
        if (auto) play(false);
        else advance();
      } else {
        if (active || painting) return;
        e.preventDefault();
        if (e.repeat || loading) return;
        setQueue((waiting) => [...waiting, action]);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (disabled || active || turning.current || !queue.length) return;
    setQueue((waiting) => waiting.slice(1));
    animate(queue[0]);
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
      timing(data.ms);
      split(data.phase);
      compare(data.comparison);
      keep(data.moves);
      // quando a busca por profundidade acha solução, ela é a mínima
      const short: string[] | null = data.comparison.moves;
      setMoves(short && short.length <= data.moves.length ? short : data.moves);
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
  // vai direto ao começo ou ao fim da solução, sem animar
  function jump(position: number) {
    if (disabled || !active) return;
    play(false);
    let s = state;
    for (let i = step; i < position; i++)
      s = rotate(s, frame.logicalMove(moves[i]));
    for (let i = step; i > position; i--)
      s = rotate(s, frame.logicalMove(inverse(moves[i - 1])));
    set(s);
    seek(position);
  }
  const painting = !active && mode === "Pintar";
  const url = location.href.split(/[?#]/)[0] + share(state, top, front);
  function theme() {
    const root = document.documentElement;
    root.dataset.t = root.dataset.t === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("cubix-theme", root.dataset.t);
    } catch {}
  }
  const kociemba = solution === original;
  return (
    <main>
      <div className="stage">
        <div className="scene">
          <canvas
            ref={canvas}
            aria-label="Cubo interativo. Arraste para mudar o ângulo."
          />
          <small>
            {view.current || !flat
              ? "Arraste para girar a câmera · Role para aproximar"
              : "Vista planificada"}
          </small>
        </div>
        <div
          className="timeline"
          role="progressbar"
          aria-label="Movimentos feitos"
          aria-valuemin={0}
          aria-valuemax={moves.length}
          aria-valuenow={step}
        >
          <span
            style={{
              width: (active ? (100 * step) / moves.length : 0) + "%",
            }}
          />
        </div>
        <div className="player">
          <button
            aria-label="Voltar ao começo"
            disabled={disabled || !step}
            onClick={() => jump(0)}
          >
            ⏮︎
          </button>
          <button
            aria-label="Voltar um movimento"
            disabled={disabled || !step}
            onClick={back}
          >
            ↶
          </button>
          <button
            aria-label={
              !active ? "Resolver" : auto ? "Pausar" : "Tocar a solução"
            }
            disabled={active ? finished : disabled || state === solved}
            onClick={() => (active ? play(!auto) : solve())}
          >
            {auto ? "⏸︎" : "▶︎"}
          </button>
          <button
            aria-label="Avançar um movimento"
            title="Espaço"
            disabled={disabled || auto || !next}
            onClick={advance}
          >
            ↷
          </button>
          <button
            aria-label="Ir ao fim"
            disabled={disabled || !next}
            onClick={() => jump(moves.length)}
          >
            ⏭︎
          </button>
          <select
            aria-label="Velocidade"
            value={speed}
            onChange={(e) => {
              setSpeed(+e.target.value);
              e.currentTarget.blur();
            }}
          >
            {[0.5, 1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
      </div>
      <aside>
        <h1>
          Cubix
          <button onClick={theme}>Claro / escuro</button>
        </h1>

        <h2>Embaralhamento</h2>
        <section>
          <p className="line">
            {mixed.length
              ? mixed.map(frame.visibleMove).join(" ")
              : state === solved
                ? "Cubo montado."
                : "Posição montada à mão, salva ou recebida por link."}
          </p>
          {notice && <p role="alert">{notice}</p>}
          <div className="grid two">
            <button disabled={disabled} onClick={shuffle}>
              Embaralhar
            </button>
            {active && (
              <button disabled={disabled} onClick={() => reset(state)}>
                Editar posição atual
              </button>
            )}
          </div>
        </section>

        <h2>
          {active
            ? "Solução, " +
              moves.length +
              (moves.length === 1 ? " movimento (" : " movimentos (") +
              (kociemba ? "método de Kociemba" : "busca por profundidade") +
              ")"
            : "Solução"}
        </h2>
        <section>
          {active ? (
            <p className="sequence">
              {moves.map((m, i) => (
                <button
                  key={i}
                  className={step === i ? "current" : ""}
                  aria-current={step === i ? "step" : undefined}
                  title="Ir até este movimento"
                  disabled={disabled}
                  onClick={(e) => {
                    jump(i);
                    // depois do clique o espaço volta a avançar
                    if (e.detail) e.currentTarget.blur();
                  }}
                >
                  {m}
                </button>
              ))}
            </p>
          ) : (
            <div className="grid two">
              <button disabled={disabled || state === solved} onClick={solve}>
                {loading
                  ? "Calculando…"
                  : state === solved
                    ? "Cubo resolvido"
                    : "Resolver"}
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
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </section>

        <h2>Fase atual</h2>
        <section>
          <p role="status">
            {!active
              ? "Embaralhe ou pinte o cubo e peça a solução."
              : finished
                ? "Cubo resolvido em " +
                  moves.length +
                  (moves.length === 1 ? " movimento." : " movimentos.")
                : (kociemba
                    ? step < phase
                      ? "Fase 1 de 2: orientar peças. "
                      : "Fase 2 de 2: posicionar peças. "
                    : "Solução mínima. ") +
                  "Movimento " +
                  (step + 1) +
                  " de " +
                  moves.length +
                  "."}
          </p>
          {next && (
            <p>
              {instruction(next)} Centro{" "}
              {colorNames[frame.axes[faces.indexOf(next[0])]].toLowerCase()}.
            </p>
          )}
        </section>

        {teacher && (
          <>
            <h2>Modo professor</h2>
            <section>
              <p>
                {next
                  ? "O giro move quatro cantos e quatro arestas. " +
                    [...state].filter((v, i) => v === solved[i]).length +
                    " adesivos estão na face correta agora. Após o giro serão " +
                    [...rotate(state, frame.logicalMove(next))].filter(
                      (v, i) => v === solved[i],
                    ).length +
                    ". Uma etapa intermediária pode desfazer acertos."
                  : "U, R, F, D, L e B indicam as faces superior, direita, frontal, inferior, esquerda e traseira. O apóstrofo inverte o sentido e 2 indica meia volta."}
              </p>
              <p>
                Kociemba primeiro orienta os cantos e as arestas e leva as
                quatro arestas centrais à camada intermediária. A segunda fase
                usa giros de cima e de baixo e meias-voltas laterais para
                posicionar as peças. A busca por profundidade crescente testa
                caminhos de 0, 1, 2, 3 e 4 giros. A primeira solução encontrada
                nessa busca é mínima quando cada meia-volta conta como um giro.
              </p>
            </section>
          </>
        )}

        {active && (
          <details open={teacher}>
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
                  setMoves(kociemba ? comparison.moves! : original)
                }
              >
                {kociemba ? "Usar solução mínima" : "Usar Kociemba"}
              </button>
            )}
            <p>
              Tempos neste navegador. Para testar os dois métodos, restaure o
              cubo e faça até 4 giros.
            </p>
          </details>
        )}

        <h2>{painting ? "Pintar faces" : "Girar face"}</h2>
        <section>
          {painting ? (
            <>
              <p>
                Escolha uma cor e toque nas peças do cubo ou do desenho. Os
                centros são fixos.
              </p>
              <div className="grid six palette">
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
          ) : (
            <div className="grid six">
              {["", "'"].flatMap((s) =>
                [...faces].map((f) => (
                  <button
                    key={f + s}
                    title={instruction(f + s)}
                    disabled={disabled || active}
                    onClick={() => animate(f + s)}
                  >
                    {f + s}
                  </button>
                )),
              )}
            </div>
          )}
          {!active && !painting && (
            <p className="keys">
              Teclado: U, R, F, D, L e B giram. Com Shift, invertem.
            </p>
          )}
          {!active && (
            <div className="grid two">
              <button
                disabled={disabled || !history.length}
                onClick={() => {
                  set(history.at(-1)!);
                  remember(history.slice(0, -1));
                  mix([]);
                  warn("");
                }}
              >
                Desfazer
              </button>
            </div>
          )}
        </section>

        <h2>Vista</h2>
        <section className="grid two">
          <button
            disabled={disabled}
            aria-pressed={expanded}
            onClick={() => expand(!expanded)}
          >
            Expandida
          </button>
          <button
            disabled={disabled}
            aria-pressed={ghost}
            onClick={() => preview(!ghost)}
          >
            Fantasma
          </button>
          <button aria-pressed={teacher} onClick={() => teach(!teacher)}>
            Modo professor
          </button>
          <button
            disabled={disabled || active}
            aria-pressed={painting}
            onClick={() => changeMode(painting ? "Girar" : "Pintar")}
          >
            Pintar faces
          </button>
          <button onClick={() => view.current?.home()}>Centralizar</button>
          <button disabled={disabled} onClick={() => reset(solved)}>
            Restaurar
          </button>
          {ghost && (
            <p className="wide">
              {next
                ? "As cores menores mostram como as peças ficarão após o próximo giro."
                : "Resolva o cubo para antecipar as cores do próximo movimento."}
            </p>
          )}
        </section>

        <h2>Orientação</h2>
        <section className="grid three" aria-label="Orientação do cubo">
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
        </section>

        <h2>Link desta posição</h2>
        <section>
          <button
            className="link"
            title="Copiar o link"
            disabled={disabled}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                copy("Copiado");
              } catch {
                copy(url);
              }
            }}
          >
            {url.replace(/^https?:\/\//, "")}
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
        </section>

        <details
          open={flat || painting}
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
                      style={{
                        background: colors[faces.indexOf(displayed[n])],
                      }}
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
            As 54 cores são lidas na ordem U, R, F, D, L, B. Cada giro
            reposiciona uma camada de peças e muda a orientação de suas faces. O
            solucionador verifica as combinações das 12 arestas e dos 8 cantos
            antes da busca.
          </p>
          <p>
            O método de Kociemba, implementado pela biblioteca cubejs, primeiro
            orienta as peças e coloca as quatro arestas centrais na camada
            intermediária. Depois posiciona as peças com um conjunto menor de
            movimentos. A sequência pode ter mais movimentos que a solução
            mínima.
          </p>
          <code>
            {[...displayed].map((c) => frame.visibleMove(c)).join("")}
          </code>
        </details>
      </aside>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Cubix />);
