import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { getComparison, GenRankError } from './genrank'
import { validateComparison } from '../src/data'
import { sample } from '../src/sample'

// Only the derived comparison goes into the public Pages artifact.
if (!process.env.CI && existsSync('.env.local')) process.loadEnvFile('.env.local')
const key = process.env.GENRANK_API_KEY?.trim()
try {
  const data = key ? await getComparison(key) : sample
  await writeFile('dist/comparison.json', JSON.stringify(validateComparison(data)))
  console.log(data.mode, data.previousWeek, data.currentWeek, data.sources.length, 'sources')
} catch (error) {
  console.error(error instanceof GenRankError ? error.message : 'Comparison build failed')
  process.exitCode = 1
}
