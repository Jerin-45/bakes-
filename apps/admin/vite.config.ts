import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function resolveSharedDeps(): Plugin {
  const appEntry = fileURLToPath(new URL('./src/main.tsx', import.meta.url));
  const sharedDir = fileURLToPath(new URL('../../shared', import.meta.url)).replace(/\\/g, '/');

  return {
    name: 'resolve-shared-deps',
    async resolveId(source, importer, options) {
      if (
        importer &&
        importer.replace(/\\/g, '/').startsWith(sharedDir) &&
        !source.startsWith('.') &&
        !source.startsWith('@/') &&
        !source.startsWith('@shared/')
      ) {
        return this.resolve(source, appEntry, { ...options, skipSelf: true });
      }
      return null;
    },
  };
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const localEnvPath = fileURLToPath(new URL('./.env.local', import.meta.url));
const appEnvDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = path.resolve(repoRoot, 'dist-admin');

export default defineConfig({
  plugins: [resolveSharedDeps(), react(), tailwindcss()],
  envDir: fs.existsSync(localEnvPath) ? appEnvDir : repoRoot,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('../../shared', import.meta.url)),
    },
  },
  build: {
    outDir,
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5174,
    fs: {
      allow: ['../..'],
    },
  },
});
