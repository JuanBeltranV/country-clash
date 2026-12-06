import test from "node:test";
import assert from "node:assert/strict";
import { readRecord, saveRecord, RECORD_KEY } from "../src/game/records.js";
const memory = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v) };
};
test("missing record defaults to zero", () => assert.equal(readRecord(memory()), 0));
test("record persists and never decreases", () => {
  const storage = memory();
  assert.equal(saveRecord(storage, 7), true);
  assert.equal(readRecord(storage), 7);
  saveRecord(storage, 2);
  assert.equal(readRecord(storage), 7);
});
test("invalid stored values are ignored", () => {
  const storage = memory();
  for (const value of ["-1","NaN","1.5","", "999999999999999999999","7abc"]) {
    storage.setItem(RECORD_KEY,value);
    assert.equal(readRecord(storage),0);
  }
});
test("blocked storage is non-fatal", () => {
  const storage = {getItem(){throw Error("denied")},setItem(){throw Error("denied")}};
  assert.equal(readRecord(storage),0);
  assert.equal(saveRecord(storage,3),false);
});
test("invalid new score is not written", () => {
  const storage=memory();
  assert.equal(saveRecord(storage,-1),false);
  assert.equal(saveRecord(storage,1.5),false);
  assert.equal(readRecord(storage),0);
});
