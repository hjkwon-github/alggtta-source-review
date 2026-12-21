import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { GenRankError } from './genrank.ts'
import { buildSnapshots } from './snapshots.ts'

// Only the derived comparisons go into the public Pages artifact.
const ci = process.env.CI === 'true'
if (!ci && existsSync('.env.local')) process.loadEnvFile('.env.local')
try {
  const files = await buildSnapshots({ key: process.env.GENRANK_API_KEY?.trim(), ci })
  await mkdir('dist/topics', { recursive: true })
  for (const [path, data] of files) {
    await writeFile(`dist/${path}`, JSON.stringify(data))
    if ('error' in data) console.warn(path, data.error)
    else console.log(path, data.mode, data.previousWeek, data.currentWeek, data.sources.length, 'sources',
      data.questions?.length ?? 0, 'questions')
  }
} catch (error) {
  console.error(error instanceof GenRankError ? error.message : 'Comparison build failed')
  process.exitCode = 1
}
