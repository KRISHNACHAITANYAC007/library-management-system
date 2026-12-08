import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

// Use the exact npm ci installation; preserve upstream license and attribution text verbatim.
const root = process.cwd();
const lockBytes = readFileSync(path.join(root, "package-lock.json"));
const lock = JSON.parse(lockBytes);
const target = path.resolve(root, process.argv[2] || "THIRD_PARTY_NOTICES.txt");
const approved = new Set(["MIT", "MIT-0", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause"]);
const entries = Object.entries(lock.packages || {}).filter(([name]) => name !== "").sort(([a], [b]) => a.localeCompare(b));
const problems = [];
const output = [
  "Library Management System — third-party npm notices",
  "Generated from installed packages; each upstream text retains its own terms.",
  "Lockfile SHA-256: " + createHash("sha256").update(lockBytes).digest("hex"),
  "Package entries: " + entries.length, ""
];
const primary = /^(?:(?:mit(?:-0)?|isc|apache(?:-2[._]0)?|bsd(?:-[23]-clause)?)[._ -])?(?:licen[sc]e(?:s)?|copying)(?:[._ -].*)?$/i;
const notice = /^(?:notice(?:s)?|copyright|attribution|third[ _-]?party(?:[ _-]?(?:licen[sc]es?|notices?))?)(?:[._ -].*)?$/i;
function collect(dir, prefix = "", inherited = false) {
  const result = [];
  for (const file of readdirSync(dir, { withFileTypes: true }).sort((a,b)=>a.name.localeCompare(b.name))) {
    if (file.name === "node_modules" || file.name === ".git" || file.isSymbolicLink()) continue;
    const relative = prefix ? prefix + "/" + file.name : file.name;
    const full = path.join(dir, file.name);
    if (file.isDirectory()) {
      result.push(...collect(full, relative, inherited || primary.test(file.name) || notice.test(file.name)));
    } else if (file.isFile() && (inherited || primary.test(file.name) || notice.test(file.name))) {
      if (statSync(full).size > 2 * 1024 * 1024) throw new Error("Oversized notice file: " + relative);
      const text = readFileSync(full, "utf8");
      if (text.includes("\0") || text.includes("\uFFFD") || !text.trim()) throw new Error("Unreadable notice file: " + relative);
      result.push({ relative, text, primary: primary.test(file.name) || relative.split("/").some(part=>primary.test(part)) });
    }
  }
  return result;
}
for (const [location, expected] of entries) {
  if (!/^node_modules\//.test(location) || location.split("/").includes("..")) throw new Error("Unexpected lock path");
  const dir = path.join(root, location);
  const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  if (pkg.version !== expected.version) problems.push(location + ": version mismatch");
  if (!approved.has(expected.license) || pkg.license !== expected.license) problems.push(location + ": license metadata needs review");
  const files = collect(dir);
  if (!files.some(file => file.primary)) {
    // Some packages publish their license in README rather than a standalone file.
    const readmes = readdirSync(dir).filter(name=>/^readme(?:\..+)?$/i.test(name)).sort();
    for (const name of readmes) {
      const file = path.join(dir,name);
      if (!statSync(file).isFile()) continue;
      const text = readFileSync(file,"utf8");
      if (/permission (?:is hereby granted|to use, copy, modify)|redistribution and use in source and binary forms|apache license[\s\S]{0,120}version 2\.0/i.test(text)) {
        files.push({relative:name,text,primary:true});
        break;
      }
    }
  }
  if (!files.some(file => file.primary)) problems.push(location + ": no upstream license text located");
  output.push("=".repeat(72), location + " | " + pkg.name + "@" + pkg.version + " | " + expected.license);
  for (const file of files) output.push("--- " + file.relative + " ---", file.text, "");
}
output.push("Review limits: npm package files only. Base OS/runtime image, browser CI tools, database server, externally supplied catalog images and other distributed materials have separate obligations.");
writeFileSync(target, output.join("\n") + "\n", "utf8");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Third-party notice bundle generated: " + entries.length + " package entries, no missing primary license texts or metadata mismatches.");
}
