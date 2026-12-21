// Check only the public demo's browser license. The editor itself verifies
// license capabilities in the visitor's browser when it mounts.
const token = process.env.VITE_ALGGTTA_TOKEN
if (!token) {
  console.log('No domain license configured. Building the Tiptap playground.')
} else {
  if (!/^tok_[0-9a-f]{32}$/.test(token)) {
    throw Error('Expected an Alggtta browser license, not a server secret.')
  }
  const origin = 'https://hjkwon-github.github.io'
  const response = await fetch('https://cdn.alggtta.com/verify', {
    headers: { Origin: origin, Authorization: 'Bearer ' + token },
    redirect: 'error', signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok || response.headers.get('access-control-allow-origin') !== origin) {
    throw Error('Alggtta could not verify the GitHub Pages domain. HTTP ' + response.status)
  }
  const result = await response.json()
  if (!result?.iv || !result?.data) throw Error('Missing Alggtta license response.')
  console.log('Verified Alggtta browser license for the GitHub Pages domain.')
}
