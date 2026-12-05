import test from "node:test";
import assert from "node:assert/strict";
import { gameReducer as reduce, initialGame, shuffleCountries } from "../src/game/engine.js";

const a = { name: "A", population: 100 };
const b = { name: "B", population: 50 };
const c = { name: "C", population: 200 };
const start = (pool = [a,b,c]) => reduce(initialGame, { type: "LOADED", pool });
const choose = (s, side) => reduce(s, { type: "CHOOSE", side, round: s.round });
const resolve = s => reduce(s, { type: "RESOLVE", round: s.round });

test("load initializes a playable round", () => {
  const s = start();
  assert.equal(s.phase,"playing");
  assert.equal(s.left,a); assert.equal(s.right,b); assert.equal(s.score,0);
  assert.equal(s.leftKnown,false);
});
test("insufficient data is recoverable", () => {
  const s = start([a]);
  assert.equal(s.phase,"error");
  assert.equal(reduce(s,{type:"RETRY"}).phase,"loading");
});
test("rejected load is recoverable", () => {
  const s = reduce(initialGame,{type:"LOAD_FAILED"});
  assert.equal(s.phase,"error");
  assert.equal(reduce(s,{type:"RETRY"}).phase,"loading");
});
test("multiple choices during reveal are ignored", () => {
  const s = choose(start(),"left");
  assert.equal(s.phase,"revealing");
  assert.equal(choose(s,"right"),s);
  assert.equal(choose(s,"left"),s);
  assert.equal(resolve(s).score,1);
});
test("original challenger rule and known population are preserved", () => {
  const s = resolve(choose(start(),"left"));
  assert.equal(s.left,b); assert.equal(s.right,c); assert.equal(s.nextIndex,3);
  assert.equal(s.score,1); assert.equal(s.bestScore,1); assert.equal(s.leftKnown,true);
});
test("wrong choice ends without adding a point", () => {
  const s = resolve(choose(start(),"right"));
  assert.equal(s.phase,"lost"); assert.equal(s.score,0);
  assert.equal(choose(s,"left"),s);
});
test("last correct choice is a victory with N-1 points", () => {
  const s = resolve(choose(resolve(choose(start(),"left")),"right"));
  assert.equal(s.phase,"won"); assert.equal(s.score,2); assert.equal(s.bestScore,2);
});
test("two-country pool can be won", () => {
  const s = resolve(choose(start([a,b]),"left"));
  assert.equal(s.phase,"won"); assert.equal(s.score,1);
});
test("equal populations accept either choice", () => {
  const equal = {population:a.population};
  for (const side of ["left","right"]) {
    assert.equal(resolve(choose(start([a,equal]),side)).phase,"won");
  }
});
test("restart resets current score, keeps session best and invalidates old events", () => {
  const won = resolve(choose(start([a,b]),"left"));
  const restarted = reduce(won,{type:"RESTART",pool:[b,a]});
  assert.equal(restarted.phase,"playing"); assert.equal(restarted.score,0);
  assert.equal(restarted.bestScore,1); assert.equal(restarted.leftKnown,false);
  assert.equal(reduce(restarted,{type:"RESOLVE",round:won.round}),restarted);
  assert.equal(reduce(restarted,{type:"CHOOSE",round:won.round,side:"left"}),restarted);
});
test("stale or repeated resolution cannot advance another round", () => {
  const first = choose(start(),"left");
  const next = resolve(first);
  assert.equal(resolve(next),next);
  const pending = choose(next,"right");
  assert.equal(reduce(pending,{type:"RESOLVE",round:first.round}),pending);
});
test("shuffle preserves input and country membership", () => {
  const pool = [a,b,c];
  const shuffled = shuffleCountries(pool,()=>0);
  assert.deepEqual(pool,[a,b,c]); assert.deepEqual(shuffled,[b,c,a]);
});
