import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {run,schema} from "./model.js";
const db=new PGlite();
await db.query(schema);
let version,
  checks = 0;
async function request(action, b = {}, actor = 1, expected = 200) {
  const [status,data]=await run(db,{version,actor,action,...b});
  assert.equal(status,expected,action+" "+data.error);
  if(status===200)version=data.version;
  checks++;
  return data;
}
let initial = await request("state");
let sample = {
  name: "Demo Record",
  dob: "1990-03-04",
  gender: "Female",
  phone: "0700000098",
};
let p = (await request("patient", sample)).result.p;
await request("patient", sample, 1, 400);
await request("visit", { p, doc: 1, version: 1 }, 1, 409);
let s = await request("visit", { p, doc: 1 }),
  v = s.result.v;
assert.equal(s.visits.at(-1).token, "A008");
await request("visit", { p, doc: 1 }, 1, 400);
await request("status", { v, status: "Called" });
await request("status", { v, status: "In consultation" }, 1, 400);
await request("status", { v, status: "In consultation" }, 3);
let chart = { v, complaint: "Example", diagnosis: "Demo", rx: [], final: true };
await request("chart", chart, 4, 400);
await request("chart", chart, 3);
assert.equal((await request("state")).charts.length, 0);
assert.equal((await request("state", {}, 3)).charts.length, 1);
let bill = (
  await request("invoice", { v, total: 1200, items: "Test" })
).bills.at(-1).id;
await request("pay", { bill, amount: 1250, method: "Cash" }, 1, 400);
await request("pay", { bill, amount: 300, method: "Cash" });
await request("pay", { bill, amount: 900, method: "Card" });
let slot = { p, doc: 1, date: "2099-01-01", time: "08:00" };
let a = (await request("booking", slot)).bookings.at(-1).id;
await request("booking", slot, 1, 400);
await request("appointment", { a, status: "Cancelled", reason: "test" });
await request("booking", slot);
let other = (await request("patient", { ...sample, confirm: true })).result.p;
await request("merge", { p: other, other: p, reason: "Test" }, 1, 400);
let merged = await request("merge", { p: other, other: p, reason: "Test" }, 2);
assert.equal(merged.visits.at(-1).p, other);
assert.equal(merged.bills.at(-1).p, other);
console.log(checks + " API checks passed");

await db.close();
import handler from './api/clinic.js';
const res={setHeader(){},status(n){this.code=n;return this},json(x){return x}};
delete process.env.DATABASE_URL;
await handler({method:'POST',headers:{}},res);
assert.equal(res.code,503);
process.env.DATABASE_URL='postgres://unused';
process.env.DEMO_PASSWORD='example-only-not-used';
await handler({method:'POST',headers:{}},res);
assert.equal(res.code,401);
console.log("Missing configuration and missing password rejected");
