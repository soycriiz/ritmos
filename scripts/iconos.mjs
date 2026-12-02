import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const ROSE = '#B5747B';
const ROSE_DARK = '#8F565D';
const CREMA = '#FAF6F1';
const TINTA = '#171412';

const marca = (escala) => `
  <g transform="translate(512 512) scale(${escala}) translate(-512 -512)">
    <circle cx="512" cy="512" r="286" fill="none" stroke="${ROSE}" stroke-width="82"
      stroke-linecap="round" stroke-dasharray="1347 452" transform="rotate(-90 512 512)"/>
    <circle cx="512" cy="226" r="80" fill="${ROSE_DARK}"/>
  </g>`;

const svgIcono = (fondo) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="${fondo}"/>
  ${marca(1)}
</svg>`;

const svgFrente = () => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${marca(0.62)}
</svg>`;

const svgSplash = (fondo) => `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="${fondo}"/>
  <g transform="translate(1366 1366) scale(1.25) translate(-512 -512)">${marca(1)}</g>
</svg>`;

await mkdir('resources', { recursive: true });
await mkdir('www/icons', { recursive: true });

const tareas = [
  ['resources/icon.png', svgIcono(CREMA)],
  ['resources/icon-foreground.png', svgFrente()],
  ['resources/icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${CREMA}"/></svg>`],
  ['resources/splash.png', svgSplash(CREMA)],
  ['resources/splash-dark.png', svgSplash(TINTA)],
  ['www/icons/icon-192.png', svgIcono(CREMA)],
  ['www/icons/icon-512.png', svgIcono(CREMA)],
  ['www/icons/icon-maskable-512.png', svgIcono(CREMA)]
];

for (const [salida, svg] of tareas) {
  const ancho = salida.includes('192') ? 192 : salida.includes('512') ? 512 : salida.includes('splash') ? 2732 : 1024;
  await sharp(Buffer.from(svg)).resize(ancho, ancho).png().toFile(salida);
  console.log('ok', salida, ancho);
}
