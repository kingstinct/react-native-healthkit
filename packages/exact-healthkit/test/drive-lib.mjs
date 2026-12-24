// What this package's drive (test/drive.mjs) and apps/exact-example's
// (its test/drive.mjs) share: their arguments, the Exact checkout, one launch
// under Exact's agent on an iOS simulator, and the texts of its trees.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

/** `--sim <udid>`, `--dir <path>` and `--keep`, from the command line. */
export function options(argv = process.argv.slice(2)) {
  const value = (flag) =>
    argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined
  return {
    sim: value('--sim'),
    dir: value('--dir'),
    keep: argv.includes('--keep'),
  }
}

/** The Exact checkout `EXACT` names, as an app's exact.mjs reads it
 * (`EXACT2` and `EXACT_DIR`, older names, too); undefined when none does. */
export function exactCheckout(env = process.env) {
  const path = env.EXACT ?? env.EXACT2 ?? env.EXACT_DIR
  return path ? resolve(path) : undefined
}

/** `cmd`'s stdout; a failure throws with the end of what it said. */
export function run(cmd, argv, cwd, env = process.env) {
  const r = spawnSync(cmd, argv, {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  })
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${argv.join(' ')}: ${r.stdout?.slice(-3000)}\n${r.stderr?.slice(-3000)}`,
    )
  return r.stdout
}

/** Each testId's text in a `tree` reply, its children's joined. */
export function texts(tree) {
  const nodes = tree?.nodes ?? []
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const text = (n) =>
    n
      ? (n.props?.text ??
        (n.children ?? []).map((c) => text(byId.get(c))).join(''))
      : ''
  return Object.fromEntries(
    nodes.filter((n) => n.props?.testId).map((n) => [n.props.testId, text(n)]),
  )
}

/** Each visible text in a `tree` reply, in order. */
export function shown(tree) {
  return (tree?.nodes ?? [])
    .filter((n) => typeof n.props?.text === 'string' && !n.hidden)
    .map((n) => n.props.text)
}

/** One launch of the app in `app` under the agent on iOS, with fresh storage
 * at `epoch`: each `tree` op's reply. The app's exact.mjs builds it first
 * when its build is missing or stale. */
export function drive(app, { sim, epoch, timeZone }, ops) {
  const exact = exactCheckout()
  const r = spawnSync(
    'bun',
    [
      'exact.mjs',
      'agent',
      'ios',
      '--json',
      ...(sim ? ['--sim', sim] : []),
      '--storage',
      `drive-${process.pid}-${Date.now()}`,
      '--reset-storage',
      '--epoch',
      epoch,
      ...(timeZone ? ['--time-zone', timeZone] : []),
      ...ops,
    ],
    {
      cwd: app,
      env: exact ? { ...process.env, EXACT: exact } : process.env,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
    },
  )
  const trees = (r.stdout ?? '')
    .split('\n')
    .filter((l) => l.startsWith('{'))
    .map((l) => JSON.parse(l))
    .filter((t) => t?.nodes)
  if (!trees.length) console.log(r.stdout?.slice(-3000), r.stderr?.slice(-3000))
  return trees
}

/** An `ok` or `FAIL` line per check; `failed()` counts the FAILs. */
export function checker() {
  let failures = 0
  const check = (what, ok, detail) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${detail}`}`)
    if (!ok) failures++
  }
  return { check, failed: () => failures }
}
