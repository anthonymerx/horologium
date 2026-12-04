import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { workshopKit } from './src/kit/vite.ts';
import { kitConfig } from './src/kit.config.ts';
import { contentSecurityPolicy } from './vite.csp.ts';

const thirdPartyNotices = readFileSync(
  new URL('./THIRD_PARTY_NOTICES.md', import.meta.url),
  'utf8',
);

export default defineConfig({
  base: '/horologium/',
  plugins: [
    workshopKit(kitConfig),
    contentSecurityPolicy(),
    {
      name: 'third-party-notices',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url?.split('?')[0] !== `${server.config.base}THIRD_PARTY_NOTICES.txt`)
            return next();
          response.setHeader('Content-Type', 'text/plain; charset=utf-8');
          response.end(thirdPartyNotices);
        });
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'THIRD_PARTY_NOTICES.txt',
          source: thirdPartyNotices,
        });
      },
    },
  ],
  build: {
    outDir: 'dist/app',
    target: 'es2022',
    rollupOptions: {
      input: {
        clock: fileURLToPath(new URL('./index.html', import.meta.url)),
        keepers: fileURLToPath(new URL('./keepers.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'node',
    // Several property sweeps take seconds alone; other sessions on the machine can triple that.
    testTimeout: 30_000,
    include: ['tests/**/*.test.ts'],
  },
});
