import { test } from "node:test";
import assert from "node:assert/strict";
import { start, keyAction, preferred } from "../src/session.ts";
import { share, shallow } from "../src/study.ts";
import { solved, rotate } from "../src/model.ts";

const mixed = ["R", "U"];
const state = mixed.reduce(rotate, solved);
const saved = JSON.stringify({ state, mixed });

test("recarregar mantém a posição e o embaralhamento", () => {
  assert.deepEqual(start("", saved).position, { state, moves: mixed });
  const moved = JSON.stringify({ state: rotate(state, "F"), mixed });
  assert.deepEqual(start("", moved).position?.moves, []);
  assert.equal(start("", "{").position, undefined);
  assert.equal(start("", null).position, undefined);
});
test("link válido vale mais que a posição salva", () => {
  const other = rotate(solved, "B");
  const boot = start(share(other, 0, 2), saved);
  assert.equal(boot.position?.state, other);
  assert.equal(boot.notice, "");
});
test("link inválido avisa e usa a posição salva", () => {
  const boot = start("#c=XYZ&u=0&f=2", saved);
  assert.equal(boot.position?.state, state);
  assert.equal(boot.notice, "Link inválido. Mostrando o cubo salvo.");
  assert.match(start("#c=1", null).notice, /cubo novo/);
  assert.equal(start("#secao", null).notice, "");
});
test("espaço não atropela botão com foco, letras giram", () => {
  const key = (code: string, k: string, extra = {}) => ({
    code,
    key: k,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...extra,
  });
  assert.equal(keyAction(key("Space", " "), "BODY"), "advance");
  assert.equal(keyAction(key("Space", " "), "BUTTON"), undefined);
  assert.equal(keyAction(key("KeyR", "r"), "BUTTON"), "R");
  assert.equal(keyAction(key("KeyR", "R", { shiftKey: true }), "BODY"), "R'");
  assert.equal(
    keyAction(key("KeyR", "r", { ctrlKey: true }), "BODY"),
    undefined,
  );
  assert.equal(keyAction(key("KeyL", "l"), "SELECT"), undefined);
  assert.equal(keyAction(key("KeyX", "x"), "BODY"), undefined);
});
test("a solução mínima vem escolhida quando existe", () => {
  const long = ["U", "R", "F", "D", "L", "B", "U", "R", "F"];
  const short = shallow(state).moves;
  assert.equal(short?.length, 2);
  assert.deepEqual(preferred(long, short), short);
  assert.equal(preferred(long, null), long);
});
