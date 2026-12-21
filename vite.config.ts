import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { GenRankError, getComparison } from "./server/genrank.ts"
import { sample } from "./src/sample.ts"

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), 'GENRANK_API_KEY').GENRANK_API_KEY
  return {
    base: './',
    cacheDir: process.env.VITE_SANDBOX === 'true' ? 'node_modules/.vite-sandbox' : 'node_modules/.vite',
    plugins: [react(), tailwindcss(), {
      name: 'local-comparison',
      configureServer(server) {
        server.middlewares.use('/comparison.json', async (req, res) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          if (req.method !== 'GET') {
            res.statusCode = 405
            return res.end()
          }
          try {
            res.end(JSON.stringify(key ? await getComparison(key) : sample))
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
