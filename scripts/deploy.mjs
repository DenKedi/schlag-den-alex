import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import process from "node:process";

const message = process.argv.slice(2).join(" ").trim();
if (!message) {
  console.error('Usage: pnpm deploy -- "Commit message"');
  process.exit(1);
}

const run = (command, args, options = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32", ...options });
    child.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`)));
  });

const capture = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: process.platform === "win32" });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("exit", (code) => code === 0 ? resolve(output.trim()) : reject(new Error(output.trim())));
  });

const status = await capture("git", ["status", "--porcelain"]);
if (!status) {
  console.error("Nothing to deploy: the working tree is clean.");
  process.exit(1);
}

const suspicious = status
  .split("\n")
  .map((line) => line.slice(3))
  .filter((file) => /(^|\/)(\.env($|\.)|.*\.(pem|key|p12)$)/i.test(file));
if (suspicious.length) {
  console.error(`Refusing to deploy possible secret files:\n${suspicious.join("\n")}`);
  process.exit(1);
}

await run("pnpm", ["typecheck"]);
await run("pnpm", ["test"]);
await run("pnpm", ["build"]);
await run("git", ["add", "--all"]);

const staged = await capture("git", ["diff", "--cached", "--name-only"]);
console.log(`Files to commit:\n${staged}`);

if (process.stdin.isTTY) {
  process.stdout.write("Create and deploy this commit? [y/N] ");
  const answer = await new Promise((resolve) => process.stdin.once("data", (data) => resolve(String(data).trim())));
  if (!/^y(es)?$/i.test(answer)) process.exit(0);
}

await run("git", ["commit", "-m", message]);

const remotes = (await capture("git", ["remote"])).split("\n").filter(Boolean);
for (const required of ["origin", "heroku"]) {
  if (!remotes.includes(required)) {
    console.error(`Commit created, but remote '${required}' is not configured.`);
    process.exit(1);
  }
}

const results = await Promise.allSettled([
  run("git", ["push", "origin", "HEAD:main"]),
  run("git", ["push", "heroku", "HEAD:main"]),
]);

if (results.some((result) => result.status === "rejected")) {
  console.error("At least one push failed. Retry with git push origin HEAD:main or git push heroku HEAD:main.");
  process.exit(1);
}

console.log("Frontend and backend commit pushed successfully.");
