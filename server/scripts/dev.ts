// Local dev server for the Vercel functions in api/: `npm run dev` -> http://localhost:3488/api/...
// Reads env from ../.env.local style vars already in the environment (never commit real keys).
import { createServer } from 'node:http'

const port = Number(process.env.PORT ?? 3488)

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`)
  const m = url.pathname.match(/^\/api\/([a-z-]+)$/)
  if (!m) {
    res.writeHead(404).end('not found')
    return
  }
  try {
    const mod = await import(`../api/${m[1]}.ts`)
    const handler = mod[req.method ?? 'GET']
    if (!handler) {
      res.writeHead(405).end('method not allowed')
      return
    }
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const body = chunks.length ? Buffer.concat(chunks) : undefined
    const response: Response = await handler(new Request(url, { method: req.method, headers: req.headers as any, body }))
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (e) {
    console.error(e)
    res.writeHead(500).end(String(e))
  }
}).listen(port, () => console.log(`taillight server on http://localhost:${port}`))
