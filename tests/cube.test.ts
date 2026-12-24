import test from "node:test";
import assert from "node:assert/strict";
import Cube from "cubejs";
import { rotate, inverse, solved, faces, scramble } from "../src/model.ts";
import { validate, solve, phaseOne } from "../src/solver.ts";
test("18 rotações 3D batem com a notação do solucionador", () => {
  const state = scramble();
  for (const f of faces)
    for (const suffix of ["", "'", "2"]) {
      const move = f + suffix;
      const next = rotate(state, move);
      assert.equal(next, Cube.fromString(state).move(move).asString());
      assert.equal(rotate(next, inverse(move)), state);
    }
});
test("rejeita uma cor extra, uma aresta invertida e permutação impossível", () => {
  assert.throws(() => validate("R" + solved.slice(1)));
  for (const [i, j] of [
    [7, 19],
    [19, 10],
  ]) {
    const v = [...solved];
    [v[i], v[j]] = [v[j], v[i]];
    assert.throws(() => validate(v.join("")));
  }
});
test("resolve a partir das cores sem consultar o histórico", () => {
  for (let i = 0; i < 3; i++) {
    const s = scramble();
    assert.equal(solve(s).reduce(rotate, s), solved);
  }
});
import { orientation, validFront, opposite } from "../src/orientation.ts";
test("24 orientações preservam os centros opostos e os 18 movimentos físicos", () => {
  const state = scramble(),
    seen = new Set<string>();
  for (let top = 0; top < 6; top++)
    for (let front = 0; front < 6; front++) {
      if (!validFront(top, front)) {
        assert.throws(() => orientation(top, front));
        continue;
      }
      const frame = orientation(top, front);
      seen.add(frame.axes.join(""));
      assert.equal(new Set(frame.indices).size, 54);
      assert.equal(frame.display(state)[4], faces[top]);
      assert.equal(frame.display(state)[31], faces[opposite(top)]);
      assert.equal(frame.display(state)[22], faces[front]);
      for (const f of faces)
        for (const suffix of ["", "'", "2"]) {
          const move = f + suffix;
          const real = frame.logicalMove(move);
          assert.equal(frame.visibleMove(real), move);
          assert.equal(
            frame.display(rotate(state, real)),
            rotate(frame.display(state), move),
          );
        }
    }
  assert.equal(seen.size, 24);
});
test("a fase 2 só usa U, D e meias-voltas", () => {
  for (let i = 0; i < 3; i++) {
    const s = scramble(),
      moves = solve(s);
    for (const move of moves.slice(phaseOne(s, moves)))
      assert.match(move, /^([UD]|[RFLB]2)/);
  }
});
