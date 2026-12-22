import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "../app/node_modules/typescript/lib/typescript.js";

function loadTsModule(relPath) {
  const fullPath = path.resolve(relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`);
}

const { splitTranscriptIntoClauses, localRouteTranscriptMulti } = await loadTsModule(
  "app/src/lib/localRouter.ts"
);
const { findMergeTarget, mergeThoughtIntoExisting } = await loadTsModule(
  "app/src/lib/mergeThought.ts"
);

console.log("1. Testing exact 6-item user voice dump...");
const dump =
  "user filing, book tickets for trip on 24th, pack bags, finalize resume, work on depaging and costing, and build a 46 demo";
const clauses = splitTranscriptIntoClauses(dump);
assert.equal(clauses.length, 6, `Expected 6 clauses, got ${clauses.length}`);

const thoughts = localRouteTranscriptMulti(dump, { existing_projects: [] });
assert.equal(thoughts.length, 6);
const sharedRecId = thoughts[0].recording_id;
assert.ok(sharedRecId);
assert.ok(thoughts.every((t) => t.recording_id === sharedRecId && t.recording_transcript === dump));

const ticketThought = thoughts.find((t) => /ticket/i.test(t.title));
const packThought = thoughts.find((t) => /pack/i.test(t.title));
const filingThought = thoughts.find((t) => /filing/i.test(t.title));
assert.equal(ticketThought.due_date, "24th");
assert.equal(ticketThought.project_name, "Travel & Trip Planning");
assert.equal(packThought.title, "Pack Bags for Trip");
assert.equal(filingThought.title, "Complete User Filing");

console.log("2. Testing smart merge into existing US Visa card...");
const existingVisa = {
  id: "demo-1",
  created_at: "2026-12-21T09:15:00.000Z",
  intent: "reminder",
  domain: "personal",
  project_name: "US Visa Application",
  title: "File US Visa Renewal & Gather Docs",
  project_tag: "us-visa",
  summary: "End-to-end US visa renewal plan.",
  action_items: ["Raise visa renewal request on the portal"],
  micro_tasks: [
    { id: "mt-visa-1", title: "Raise visa request on travel portal", duration_min: 15, energy: "low", done: true },
  ],
  related_tags: ["travel", "admin"],
  due_date: "next Thursday",
  mermaid_or_chart_data: null,
  confidence: 0.96,
  raw_transcript: "file US visa renewal",
};

const incomingItems = localRouteTranscriptMulti(
  "Update on US visa: upload passport scan and pay embassy fee by 28th",
  { existing_projects: ["US Visa Application"] }
);
let currentVisa = existingVisa;
let totalAddedCookies = 0;
for (const inc of incomingItems) {
  const target = findMergeTarget(inc, [currentVisa]);
  assert.equal(target?.id, "demo-1", `Expected clause '${inc.title}' to match existing US Visa card`);
  const res = mergeThoughtIntoExisting(target, inc);
  currentVisa = res.merged;
  totalAddedCookies += res.addedCookies;
}
assert.ok(totalAddedCookies >= 2, `Expected >=2 new cookies appended, got ${totalAddedCookies}`);
assert.equal(currentVisa.due_date, "by 28th", "Expected due date updated to 'by 28th'");
assert.equal(currentVisa.micro_tasks[0].done, true, "Expected completed cookie state preserved");

console.log("3. Testing unrelated thought does NOT falsely merge...");
const grocery = localRouteTranscriptMulti("buy groceries", { existing_projects: ["US Visa Application"] })[0];
assert.equal(findMergeTarget(grocery, [existingVisa]), null, "Groceries must create a new card");

console.log("4. Testing explicit LLM merge_into_thought_id...");
const explicit = { ...grocery, merge_into_thought_id: "demo-1" };
assert.equal(findMergeTarget(explicit, [existingVisa])?.id, "demo-1");

console.log("5. Testing chart prompt is NOT falsely split...");
const chartThoughts = localRouteTranscriptMulti("Plot a bar chart of Q1 10, Q2 20, Q3 30");
assert.equal(chartThoughts.length, 1);
assert.equal(chartThoughts[0].intent, "chart");

console.log("6. Testing dynamic project naming...");
const unknown = localRouteTranscriptMulti("configure kubernetes ingress controller", { existing_projects: [] });
assert.notEqual(unknown[0].project_name, "General Inbox");

console.log("\nALL MULTI-THOUGHT, GENERATIVE & SMART-MERGE TESTS PASSED!");
