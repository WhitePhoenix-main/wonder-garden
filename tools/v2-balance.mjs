import { startVitest } from 'vitest/node'
process.env.GARDEN_BALANCE = '1'
process.env.GARDEN_COLLECTION = '1'
const tests = await startVitest('test', ['tests/v2-walkthrough.test.ts', 'tests/v2-garden.test.ts'], { run: true, watch: false })
try {
  if (!tests || tests.state.getUnhandledErrors().length || tests.state.getFiles().some(file => file.result?.state === 'fail')) process.exitCode = 1
} finally {
  await tests?.close()
}
