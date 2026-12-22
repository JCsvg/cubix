import Cube from "cubejs";
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
export function validate(state: string) {
  if (
    state.length !== 54 ||
    [..."URFDLB"].some(
      (f, i) => state[i * 9 + 4] !== f || state.split(f).length !== 10,
    )
  )
    throw Error(
      "Cada cor precisa aparecer 9 vezes. Confira o desenho das faces.",
    );
  const cube = Cube.fromString(state);
  if (
    cube.asString() !== state ||
    new Set(cube.cp).size !== 8 ||
    new Set(cube.ep).size !== 12
  )
    throw Error(
      "Há peças repetidas ou cores incompatíveis. Confira as quinas e as arestas.",
    );
  if (
    sum(cube.eo) % 2 ||
    sum(cube.co) % 3 ||
    cube.edgeParity() !== cube.cornerParity()
  )
    throw Error(
      "Configuração impossível. Confira a orientação e a posição das peças.",
    );
  return cube;
}
let ready = false;
export function solve(state: string) {
  const cube = validate(state);
  if (!ready) {
    Cube.initSolver();
    ready = true;
  }
  const sequence = cube.solve();
  if (
    !sequence ||
    cube.move(sequence).asString() !==
      [..."URFDLB"].map((f) => f.repeat(9)).join("")
  )
    throw Error("Solução não encontrada.");
  return sequence.trim().split(/\s+/);
}
