import { test } from "node:test";
import assert from "node:assert/strict";
import { readLink, share, shallow } from "../src/study.ts";
import { solved, rotate } from "../src/model.ts";
test("link mantém estado, frente e topo", () => {
  const state = rotate(solved, "B");
  assert.deepEqual(readLink(share(state, 2, 1)), { state, top: 2, front: 1 });
  assert.equal(readLink(share(state, 1, 4)), undefined);
});
test("solução mínima até o limite de profundidade", () => {
  const cube = ["R", "F", "U2"].reduce(rotate, solved);
  assert.equal(shallow(cube, 2).moves, null);
  const moves = shallow(cube).moves!;
  assert.equal(moves.length, 3);
  assert.equal(moves.reduce(rotate, cube), solved);
});
