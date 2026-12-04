const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(__dirname);
const source = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').replace(/\r\n/g, '\n');
const html = source.replace(/\b(src|href)="([^"]+)"/g, (match, attribute, url) => {
  if (/^(?:#|\/|[a-z][a-z\d+.-]*:)/i.test(url)) return match;
  return `${attribute}="dist/${url}"`;
});
const target = path.join(root, 'index.html');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== html) {
    console.error('Refresh the GitHub Pages entry point with npm run pages:prepare');
    process.exitCode = 1;
  } else console.log('GitHub Pages entry point is current');
} else {
  fs.writeFileSync(target, html);
  console.log('Prepared index.html for publishing from the repository root');
}
