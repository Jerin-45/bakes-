import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const targetFolder = process.argv[2]?.trim();
if (!targetFolder) {
  console.error('[verify-build] Error: Output directory argument is required (e.g., dist or dist-admin).');
  process.exit(1);
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const absoluteOutDir = path.resolve(repoRoot, targetFolder);
const indexHtmlPath = path.join(absoluteOutDir, 'index.html');
const assetsDir = path.join(absoluteOutDir, 'assets');

console.log(`[verify-build] Repository root: ${repoRoot}`);
console.log(`[verify-build] Expected output directory: ${absoluteOutDir}`);

if (!fs.existsSync(absoluteOutDir)) {
  console.error(`[verify-build] FAIL: Output directory does not exist: ${absoluteOutDir}`);
  process.exit(1);
}

if (!fs.existsSync(indexHtmlPath)) {
  console.error(`[verify-build] FAIL: Required entry file missing: ${indexHtmlPath}`);
  process.exit(1);
}

const indexStats = fs.statSync(indexHtmlPath);
if (!indexStats.isFile() || indexStats.size === 0) {
  console.error(`[verify-build] FAIL: index.html is empty or invalid: ${indexHtmlPath}`);
  process.exit(1);
}

const topEntries = fs.readdirSync(absoluteOutDir);
const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

console.log(`[verify-build] OK: Found ${indexHtmlPath} (${indexStats.size} bytes)`);
console.log(`[verify-build] Output entries (${topEntries.length}): ${topEntries.join(', ')}`);
console.log(`[verify-build] Assets (${assetFiles.length}): ${assetFiles.join(', ')}`);
