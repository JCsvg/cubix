import { faces, rotate, solved } from "./model.ts";
import { validFront } from "./orientation.ts";

export function readLink(hash: string) {
  const query = new URLSearchParams(hash.slice(1));
  const state = query.get("c") || "",
    top = Number(query.get("u")),
    front = Number(query.get("f"));
  if (
    !/^[URFDLB]{54}$/.test(state) ||
    ![...faces].every((x, i) => state[i * 9 + 4] === x) ||
    !Number.isInteger(top) ||
    top < 0 ||
    top > 5 ||
    !validFront(top, front)
  )
    return;
  return { state, top, front };
}
export function share(state: string, top: number, front: number) {
  return (
    "#" + new URLSearchParams({ c: state, u: String(top), f: String(front) })
  );
}
// Pré-calcular a permutação evita reconstruir a geometria da camada a cada tentativa.
const labels = Array.from({ length: 54 }, (_, i) =>
  String.fromCharCode(65 + i),
).join("");
const turns = [...faces].flatMap((f) =>
  ["", "'", "2"].map((s) => {
    const move = f + s;
    return {
      move,
      permutation: [...rotate(labels, move)].map((c) => c.charCodeAt(0) - 65),
    };
  }),
);
export function shallow(state: string, limit = 4) {
  let visited = 0;
  function search(
    s: string,
    left: number,
    previous: string,
  ): string[] | undefined {
    visited++;
    if (s === solved) return [];
    if (!left) return;
    for (const { move, permutation } of turns) {
      if (move[0] === previous) continue;
      const tail = search(
        permutation.map((i) => s[i]).join(""),
        left - 1,
        move[0],
      );
      if (tail) return [move, ...tail];
    }
  }
  for (let d = 0; d <= limit; d++) {
    const moves = search(state, d, "");
    if (moves) return { moves, visited };
  }
  return { moves: null, visited };
}
