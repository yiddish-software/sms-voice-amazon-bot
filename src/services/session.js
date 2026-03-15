const Redis = require('ioredis');
const config = require('../config');

const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redis.on('error', (err) => console.error('Redis error:', err.message));

const TTL = config.defaults.sessionTtlSeconds;
const keyPrefix = 'session:';

function key(phone) {
  return `${keyPrefix}${phone}`;
}

async function get(phone) {
  const data = await redis.get(key(phone));
  return data ? JSON.parse(data) : null;
}

async function set(phone, session) {
  await redis.set(key(phone), JSON.stringify(session), 'EX', TTL);
}

async function update(phone, partial) {
  const existing = (await get(phone)) || {};
  const merged = { ...existing, ...partial };
  await set(phone, merged);
  return merged;
}

async function del(phone) {
  await redis.del(key(phone));
}

async function connect() {
  try {
    await redis.connect();
    console.log('Connected to Redis');
  } catch (err) {
    console.error('Redis connection failed:', err.message);
    console.log('Continuing without Redis - sessions will not persist');
  }
}

module.exports = { get, set, update, del, connect };
