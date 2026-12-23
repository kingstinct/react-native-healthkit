// The package's conformance drives on an iOS simulator, under Exact's agent
// over fixture/health.json: an app `exact new` makes outside this repo, its
// files replaced by test/fixture's, depending on this package packed as a
// registry would carry it (`bun pm pack`) and installed.
//
// usage: EXACT=<exact checkout> bun test/drive.mjs [--sim <udid>] [--dir <path>] [--keep]
//   EXACT names a checkout that has run `bun scripts/exact.mjs setup`.
//   --dir puts the app (and its few GB of build) there instead of the temp dir.
//   --keep leaves the app (its path printed) for another run or a look.
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  checker,
  drive,
  exactCheckout,
  options,
  run,
  texts,
} from './drive-lib.mjs'

const pkg = resolve(import.meta.dir, '..')
const exact = exactCheckout()
if (!exact) {
  console.error(
    'EXACT names an Exact checkout (github.com/expo/exact) that ran `bun scripts/exact.mjs setup`',
  )
  process.exit(2)
}
// The checkout's own Bun, before anything is made: its scripts re-run this
// file under it when it is another, and the first run's app would be left.
const { ensureBun } = await import(resolve(exact, 'scripts/bun.mjs'))
ensureBun(
  JSON.parse(
    readFileSync(resolve(exact, 'package.json'), 'utf8'),
  ).packageManager.replace('bun@', ''),
)
const { sim, keep, dir: under } = options()
const parent = under ? resolve(under) : tmpdir()

/** The fixture app in `dir`, built from nothing yet: its first drive builds it. */
async function makeFixture(dir) {
  const app = join(dir, 'hkfixture')
  run(
    'bun',
    [
      resolve(exact, 'scripts/exact.mjs'),
      'new',
      app,
      '--with',
      'ios',
      '--name',
      'HK Conformance',
      '--bundle-id',
      'com.kingstinct.exacthkconformance',
    ],
    exact,
  )
  for (const f of ['app.contract', 'app.ts', 'strings'])
    cpSync(join(pkg, 'test/fixture', f), join(app, f), { recursive: true })
  rmSync(join(app, 'app.test.contract'), { force: true })
  const manifest = JSON.parse(readFileSync(join(app, 'app.json'), 'utf8'))
  manifest.privacy_policy = 'https://example.com/privacy'
  writeFileSync(join(app, 'app.json'), JSON.stringify(manifest, null, 2))
  writeFileSync(
    join(app, 'app.ts'),
    readFileSync(join(app, 'app.ts'), 'utf8').replace(
      '__APP_ID__',
      manifest.app.id,
    ),
  )
  const packed = mkdtempSync(join(dir, 'pack-'))
  run('bun', ['pm', 'pack', '--destination', packed, '--quiet'], pkg)
  const tarball = readdirSync(packed).find((f) => f.endsWith('.tgz'))
  const deps = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'))
  deps.dependencies = {
    ...deps.dependencies,
    '@kingstinct/exact-healthkit': `file:${join(packed, tarball)}`,
  }
  writeFileSync(join(app, 'package.json'), JSON.stringify(deps, null, 2))
  run('bun', ['install'], app)
  // The native workspace written before the build starts: one the build
  // wrote is newer than the build, and the driver refuses the build as stale.
  const { ensureShells } = await import(
    resolve(exact, 'scripts/app-shells.mjs')
  )
  ensureShells(app)
  return app
}

const { check, failed } = checker()

// 14 October 2026, 12:00 UTC; the fixture's data is of 6 to 13 October.
const at = { sim, epoch: '2026-10-14T12:00:00Z' }
const ask = ['clock settle', 'tree', 'tap ask', 'clock +100']
const tap = (id) => [`tap ${id}`, 'clock +300', 'clock settle', 'tree']

