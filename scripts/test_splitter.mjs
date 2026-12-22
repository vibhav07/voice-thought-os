import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "../app/node_modules/typescript/lib/typescript.js";

// Transpile app/src/lib/localRouter.ts in-memory using TypeScript so we test the exact production code
const routerPath = path.resolve("app/src/lib/localRouter.ts");
const source = fs.readFileSync(routerPath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const dataUrl = `data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`;
const { splitTranscriptIntoClauses, localRouteTranscriptMulti } = await import(dataUrl);

console.log("1. Testing exact 6-item user voice dump...");
const dump =
  "user filing, book tickets for trip on 24th, pack bags, finalize resume, work on depaging and costing, and build a 46 demo";
const clauses = splitTranscriptIntoClauses(dump);
console.log("   Clauses:", clauses);
assert.equal(clauses.length, 6, `Expected 6 clauses, got ${clauses.length}: ${JSON.stringify(clauses)}`);

const thoughts = localRouteTranscriptMulti(dump, { existing_projects: [] });
console.table(
  thoughts.map((t) => ({
    title: t.title,
    domain: t.domain,
    project: t.project_name,
    intent: t.intent,
    due_date: t.due_date,
    provider: t.provider,
  }))
);

assert.equal(thoughts.length, 6, `Expected 6 thoughts, got ${thoughts.length}`);
const ticketThought = thoughts.find((t) => /ticket/i.test(t.title));
const packThought = thoughts.find((t) => /pack/i.test(t.title));
const resumeThought = thoughts.find((t) => /resume/i.test(t.title));
const costingThought = thoughts.find((t) => /depaging/i.test(t.title));
const demoThought = thoughts.find((t) => /demo/i.test(t.title));
const filingThought = thoughts.find((t) => /filing/i.test(t.title));

assert.ok(ticketThought, "Missing ticket thought");
assert.equal(ticketThought.due_date, "24th", `Expected due_date '24th', got ${ticketThought.due_date}`);
assert.equal(ticketThought.domain, "personal");
assert.equal(ticketThought.project_name, "Travel & Trip Planning");

assert.ok(packThought, "Missing pack bags thought");
assert.equal(packThought.domain, "personal");
assert.equal(packThought.project_name, "Travel & Trip Planning");

assert.ok(resumeThought, "Missing resume thought");
assert.equal(resumeThought.domain, "work");
assert.equal(resumeThought.project_name, "Career & Resume");

assert.ok(costingThought, "Missing depaging/costing thought");
assert.match(costingThought.title, /costing/i, "Compound 'depaging and costing' should stay together");
assert.equal(costingThought.domain, "work");

assert.ok(demoThought, "Missing 46 demo thought");
assert.equal(demoThought.domain, "work");

assert.ok(filingThought, "Missing user filing thought");
assert.equal(filingThought.project_name, "US Visa & Filing");

console.log("2. Testing chart prompt is NOT falsely split...");
const chartPrompt = "Plot a bar chart of Q1 10, Q2 20, Q3 30";
const chartThoughts = localRouteTranscriptMulti(chartPrompt);
assert.equal(chartThoughts.length, 1, `Expected 1 chart thought, got ${chartThoughts.length}`);
assert.equal(chartThoughts[0].intent, "chart");

console.log("3. Testing single simple thought...");
const single = localRouteTranscriptMulti("Remind me to email Sarah tomorrow morning");
assert.equal(single.length, 1);
assert.equal(single[0].intent, "reminder");
assert.equal(single[0].due_date, "tomorrow morning");

console.log("\nALL MULTI-THOUGHT SPLITTER TESTS PASSED!");
