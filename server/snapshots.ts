import { setTimeout as sleep } from 'node:timers/promises'
import { validateComparison } from '../src/data.ts'
import { CATEGORIES, COFFEE, SLUGS, snapshotPath, type Category } from '../src/questions.ts'
import { sample } from '../src/sample.ts'
import { createGenRankClient, GenRankError, type Report } from './genrank.ts'

const PAGES = 'https://hjkwon-github.github.io/alggtta-source-review/'

// No authorization, cookies, redirects or URLs derived from API responses.
// Treat the public file as untrusted input, just as the browser does.
async function published(category: Category, request: typeof fetch): Promise<Report | undefined> {
  try {
    const response = await request(PAGES + snapshotPath(category), {
      redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return
    const raw = await response.json()
    const data = validateComparison(raw, category)
    const missing = category.topics.filter(topic => !data.questions?.some(q => q.topic === topic))
    if (!missing.length) return data
    // Only an explicit, previously observed absence is complete. A partial
    // response caused by an upstream failure must be retried.
    const unavailable = missing.map(topic => SLUGS[topic])
    if (Array.isArray(raw.unavailable) && unavailable.every(slug => raw.unavailable.includes(slug))) {
      return { ...data, unavailable }
    }
  } catch {
    // Missing, damaged or mismatched Pages file. Read the actual API instead.
  }
}

interface SnapshotOptions {
  key?: string
  ci?: boolean
  request?: typeof fetch
  now?: () => number
  wait?: (ms: number) => Promise<void>
}

export async function buildSnapshots({ key, ci, request = fetch, now = Date.now, wait = sleep }: SnapshotOptions) {
  const load = key && createGenRankClient(key, request, now, {
    wait, published: ci ? category => published(category, request) : undefined,
  })
  const files = new Map<string, Report | { error: string }>()
  for (const category of CATEGORIES) {
    const path = snapshotPath(category)
    try {
      if (!load && category !== COFFEE) {
        files.set(path, { error: `샘플에서는 ${category.name} 측정 자료를 제공하지 않습니다.` })
        continue
      }
      const result: Report = load ? await load(category) : sample
      const data = validateComparison(result, category)
      files.set(path, result.unavailable ? { ...data, unavailable: result.unavailable } : data)
    } catch (error) {
      if (category === COFFEE) throw error
      const message = error instanceof GenRankError ? error.message : '측정 자료를 확인할 수 없습니다.'
      files.set(path, { error: `${category.name} · ${message}` })
    }
  }
  return files
}
