import { writeFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

// Dev only: the Flickr picker (tools/flickr-picker/) saves its choices into the project.
const pickerSave = {
  name: 'flickr-picker-save',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__featured', (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
      req.on('end', async () => {
        try {
          const data = JSON.parse(body);
          await writeFile(new URL('./tools/flickr-picker/featured.json', import.meta.url), JSON.stringify(data, null, 2) + '\n');
          res.setHeader('content-type', 'application/json'); res.end('{"ok":true}');
        } catch (e) { res.statusCode = 400; res.end(JSON.stringify({ ok: false, error: String(e) })); }
      });
    });
  },
};

// base './': every built path is relative, so the same build works on GitHub Pages (syntopia.github.io/hvidtfeldts-net/) and on its own domain
export default defineConfig({ base: './', plugins: [pickerSave] });
