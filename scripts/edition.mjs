#!/usr/bin/env node
// Single-source edition tooling for peepDPI.
//
//   node scripts/edition.mjs build <turkey|global> [extra tauri build args]
//       Builds the installer of one edition from this repository.
//   node scripts/edition.mjs export-global <path-to-peepDPI-Global-checkout>
//       Rewrites the Global repository's files from this repository.
//
// The Turkey edition is the plain source. The Global edition is the same source
// with the overrides in editions/global/edition.json, the "global" cargo feature,
// VITE_EDITION=global, and the Global repository's own files in editions/global/repo.

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLOBAL_DIR = path.join(ROOT, "editions", "global");
const GLOBAL_REPO_FILES = path.join(GLOBAL_DIR, "repo");
const GLOBAL_REMOTE = /github\.com[:/]peepDPI\/peepDPI-Global(\.git)?$/i;

// Paths owned by each repository itself, never copied from this one.
const REPO_OWN_PATHS = ["README.md", "SECURITY.md", "LICENSE", ".github/", "docs/"];
// Single-source tooling that only lives in this repository.
const SOURCE_ONLY_PATHS = ["editions/", "scripts/"];

function fail(message) {
  console.error(`edition: ${message}`);
  process.exit(1);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function globalOverrides() {
  return readJson(path.join(GLOBAL_DIR, "edition.json"));
}

/** Returns the full Global tauri.conf.json derived from the Turkey one. */
function globalTauriConfig() {
  const base = readJson(path.join(ROOT, "src-tauri", "tauri.conf.json"));
  const o = globalOverrides();
  const windows = base.app?.windows;
  if (!Array.isArray(windows) || windows.length !== 1) fail("expected exactly one window in tauri.conf.json");
  if (!base.bundle?.windows?.nsis) fail("expected bundle.windows.nsis in tauri.conf.json");
  base.productName = o.productName;
  base.identifier = o.identifier;
  windows[0].title = o.windowTitle;
  base.bundle.windows.nsis.languages = o.nsisLanguages;
  return base;
}

function replaceOnce(text, pattern, replacement, label) {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"));
  if (!matches || matches.length !== 1) fail(`expected one match for ${label}, found ${matches ? matches.length : 0}`);
  return text.replace(pattern, replacement);
}

/** Global versions of the files whose content differs by edition. */
const GLOBAL_TRANSFORMS = {
  // Line edits keep the file's formatting; the result is checked against globalTauriConfig().
  "src-tauri/tauri.conf.json": (text) => {
    const o = globalOverrides();
    text = replaceOnce(text, /"productName": "peepDPI",/, `"productName": ${JSON.stringify(o.productName)},`, "productName");
    text = replaceOnce(text, /"identifier": "com\.peepdpi\.desktop",/, `"identifier": ${JSON.stringify(o.identifier)},`, "identifier");
    text = replaceOnce(text, /"title": "peepDPI",/, `"title": ${JSON.stringify(o.windowTitle)},`, "window title");
    text = replaceOnce(
      text,
      /"languages": \["Turkish", "English"\],/,
      `"languages": [${o.nsisLanguages.map((l) => JSON.stringify(l)).join(", ")}],`,
      "nsis languages",
    );
    if (JSON.stringify(JSON.parse(text)) !== JSON.stringify(globalTauriConfig())) {
      fail("Global tauri.conf.json line edits do not match the expected configuration");
    }
    return text;
  },
  "src-tauri/Cargo.toml": (text) => {
    const o = globalOverrides();
    text = replaceOnce(text, /^default = \[\]$/m, 'default = ["global"]', "cargo default features");
    return replaceOnce(text, /^description = ".*"$/m, `description = ${JSON.stringify(o.cargoDescription)}`, "cargo description");
  },
  "index.html": (text) => {
    text = replaceOnce(text, /<html lang="tr"/, '<html lang="en"', "html lang");
    return replaceOnce(text, /<title>peepDPI<\/title>/, "<title>peepDPI Global</title>", "html title");
  },
  "vite.config.ts": (text) =>
    replaceOnce(text, /^const DEFAULT_EDITION = "turkey";$/m, 'const DEFAULT_EDITION = "global";', "DEFAULT_EDITION"),
  "package.json": (text) => {
    const o = globalOverrides();
    return replaceOnce(text, /^  "name": "peepdpi",$/m, `  "name": ${JSON.stringify(o.packageName)},`, "package name");
  },
};

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

function listFiles(cwd, args) {
  return git(cwd, args).split("\n").map((l) => l.trim()).filter(Boolean);
}

function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
}

