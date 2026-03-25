import { readdirSync, statSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const distPath = resolve(process.cwd(), "dist");
const manifestPath = resolve(distPath, "precache-manifest.json");

const walk = (directory) => {
  const entries = readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      return walk(fullPath);
    }
    return [fullPath];
  });
};

const toPublicPath = (filePath) => {
  const path = relative(distPath, filePath).replace(/\\/g, "/");
  return `/${path}`;
};

const files = walk(distPath)
  .filter((filePath) => {
    const path = toPublicPath(filePath);
    return !path.endsWith(".map") && path !== "/precache-manifest.json";
  })
  .sort((left, right) => {
    return left.localeCompare(right);
  });

const entries = Array.from(new Set(["/", ...files.map(toPublicPath)]));

writeFileSync(
  manifestPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      entries
    },
    null,
    2
  )}\n`
);

const manifestSize = statSync(manifestPath).size;
console.log(`Wrote precache manifest with ${entries.length} entries (${manifestSize} bytes).`);
