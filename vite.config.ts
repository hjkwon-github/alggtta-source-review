import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { GenRankError, getComparison } from "./server/genrank.ts"
import { indexQuestions, readIndex } from './src/plugin/questionIndex.ts'
import { sample } from "./src/sample.ts"
import { CATEGORIES, COFFEE, snapshotPath, type Category } from './src/questions.ts'
import { validateComparison } from './src/data.ts'

// Local SDK demo reads the same processed snapshot as the public site.
// No credentials, draft text, or client-supplied query parameters are forwarded.
async function publishedComparison(category: Category) {
  const response = await fetch('https://hjkwon-github.github.io/alggtta-source-review/' + snapshotPath(category), {
    redirect: 'error', signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new GenRankError(502, '배포된 측정 자료를 읽을 수 없습니다.')
  const data = validateComparison(await response.json(), category)
  if (data.mode !== 'api') throw new GenRankError(503, '공개 데모에 API 측정 자료가 없습니다.')
  return data
}

export default defineConfig(({ mode }) => {
  const token = loadEnv(mode, process.cwd(), 'VITE_ALGGTTA_TOKEN').VITE_ALGGTTA_TOKEN
  if (token && !/^tok_[0-9a-f]{32}$/.test(token)) {
    throw new Error('VITE_ALGGTTA_TOKEN에는 도메인용 브라우저 라이선스만 설정하세요.')
  }
  const key = loadEnv(mode, process.cwd(), 'GENRANK_API_KEY').GENRANK_API_KEY
  return {
    base: './',
    cacheDir: process.env.VITE_SANDBOX === 'true' ? 'node_modules/.vite-sandbox' : 'node_modules/.vite',
    plugins: [react(), tailwindcss(), {
      name: 'local-comparison',
      configureServer(server) {
        server.middlewares.use('/question-index.json', async (_req, res) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          if (mode !== 'published') return res.end(JSON.stringify(indexQuestions(sample.questions ?? [])))
          try {
            const result = await fetch('https://hjkwon-github.github.io/alggtta-source-review/question-index.json', {
              redirect: 'error', signal: AbortSignal.timeout(8000),
            })
            res.end(JSON.stringify(result.ok ? readIndex(await result.json()) : {}))
          } catch {
            res.end('{}')
          }
        })
        for (const category of CATEGORIES) server.middlewares.use('/' + snapshotPath(category), async (req, res) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          if (req.method !== 'GET') {
            res.statusCode = 405
            return res.end()
          }
          try {
            const data = mode === 'published' ? await publishedComparison(category)
              : key ? await getComparison(key, category)
              : category === COFFEE ? sample : await publishedComparison(category)
            res.end(JSON.stringify(data))
          } catch (error) {
            const known = error instanceof GenRankError
            res.statusCode = known ? error.status : 502
            res.end(JSON.stringify({ error: known ? error.message : '측정 자료를 불러올 수 없습니다.' }))
          }
        })
      },
    }],
  }
})
