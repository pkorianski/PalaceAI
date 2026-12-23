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
// Verify the upgraded selector's default API and the actual rnsvg AST adapter.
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
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const svgSource = fs.readFileSync(path.join(path.dirname(require.resolve('react-native-svg/package.json')), 'src/css/css.tsx'), 'utf8');
const adapterSource = svgSource.slice(svgSource.indexOf('function isTag('), svgSource.indexOf('type FlatPseudoSelector'));
assert.ok(adapterSource.includes('const cssSelectOpts:'), 'Read the actual react-native-svg selector adapter');
const compiledAdapter = ts.transpileModule(adapterSource + '\nmodule.exports = cssSelectOpts;', { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const sandbox = { module: { exports: {} } };
vm.runInNewContext(compiledAdapter, sandbox);
const astFirst = { tag: 'rect', props: { class: 'card', 'data-suit': 'hearts' }, children: [] };
const astSecond = { tag: 'rect', props: { class: 'card', 'data-suit': 'spades' }, children: [] };
const astGroup = { tag: 'g', props: { class: 'table' }, children: [astFirst, astSecond] };
const astSvg = { tag: 'svg', props: {}, children: [astGroup] };
astFirst.parent = astSecond.parent = astGroup;
astGroup.parent = astSvg;
assert.deepEqual(select('g.table > rect.card[data-suit="hearts"]', [astSvg], sandbox.module.exports), [astFirst]);
assert.deepEqual(select('rect:nth-child(2):not([data-suit="hearts"])', [astSvg], sandbox.module.exports), [astSecond]);
console.log('Actual react-native-svg XML AST adapter passes upgraded selector queries.');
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
  const os = require('node:os');
  const xcodeRequire = createRequire(require.resolve('xcode'));
  const plist = xcodeRequire('simple-plist');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'palace-plist-check-'));
  const info = {
    CFBundleIdentifier: 'com.palace.cardgame',
    CFBundleDisplayName: 'Palace & Kori <Games>',
    ITSAppUsesNonExemptEncryption: false,
    supported: ['portrait'],
    nested: { enabled: true, count: 3 },
    data: Buffer.from('owned fixture'),
    date: new Date('2026-12-23T00:00:00.000Z'),
  };
  try {
    const xmlPath = path.join(temp, 'Info.plist');
    const checkValues = parsed => {
      // plist 5 returns Uint8Array for XML <data>; verify bytes, not Buffer branding.
      assert.ok(parsed.data instanceof Uint8Array);
      assert.deepEqual({ ...parsed, data: Buffer.from(parsed.data) }, info);
    };
    plist.writeFileSync(xmlPath, info);
    checkValues(plist.readFileSync(xmlPath));
    checkValues(plist.parse(plist.stringify(info)));
    const binaryPath = path.join(temp, 'Fixture.binary.plist');
    plist.writeBinaryFileSync(binaryPath, info);
    checkValues(plist.readFileSync(binaryPath));
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  console.log('Xcode simple-plist consumer preserves XML/binary round-trips, dates, buffers, nested values and escaping.');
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
