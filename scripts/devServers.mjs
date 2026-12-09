import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmBin = isWin ? 'npm.cmd' : 'npm';

console.log('\n======================================================');
console.log('  The Sweet Fix – Home Bakes (Local Development)');
console.log('  Storefront   -> http://localhost:5173/');
console.log('  Admin Portal -> http://localhost:5174/');
console.log('======================================================\n');

const storefrontProc = spawn(npmBin, ['run', 'dev:storefront'], {
  stdio: 'inherit',
  shell: isWin,
});


const adminProc = spawn(npmBin, ['run', 'dev:admin'], {
  stdio: 'inherit',
  shell: isWin,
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
