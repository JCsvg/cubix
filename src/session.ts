import { rotate, solved, faces } from "./model.ts";
import { readLink } from "./study.ts";

export const positionKey = "cubix-position-v1";

function readPosition(text: string | null) {
  try {
    const { state, mixed } = JSON.parse(text ?? "");
    if (
      !/^[URFDLB]{54}$/.test(state) ||
      ![...faces].every((f, i) => state[i * 9 + 4] === f)
    )
      return;
    // o embaralhamento só vale se ainda descreve a posição guardada
    const moves: string[] =
      Array.isArray(mixed) &&
      mixed.every((m) => /^[URFDLB]['2]?$/.test(m)) &&
      mixed.reduce(rotate, solved) === state
        ? mixed
        : [];
    return { state: state as string, moves };
  } catch {}
}

// Ordem de abertura: link válido, depois a posição salva, depois um cubo novo.
export function start(hash: string, saved: string | null) {
  const link = readLink(hash);
  if (link)
    return { link, position: { state: link.state, moves: [] }, notice: "" };
  const position = readPosition(saved);
  const notice = new URLSearchParams(hash.slice(1)).has("c")
    ? "Link inválido. Mostrando " +
      (position ? "o cubo salvo." : "um cubo novo.")
    : "";
  return { link, position, notice };
}

// Quando a busca por profundidade acha solução, ela é a mínima.
export function preferred(kociemba: string[], shortest: string[] | null) {
  return shortest && shortest.length <= kociemba.length ? shortest : kociemba;
}

// Devolve "advance", um giro (R, R') ou nada, conforme a tecla e o foco.
export function keyAction(
  e: {
    code: string;
    key: string;
    shiftKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
  },
  focus: string,
) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(SELECT|INPUT|TEXTAREA)$/.test(focus)) return;
  // num botão com foco, o espaço já aperta o próprio botão
  if (e.code === "Space")
    return /^(BUTTON|SUMMARY|A)$/.test(focus) ? undefined : "advance";
  const face = e.key.toUpperCase();
  if (face.length === 1 && faces.includes(face))
    return face + (e.shiftKey ? "'" : "");
}
