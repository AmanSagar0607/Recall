// Copies the prebuilt pdf.js files into public/ so the app can load them offline at runtime
// (kept out of the Metro bundle). Runs automatically after `npm install`.
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'legacy', 'build');
const dest = path.join(__dirname, '..', 'public', 'pdfjs');
fs.mkdirSync(dest, { recursive: true });
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  fs.copyFileSync(path.join(src, file), path.join(dest, file));
}
console.log('pdf.js copied to public/pdfjs');
