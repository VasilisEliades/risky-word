// Serverless function backing the anonymous daily player counter. Same
// origin as the app itself, so it's covered by Vercel's own bot protection
// rather than being a bare, publicly-guessable third-party URL.
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
})

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const ONE_DAY_MS = 86400000

function isPlausibleDate(value) {
  if (!DATE_RE.test(value)) return false
  const parsed = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed)) return false
  // Allow a couple of days either side of "now" to cover timezone skew
  // between a visitor's local date and the server's clock.
  return Math.abs(Date.now() - parsed) <= 2 * ONE_DAY_MS
}

export default async function handler(req, res) {
  const date = req.method === 'GET' ? req.query.date : req.body?.date

  if (typeof date !== 'string' || !isPlausibleDate(date)) {
    return res.status(400).json({ error: 'Invalid or missing date' })
  }

  const key = `riskyword:plays:${date}`

  try {
    if (req.method === 'GET') {
      const value = (await redis.get(key)) ?? 0
      return res.status(200).json({ value })
    }

    if (req.method === 'POST') {
      const value = await redis.incr(key)
      return res.status(200).json({ value })
    }

    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  } catch {
    return res.status(502).json({ error: 'Counter unavailable' })
  }
}
