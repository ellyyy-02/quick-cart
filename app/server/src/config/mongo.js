import { MongoClient } from 'mongodb';

let client = null;
let dbInstance = null;

export async function connectMongo() {
  if (dbInstance) return dbInstance;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'quickcart_nosql';

  if (!uri || uri.includes('********')) {
    throw new Error('MONGODB_URI is not configured in /app/server/.env');
  }

  client = new MongoClient(uri);
  await client.connect();
  dbInstance = client.db(dbName);
  return dbInstance;
}

export function getReviewsCollection() {
  if (!dbInstance) {
    throw new Error('MongoDB Atlas is not connected yet. Check MONGODB_URI in /app/server/.env.');
  }
  return dbInstance.collection('product_reviews');
}

export async function testMongoConnection() {
  const db = await connectMongo();
  await db.command({ ping: 1 });
  const count = await db.collection('product_reviews').countDocuments();
  return { db: db.databaseName, reviewCount: count };
}
