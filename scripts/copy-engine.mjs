import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'node_modules/stockfish/bin');
const target = resolve(root, 'public');
await mkdir(target, { recursive: true });
for (const file of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  await copyFile(resolve(source, file), resolve(target, file === 'stockfish-19-lite-single.js' ? 'stockfish.js' : 'stockfish.wasm'));
}
console.log('Stockfish lite single-thread engine copied to public/.');
