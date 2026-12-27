/** Makes dist/pc-link.tgz: the PC program with the built control page, ready for "npx <address of the file>". Run "npm run build -w web" first. */
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const root = path.join(import.meta.dirname, ".."); const out = path.join(root, "dist"); const tmp = path.join(out, "pack");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p, "package.json")));
if (!fs.existsSync(path.join(root, "pc/ui/index.html"))) throw new Error('Run "npm run build -w web" first');
const pc = read("pc"); const core = read("core");
fs.rmSync(tmp, { recursive: true, force: true });
for (const d of ["src", "ui"]) fs.cpSync(path.join(root, "pc", d), path.join(tmp, d), { recursive: true });
for (const f of ["README.md", "LICENSE"]) fs.copyFileSync(path.join(root, f), path.join(tmp, f));
fs.cpSync(path.join(root, "core"), path.join(tmp, "node_modules/@pc-link/core"), { recursive: true, filter: (f) => !f.includes("node_modules/") || !f.startsWith(path.join(root, "core/node_modules")) });
const { "@pc-link/core": _, ...deps } = pc.dependencies;
fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ name: "pc-link", version: pc.version, description: "Your PC on your phone, and your phone on your PC", license: "MIT", type: "module", bin: pc.bin, engines: pc.engines, files: pc.files, dependencies: { ...deps, ...core.dependencies, "@pc-link/core": core.version }, bundleDependencies: ["@pc-link/core"] }, null, 2));
const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", out], { cwd: tmp, shell: process.platform === "win32" }));
fs.renameSync(path.join(out, filename), path.join(out, "pc-link.tgz")); fs.rmSync(tmp, { recursive: true });
console.log("dist/pc-link.tgz", pc.version, Math.round(fs.statSync(path.join(out, "pc-link.tgz")).size / 1024) + " KB");
