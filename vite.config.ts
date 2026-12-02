import { resolve } from 'node:path';
import viteFastify from '@fastify/vite/plugin';

const clientRoot = resolve(import.meta.dirname, 'src/client');

// Client modules loaded dynamically per route (see ts_route in server.ts).
const clientEntries = ['main', 'control', 'test_colors', 'test_continents', 'test_pcs', 'navigation'];

export default {
  root: clientRoot,
  plugins: [viteFastify({ spa: true })],
  environments: {
    client: {
      build: {
        rollupOptions: {
          input: Object.fromEntries([
            ['index', resolve(clientRoot, 'index.html')],
            ...clientEntries.map((name) => [name, resolve(clientRoot, `${name}.ts`)]),
          ]),
          output: {
            // Predictable filenames so server.ts can reference /<route>.js
            entryFileNames: '[name].js',
          },
        },
      },
    },
  },
  build: {
    emptyOutDir: true, // clear the output directory before building
    outDir: resolve(import.meta.dirname, 'dist'),
  }
};