function allowed(app) {
  const [before, allowed, paged, saved, more] = drive(app, at, [
    ...ask,
    'tap @permission allow',
    'clock +300',
    'clock settle',
    'tree',
    ...tap('page'),
    ...tap('save'),
    ...tap('save-more'),
  ]).map(texts)
  check(
    'before asking, a read fails naming the request',
    before?.['steps-error'] === 'NotAllowedError',
    JSON.stringify(before),
  )
  check(
    'Health is available, and the request should be made',
    before?.available === 'true' && before?.['request-status'] === '1',
    JSON.stringify(before),
  )
  check(
    'once answered, the request is unnecessary',
    allowed?.['request-status'] === '2',
    allowed?.['request-status'],
  )
  check(
    "the fixture's steps: 24 samples, 55,449",
    allowed?.['step-samples'] === '24' && allowed?.['step-sum'] === '55449',
    JSON.stringify(allowed),
  )
  check(
    'statistics sum the same',
    allowed?.total === '55449 count',
    allowed?.total,
  )
  check(
    'a date filter with noneOf',
    allowed?.filtered === '640,420,200,90,40,22',
    allowed?.filtered,
  )
  check(
    'two-entry noneOf is NOT(AND); anyOf ORs and allOf ANDs',
    allowed?.filters === '1020,640,420 | 640,420 | 1020,420 | 640',
    allowed?.filters,
  )
  check(
    'sources, and statistics separated by source',
    allowed?.['by-source'] ===
      'com.apple.Health,com.apple.health.watch | com.apple.Health=10,com.apple.health.watch=5',
    allowed?.['by-source'],
  )
  check(
    'bad unit, read-only share, unknown workout and garbage anchor fail',
    allowed?.errors === 'TypeError,TypeError,NotFoundError,TypeError',
    allowed?.errors,
  )
  check(
    'heart rate in count/min and a daily maximum',
    allowed?.heart === '58,74,142,61 max 142',
    allowed?.heart,
  )
  check(
    'sleep, workouts and a characteristic',
    allowed?.sleep === '3' &&
      allowed?.workouts === '37,13' &&
      allowed?.sex === '2',
    JSON.stringify(allowed),
  )
  check(
    'anchored pages of 5, and a deleted save among the deleted samples',
    paged?.paged === '5,5 disjoint deleted 1 reported gone' &&
      paged?.['step-samples'] === '24',
    JSON.stringify(paged),
  )
  check(
    'a save is read back, by samples and statistics',
    saved?.['step-samples'] === '25' && saved?.total === '56449 count',
    JSON.stringify(saved),
  )
  check(
    'category, workout and correlation saves are read back',
    more?.['saved-more'] ===
      'mindful 0 | workout 52 2000 m | bp 120,80 | energy 50',
    more?.['saved-more'],
  )
}

// Denied: as HealthKit answers, reads succeed with only what the app wrote.
function denied(app) {
  const [, denied, saved] = drive(app, at, [
    ...ask,
    'tap @permission deny',
    'clock +300',
    'clock settle',
    'tree',
    ...tap('save'),
  ]).map(texts)
  check(
    'denied reads answer nothing, and no error says so',
    denied?.['step-samples'] === '0' &&
      denied?.['steps-error'] === '' &&
      denied?.sex === '0',
    JSON.stringify(denied),
  )
  check(
    'a denied request is answered too: it is unnecessary',
    denied?.['request-status'] === '2',
    denied?.['request-status'],
  )
  check(
    "the app's own save is still read",
    saved?.['step-samples'] === '1' && saved?.total === '1000 count',
    JSON.stringify(saved),
  )
}

mkdirSync(parent, { recursive: true })
const dir = mkdtempSync(join(parent, 'exact-healthkit-'))
try {
  const app = await makeFixture(dir)
  console.log(`app: ${app}`)
  allowed(app)
  denied(app)
} finally {
  if (keep) console.log(`kept: ${dir}`)
  else rmSync(dir, { recursive: true, force: true })
}
console.log(failed() ? `${failed()} failed` : 'all passed')
process.exit(failed() ? 1 : 0)
