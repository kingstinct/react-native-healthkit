// `bun lint` is built in from Bun 1.5. Older versions run the `lint` package
// script instead, which would then call itself forever, so stop them here.
const required = (
  await Bun.file(new URL('../.bun-version', import.meta.url)).text()
).trim()

if (!Bun.semver.satisfies(Bun.version, `>=${required}`)) {
  console.error(
    `This repository needs Bun ${required} or later (found ${Bun.version}). Run \`bun upgrade\`.`,
  )
  process.exit(1)
}

export {}
