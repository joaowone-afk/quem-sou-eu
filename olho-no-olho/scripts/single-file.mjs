// Junta o build num único HTML que abre direto do aparelho, sem internet nem servidor.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (path) => readFileSync(`dist${path}`, 'utf8');
const icon = `data:image/svg+xml;base64,${Buffer.from(read('/icon.svg')).toString('base64')}`;

const html = read('/index.html')
  .replace('href="/icon.svg"', () => `href="${icon}"`)
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)">/, (_, f) => `<style>${read(f)}</style>`)
  // o script vai para o fim do body, depois de #root existir
  .replace(/<script type="module"[^>]*src="([^"]+)"><\/script>([\s\S]*<\/body>)/, (_, f, rest) =>
    rest.replace('</body>', () => `<script type="module">${read(f).replaceAll('</script', '<\\/script')}</script></body>`));

if (/(src|href)="\/assets/.test(html)) throw new Error('Sobrou arquivo externo no HTML.');
writeFileSync('olho-no-olho.html', html);
console.log(`olho-no-olho.html: ${Math.round(html.length / 1024)} kB`);
