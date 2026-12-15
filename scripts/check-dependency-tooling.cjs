// Exercise the real consumers of scoped security overrides after every clean install.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const spawn = require('cross-spawn');
const child = spawn.sync(process.execPath, ['-e', 'process.stdout.write(process.argv[1])', 'quoted "value" with spaces'], { encoding: 'utf8' });
assert.equal(child.status, 0, child.stderr);
assert.equal(child.stdout, 'quoted "value" with spaces');
console.log('Cross-spawn preserves executable arguments.');
// Keep react-native-svg's existing css-select API while updating its parser.
const svgRequire = createRequire(require.resolve('react-native-svg/package.json'));
const selectRequire = createRequire(svgRequire.resolve('css-select'));
const select = svgRequire('css-select').default;
const { Element } = selectRequire('domhandler');
const first = new Element('rect', { class: 'card', 'data-suit': 'hearts' });
const second = new Element('rect', { class: 'card', 'data-suit': 'spades' });
const group = new Element('g', { class: 'table' }, [first, second]);
const svg = new Element('svg', {}, [group]);
first.parent = second.parent = group;
first.next = second;
second.prev = first;
group.parent = svg;
assert.deepEqual(select('svg > g.table > rect.card[data-suit="hearts"]', [svg], { xmlMode: true }), [first]);
assert.deepEqual(select('rect.card:nth-child(2):not([data-suit="hearts"])', [svg], { xmlMode: true }), [second]);
assert.deepEqual(select('rect[data-suit="diamonds"]', [svg], { xmlMode: true }), []);
console.log('SVG selector default API, attributes, combinators and pseudo-classes passed.');
const ngrokRequire = createRequire(require.resolve('@expo/ngrok'));
const uuid = ngrokRequire('uuid');
assert.equal(typeof require('@expo/ngrok').connect, 'function');
assert.equal(uuid.version(uuid.v4()), 4);
console.log('Tunnel client CommonJS uuid.v4 interface passed (no live tunnel opened).');
const c8Require = createRequire(require.resolve('c8'));
const coverageRequire = createRequire(c8Require.resolve('test-exclude'));
const { minimatch } = coverageRequire('minimatch');
assert.equal(minimatch('lib/tour/model.ts', 'lib/**/*.ts'), true);
assert.equal(minimatch('tests/tour.test.ts', 'lib/**/*.ts'), false);
const TestExclude = c8Require('test-exclude');
const exclude = new TestExclude({ cwd: root, include: ['app/**/*.tsx', 'components/**/*.tsx', 'lib/**/*.ts'], exclude: ['**/*.d.ts'] });
assert.equal(exclude.shouldInstrument(path.join(root, 'lib/palace-engine.ts')), true);
assert.equal(exclude.shouldInstrument(path.join(root, 'tests/tour.test.ts')), false);
(async () => {
  const { minify } = require('terser');
  const minified = await minify('const visible = 1;', {
    sourceMap: {
      content: { version: 3, sources: ['original.ts'], names: [], mappings: 'AAAA', sourcesContent: ['PRIVATE_SOURCE_MARKER'] },
      includeSources: false,
    },
  });
  assert.ok(minified.code);
  assert.ok(minified.map);
  assert.ok(!minified.map.includes('PRIVATE_SOURCE_MARKER'), 'Input source content must stay out of output maps');
  console.log('Terser minification excludes original source content when requested.');
  const files = await exclude.glob(root);
  assert.ok(files.includes('lib/palace-engine.ts'));
  assert.ok(!files.some(file => file.startsWith('tests/')));
  console.log('Coverage file matching and glob enumeration passed.');
  const { createFingerprintAsync } = require('expo/fingerprint');
  const fingerprint = await createFingerprintAsync(root, { platforms: ['ios'] });
  assert.ok(fingerprint.hash);
  assert.ok(fingerprint.sources.length > 0);
  console.log(`Expo iOS fingerprint generated from ${fingerprint.sources.length} sources.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
