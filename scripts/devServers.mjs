import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

console.log('\n======================================================');
console.log('  The Sweet Fix – Home Bakes (Local Development)');
console.log('  Storefront   -> http://localhost:5173/');
console.log('  Admin Portal -> http://localhost:5174/');
console.log('======================================================\n');

const storefrontProc = spawn(process.execPath, [viteBin], {
  cwd: path.join(rootDir, 'apps', 'storefront'),
  stdio: 'inherit',
});

const adminProc = spawn(process.execPath, [viteBin], {
  cwd: path.join(rootDir, 'apps', 'admin'),
  stdio: 'inherit',
});

function shutdown(signal) {
  storefrontProc.kill(signal);
  adminProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

storefrontProc.on('exit', (code) => {
  if (code && code !== 0) {
    adminProc.kill();
    process.exit(code);
  }
});

adminProc.on('exit', (code) => {
  if (code && code !== 0) {
    storefrontProc.kill();
    process.exit(code);
  }
});
