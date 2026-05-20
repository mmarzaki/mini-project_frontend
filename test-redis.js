require('dotenv').config({ path: '.env' });
const { Redis } = require('@upstash/redis');

async function test() {
  const redis = Redis.fromEnv();
  const userIds = await redis.smembers('wecollab:users');
  console.log('User IDs:', userIds);
  
  if (userIds && userIds.length > 0) {
    const pipeline = redis.pipeline();
    userIds.forEach(id => {
      pipeline.hgetall(`user:${id}:profile`);
    });
    const results = await pipeline.exec();
    console.log('Results array:', results);
  }
}

test().catch(console.error);
