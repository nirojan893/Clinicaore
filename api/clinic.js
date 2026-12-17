import pg from 'pg';
import { timingSafeEqual, createHash } from 'node:crypto';
import { run, schema } from '../model.js';

let pool, ready;

const digest = value =>
  createHash('sha256').update(value).digest();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');

  const send = (code, error) =>
    res.status(code).json({ error });

  if (req.method !== 'POST') {
    return send(405, 'POST required');
  }

  const key = process.env.DEMO_PASSWORD;

  if (!key || key.length < 16 || !process.env.DATABASE_URL) {
    return send(
      503,
      'Set DATABASE_URL and DEMO_PASSWORD (16+ characters) in Vercel and redeploy.'
    );
  }

  if (!timingSafeEqual(
    digest(req.headers.authorization || ''),
    digest('Bearer ' + key)
  )) {
    return send(401, 'Incorrect demo password');
  }

  try {
    pool ??= new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 8000
    });

    ready ??= pool.query(schema).catch(error => {
      ready = null;
      throw error;
    });

    await ready;

    const [status, data] = await run(pool, req.body);

    return res.status(status).json(data);

  } catch {
    return send(
      503,
      'Database request failed. Check the PostgreSQL connection and table permissions.'
    );
  }
}
