import { Vector3 } from "three";
export const faces = "URFDLB";
export const colors = [
  "#f4f4ef",
  "#fc453e",
  "#29d49b",
  "#ffcf35",
  "#ff832a",
  "#4083ff",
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
export function scramble() {
  let value = solved,
    previous = "";
  for (let i = 0; i < 22; i++) {
    const choices = faces.replace(previous, "");
    const face = choices[Math.floor(Math.random() * choices.length)];
    value = rotate(value, face + ["", "'", "2"][Math.floor(Math.random() * 3)]);
    previous = face;
  }
  return value;
}
