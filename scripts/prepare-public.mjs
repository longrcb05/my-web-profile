import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const rootDir = resolve(process.cwd());
const publicDir = join(rootDir, "public");
const distDir = join(rootDir, "dist");

const staticFiles = ["index.html", "style.css"];
const assetExtensions = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".svg",
    ".ico",
    ".pdf",
    ".webmanifest"
]);

rmSync(publicDir, { recursive: true, force: true });
mkdirSync(join(publicDir, "dist"), { recursive: true });

for (const file of staticFiles) {
    const srcPath = join(rootDir, file);
    if (!existsSync(srcPath)) {
        throw new Error(`Missing required file: ${file}`);
    }
    cpSync(srcPath, join(publicDir, file));
}

for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (assetExtensions.has(ext)) {
        cpSync(join(rootDir, entry.name), join(publicDir, entry.name));
    }
}

if (!existsSync(distDir)) {
    throw new Error("Missing dist directory. Run esbuild before prepare-public.");
}
cpSync(distDir, join(publicDir, "dist"), { recursive: true });

console.log("Prepared static output in ./public");