const startsWithAny = (file, prefixes) => prefixes.some((p) => (p.endsWith("/") ? file.startsWith(p) : file === p));

/** Map of Global repository path -> Buffer with its content. */
function globalTree(dest) {
  const tree = new Map();
  // When the destination checkout sits inside this repository (as in CI), never read from it.
  const destInside = path.relative(ROOT, dest).split(path.sep).join("/");
  const skipPrefixes = destInside && !destInside.startsWith("..") && !path.isAbsolute(destInside) ? [`${destInside}/`] : [];
  const sourceFiles = listFiles(ROOT, ["ls-files", "--cached", "--others", "--exclude-standard"]);
  for (const file of sourceFiles) {
    if (startsWithAny(file, REPO_OWN_PATHS) || startsWithAny(file, SOURCE_ONLY_PATHS)) continue;
    if (startsWithAny(file, skipPrefixes)) continue;
    const full = path.join(ROOT, file);
    // Skips files deleted in the working tree and nested repositories, which git lists as "dir/".
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    const transform = GLOBAL_TRANSFORMS[file];
    tree.set(file, transform ? Buffer.from(transform(fs.readFileSync(full, "utf8"))) : fs.readFileSync(full));
  }
  for (const file of Object.keys(GLOBAL_TRANSFORMS)) {
    if (!tree.has(file)) fail(`missing source file ${file}`);
  }
  for (const file of walk(GLOBAL_REPO_FILES)) {
    if (!startsWithAny(file, REPO_OWN_PATHS)) fail(`editions/global/repo/${file} is not a repository-owned path`);
    tree.set(file, fs.readFileSync(path.join(GLOBAL_REPO_FILES, file)));
  }
  return tree;
}

/** Compares ignoring CRLF/LF differences, which git normalizes on commit. */
function sameContent(a, b) {
  if (a.equals(b)) return true;
  const norm = (buf) => buf.toString("latin1").replace(/\r\n/g, "\n");
  return norm(a) === norm(b);
}

function exportGlobal(dest) {
  if (!dest) fail("usage: export-global <path-to-peepDPI-Global-checkout>");
  dest = path.resolve(dest);
  let remote = "";
  try {
    remote = git(dest, ["remote", "get-url", "origin"]).trim();
  } catch {
    fail(`${dest} is not a git checkout`);
  }
  if (!GLOBAL_REMOTE.test(remote)) fail(`${dest} is not a peepDPI-Global checkout (origin: ${remote})`);

  const tree = globalTree(dest);
  let written = 0;
  let removed = 0;
  for (const [file, content] of tree) {
    const target = path.join(dest, file);
    if (fs.existsSync(target) && sameContent(fs.readFileSync(target), content)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    console.log(`write  ${file}`);
    written++;
  }
  for (const file of listFiles(dest, ["ls-files"])) {
    if (tree.has(file)) continue;
    fs.rmSync(path.join(dest, file), { force: true });
    console.log(`remove ${file}`);
    removed++;
  }
  console.log(`Global export: ${tree.size} files, ${written} written, ${removed} removed. Review with git diff in ${dest}.`);
}

function build(edition, extraArgs) {
  if (edition !== "turkey" && edition !== "global") fail("usage: build <turkey|global> [tauri args]");
  const env = { ...process.env, VITE_EDITION: edition };
  const cli = path.join(ROOT, "node_modules", "@tauri-apps", "cli", "tauri.js");
  if (!fs.existsSync(cli)) fail("Tauri CLI not found; run npm ci first");
  const args = [cli, "build", ...extraArgs];
  let tmpDir;
  if (edition === "global") {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "peepdpi-global-"));
    const configFile = path.join(tmpDir, "tauri.global.conf.json");
    fs.writeFileSync(configFile, JSON.stringify(globalTauriConfig(), null, 2));
    args.push("--features", "global", "--config", configFile);
  }
  console.log(`edition: tauri ${args.slice(1).join(" ")} (VITE_EDITION=${edition})`);
  const result = spawnSync(process.execPath, args, { cwd: ROOT, env, stdio: "inherit" });
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  if (result.error) fail(result.error.message);
  process.exit(result.status ?? 1);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "build") build(rest[0], rest.slice(1));
else if (command === "export-global") exportGlobal(rest[0]);
else fail("usage: build <turkey|global> [tauri args] | export-global <path>");
