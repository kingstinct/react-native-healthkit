// Writes apple/Tables.swift from react-native-healthkit's HealthKit schema
// (packages/react-native-healthkit/src/generated/healthkit-schema.json), so
// both packages agree on which types are read-only, each quantity type's
// canonical unit and the metadata keys whose values are flags or numbers;
// from exact.json, which type each live read observes and which sends
// write; and compiles in the agent store's default fixture.
// Run with `bun scripts/tables.mjs` (`--check` fails when it is stale).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const here = import.meta.dir
const schema = JSON.parse(
  readFileSync(
    join(
      here,
      '../../react-native-healthkit/src/generated/healthkit-schema.json',
    ),
    'utf8',
  ),
)

const names = JSON.parse(
  readFileSync(join(here, '..', 'exact.json'), 'utf8'),
).names

const quote = (s) => JSON.stringify(s)
const readOnly = [
  ...schema.quantityIdentifiers.filter((q) => !q.writeable).map((q) => q.name),
  ...schema.categoryIdentifiers.filter((c) => !c.writeable).map((c) => c.name),
].sort()
const units = schema.quantityIdentifiers
  .filter((q) => q.canonicalUnit)
  .map((q) => [q.name, q.canonicalUnit])
  .sort(([a], [b]) => a.localeCompare(b))
const keysOf = (kinds) =>
  schema.metadataKeys
    .filter((m) => kinds.includes(m.valueKind))
    .map((m) => m.rawKey)
    .sort()

// A live read observes the sample type its permission names, or its
// `identifier`'s; the rest (characteristics, activity summaries, status)
// are re-asked when access may have changed.
const readOf = (p) =>
  typeof p === 'string' && p.startsWith('healthkit.read.')
    ? p.slice('healthkit.read.'.length)
    : null
const observable = (id) =>
  !id.startsWith('HKCharacteristicTypeIdentifier') &&
  id !== 'HKActivitySummaryTypeIdentifier'
const live = names.filter((n) => n.source && n.live)
const fixedTypes = live
  .map((n) => [n.source, readOf(n.permission)])
  .filter(([, id]) => id && observable(id))
  .sort(([a], [b]) => a.localeCompare(b))
const identifiedReads = live
  .filter((n) => n.permissionBy?.identifier === 'healthkit.read.{}')
  .map((n) => n.source)
  .sort()
const statusNames = live
  .map((n) => n.source)
  .filter(
    (n) => !identifiedReads.includes(n) && !fixedTypes.some(([f]) => f === n),
  )
  .sort()
const shares = (n) =>
  [n.permission, ...Object.values(n.permissionBy ?? {})].some(
    (p) => typeof p === 'string' && p.startsWith('healthkit.share.'),
  )
const writes = names
  .filter((n) => n.send && n.person && shares(n))
  .map((n) => n.send)
  .sort()
const set = (list) => list.map((n) => `        ${quote(n)},`)

const lines = [
  "// Written by scripts/tables.mjs from react-native-healthkit's HealthKit",
  '// schema and exact.json; never edited by hand.',
  'enum Tables {',
  '    /// Types HealthKit lets no app write: asking to share one raises.',
  '    static let readOnly: Set<String> = [',
  ...readOnly.map((id) => `        ${quote(id)},`),
  '    ]',
  '',
  "    /// Each quantity type's canonical unit, as HealthKit's documentation names it.",
  '    static let canonicalUnits: [String: String] = [',
  ...units.map(([id, unit]) => `        ${quote(id)}: ${quote(unit)},`),
  '    ]',
  '',
  '    /// Metadata keys whose NSNumber is a flag.',
  '    static let booleanMetadataKeys: Set<String> = [',
  ...keysOf(['boolean']).map((k) => `        ${quote(k)},`),
  '    ]',
  '',
  "    /// Metadata keys whose NSNumber is a number or an enum's raw value.",
  '    static let numericMetadataKeys: Set<String> = [',
  ...keysOf(['number', 'enum']).map((k) => `        ${quote(k)},`),
  '    ]',
  '',
  '    /// The sample type each fixed live read observes.',
  '    static let fixedTypes: [String: String] = [',
  ...fixedTypes.map(([n, id]) => `        ${quote(n)}: ${quote(id)},`),
  '    ]',
  '',
  "    /// The live reads that observe their `identifier`'s sample type.",
  '    static let identifiedReads: Set<String> = [',
  ...set(identifiedReads),
  '    ]',
  '',
  '    /// The live reads that observe no sample type, re-asked when access may have changed.',
  '    static let statusNames: Set<String> = [',
  ...set(statusNames),
  '    ]',
  '',
  '    /// The sends that change what reads answer.',
  '    static let writes: Set<String> = [',
  ...set(writes),
  '    ]',
  '}',
  '',
]

// The default agent fixture, compiled in: a simulator app may not read the
// package's files (an external volume, a sandbox), so it never has to.
const fixture = JSON.stringify(
  JSON.parse(readFileSync(join(here, '..', 'fixture', 'health.json'), 'utf8')),
)
lines.splice(
  lines.length - 2,
  0,
  '',
  "    /// fixture/health.json, the agent store's default.",
  `    static let defaultFixture = ${JSON.stringify(fixture)}`,
)

const out = lines.join('\n')
const path = join(here, '..', 'apple', 'Tables.swift')
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== out) {
    console.error('apple/Tables.swift is stale: run `bun scripts/tables.mjs`')
    process.exit(1)
  }
} else {
  writeFileSync(path, out)
  console.log(
    `wrote ${path}: ${readOnly.length} read-only types, ${units.length} units`,
  )
}
