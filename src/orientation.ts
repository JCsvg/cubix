import { Matrix4 } from "three";
import { faces, normals, stickers } from "./model.ts";

export const colorNames = [
  "Branco",
  "Vermelho",
  "Verde",
  "Amarelo",
  "Laranja",
  "Azul",
];
export const opposite = (i: number) => (i + 3) % 6;
export function validFront(top: number, front: number) {
  return (
    Number.isInteger(front) &&
    front >= 0 &&
    front < 6 &&
    front !== top &&
    front !== opposite(top)
  );
}
// Mantém o estado do solucionador no referencial original. O eixo X local
// aponta para a direita de quem olha a frente escolhida.
export function orientation(top: number, front: number) {
  if (!Number.isInteger(top) || top < 0 || top >= 6 || !validFront(top, front))
    throw Error("Orientação inválida");
  const up = normals[top],
    forward = normals[front];
  const basis = new Matrix4().makeBasis(up.clone().cross(forward), up, forward);
  const axes = normals.map((n) => {
    const v = n.clone().applyMatrix4(basis);
    return normals.findIndex((a) => a.equals(v));
  });
  const indices = stickers.map(({ position, normal }) => {
    const p = position.clone().applyMatrix4(basis);
    const n = normal.clone().applyMatrix4(basis);
    return stickers.findIndex(
      (s) => s.position.equals(p) && s.normal.equals(n),
    );
  });
  return {
    axes,
    indices,
    display: (s: string) => indices.map((i) => s[i]).join(""),
    logicalMove: (m: string) => faces[axes[faces.indexOf(m[0])]] + m.slice(1),
    visibleMove: (m: string) =>
      faces[axes.indexOf(faces.indexOf(m[0]))] + m.slice(1),
  };
}
