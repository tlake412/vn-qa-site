// Test stand-in: same call shape as neon(), backed by PGlite (real Postgres in WASM).
import { PGlite } from "@electric-sql/pglite";
let db;
export function neon() {
  db ??= new PGlite();
  const mk = (strings, values) => {
    let text = strings[0];
    for (let i = 0; i < values.length; i++) text += "$" + (i + 1) + strings[i + 1];
    const run = async () => (await db.query(text, values)).rows;
    return { run, then: (a, b) => run().then(a, b), catch: (b) => run().catch(b) };
  };
  const sql = (s, ...v) => mk(s, v);
  sql.transaction = async (qs) => {
    const out = [];
    await db.exec("begin");
    try { for (const q of qs) out.push(await q.run()); await db.exec("commit"); }
    catch (e) { await db.exec("rollback"); throw e; }
    return out;
  };
  sql.exec = (t) => db.exec(t);
  return sql;
}
