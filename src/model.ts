import { Vector3 } from "three";
export const faces = "URFDLB";
export const colors = [
  "#ffffff",
  "#d9362b",
  "#16a05a",
  "#ffd000",
  "#ff8a1f",
  "#1d6fe0",
];
export const names = [
  "superior",
  "direita",
  "frontal",
  "inferior",
  "esquerda",
  "traseira",
];
export const solved = Array.from(faces, (f) => f.repeat(9)).join("");
export const normals = [
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, 1],
  [0, -1, 0],
  [-1, 0, 0],
  [0, 0, -1],
].map((v) => new Vector3(...v));
export const stickers = Array.from({ length: 54 }, (_, i) => {
  const f = Math.floor(i / 9),
    u = (i % 3) - 1,
    v = 1 - Math.floor((i % 9) / 3);
  const xyz = [
    [u, 1, -v],
    [1, v, -u],
    [u, v, 1],
    [u, -1, v],
    [-1, v, u],
    [-u, v, -1],
  ][f];
  return { position: new Vector3(...xyz), normal: normals[f] };
});
export function turn(move: string) {
  return {
    axis: normals[faces.indexOf(move[0])],
    angle: move.endsWith("2")
      ? -Math.PI
      : move.endsWith("'")
        ? Math.PI / 2
        : -Math.PI / 2,
  };
}
export const inverse = (move: string) =>
  move.endsWith("2") ? move : move.endsWith("'") ? move[0] : move + "'";
export function rotate(state: string, move: string) {
  const result = state.split("");
  const { axis, angle } = turn(move);
  const transform = (v: Vector3) =>
    v.clone().applyAxisAngle(axis, angle).round();
  stickers.forEach((s, i) => {
    if (s.position.dot(axis) !== 1) return;
    const position = transform(s.position),
      normal = transform(s.normal);
    const j = stickers.findIndex(
      (o) => o.position.equals(position) && o.normal.equals(normal),
    );
    result[j] = state[i];
  });
  return result.join("");
}
export function scrambleMoves() {
  let state = solved,
    previous = "";
  const moves: string[] = [];
  for (let i = 0; i < 22; i++) {
    const choices = faces.replace(previous, "");
    const face = choices[Math.floor(Math.random() * choices.length)];
    const move = face + ["", "'", "2"][Math.floor(Math.random() * 3)];
    state = rotate(state, move);
    moves.push(move);
    previous = face;
  }
  return { state, moves };
}
export const scramble = () => scrambleMoves().state;
