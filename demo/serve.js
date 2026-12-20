import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = new Set(['demo/index.html','demo/style.css','demo/main.js','demo/town.js',
  'src/chime.js','src/phone.js','src/phone-lines.js','src/town.js','src/phone.css','src/handset.js']);
const mime = {html:'text/html', css:'text/css', js:'text/javascript'};
const port = Number(process.env.PORT || 8419);
createServer(async (req,res) => {
  let file = req.url.split('?')[0].slice(1);
  if (!file) file = 'demo/index.html';
  if (!files.has(file)) return res.writeHead(404).end();
  try {
    const data = await readFile(new URL('../' + file, import.meta.url));
    res.writeHead(200, {'Content-Type':mime[file.split('.').pop()] + '; charset=utf-8'});
    res.end(data);
  } catch {
    res.writeHead(500).end();
  }
}).listen(port,'127.0.0.1', () => console.log('http://127.0.0.1:' + port));
