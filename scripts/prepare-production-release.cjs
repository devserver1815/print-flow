const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const release = path.join(root, 'release');
const server = path.join(root, 'apps', 'server');

const copy = (source, destination) => fs.cpSync(source, destination, { recursive: true });
const copyRuntimeJavaScript = (source, destination) => fs.cpSync(source, destination, {
  recursive: true,
  filter: (entry) => fs.statSync(entry).isDirectory() || entry.endsWith('.js'),
});

if (!fs.existsSync(path.join(server, 'dist', 'server.js'))) {
  throw new Error('Server build is missing. Run "npm run build" before preparing a release.');
}

if (!fs.existsSync(path.join(server, 'public_html', 'index.html'))) {
  throw new Error('Web build is missing. Run "npm run build" before preparing a release.');
}

fs.rmSync(release, { recursive: true, force: true });
fs.mkdirSync(release, { recursive: true });

// This is the complete FTP release. Source, documentation, references,
// tests, node_modules, and environment files are intentionally excluded.
copyRuntimeJavaScript(path.join(server, 'dist'), path.join(release, 'dist'));
copy(path.join(server, 'public_html'), path.join(release, 'public_html'));
if (fs.existsSync(path.join(server, 'uploads'))) {
  copy(path.join(server, 'uploads'), path.join(release, 'uploads'));
}

const serverPackage = require(path.join(server, 'package.json'));
const productionPackage = {
  name: 'printflow-production',
  version: serverPackage.version,
  private: true,
  main: 'app.js',
  scripts: {
    start: 'node app.js',
    migrate: 'typeorm migration:run -d dist/database/data-source.js',
  },
  engines: { node: '>=22' },
  dependencies: serverPackage.dependencies,
};

fs.writeFileSync(path.join(release, 'package.json'), `${JSON.stringify(productionPackage, null, 2)}\n`);
// cPanel's Setup Node.js App expects a startup file in the application root.
fs.writeFileSync(path.join(release, 'app.js'), `require('./dist/server').bootstrap().catch((error) => {\n  console.error(error);\n  process.exit(1);\n});\n`);
console.log(`Prepared production release at ${release}`);
