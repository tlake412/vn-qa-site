import fs from "node:fs";
process.env.DATABASE_URL="postgres://fake";
const { LEADS } = await import("./netlify/functions/lib/leads.js");
fs.writeFileSync("../spec.json", JSON.stringify({ kinds: LEADS }));
