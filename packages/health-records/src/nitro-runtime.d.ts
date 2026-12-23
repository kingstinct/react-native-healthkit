// nitrogen generates these modules (gitignored). This lets tsc run before
// codegen; the classes' types come from the specs, not from here.
declare module '#nitro/*'
