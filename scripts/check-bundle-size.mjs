import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve } from "node:path";

const MAX_GZIP_BYTES = 50 * 1024;
const distPath = resolve(process.cwd(), "dist");
const html = readFileSync(resolve(distPath, "index.html"), "utf8");

const scriptMatch = html.match(/<script[^>]+src="([^"]+\.js)"/);
if (!scriptMatch) {
  throw new Error("Unable to locate entry script in dist/index.html");
}

const jsPath = resolve(distPath, scriptMatch[1].replace(/^\//, ""));
const jsContent = readFileSync(jsPath);
const gzipSize = gzipSync(jsContent).byteLength;

if (gzipSize > MAX_GZIP_BYTES) {
  console.error(`Initial JS gzip size ${gzipSize} bytes exceeds limit ${MAX_GZIP_BYTES} bytes.`);
  process.exit(1);
}

console.log(`Bundle check passed: ${gzipSize} bytes gzip <= ${MAX_GZIP_BYTES} bytes.`);
