import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const svgPath = resolve(root, 'public/icon.svg');
const svgBuffer = readFileSync(svgPath);

const targets = [
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'pwa-192x192.png', size: 192 },
  { name: 'pwa-512x512.png', size: 512 },
];

for (const { name, size } of targets) {
  const outPath = resolve(root, 'public', name);
  await sharp(svgBuffer, { density: 300 })
    .resize(size, size)
    .flatten({ background: '#FFFFFF' })
    .png()
    .toFile(outPath);
  console.log(`Generated ${name} (${size}x${size})`);
}
