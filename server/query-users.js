import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import path from 'path';
import User from './models/User.js';

const dbPath = path.join(process.cwd(), 'data/db_local');

try {
  const mongoms = await MongoMemoryServer.create({
    instance: {
      dbPath: dbPath,
      storageEngine: 'wiredTiger',
    }
  });
  const uri = mongoms.getUri();
  await mongoose.connect(uri, { dbName: 'icd-platform' });
  
  const users = await User.find({});
  console.log('--- USERS IN DATABASE ---');
  users.forEach(u => {
    console.log(`ID: ${u._id}`);
    console.log(`Name: ${u.name}`);
    console.log(`Email: ${u.email}`);
    console.log(`Role: ${u.role}`);
    console.log(`Password Hash: ${u.password}`);
    console.log('-------------------------');
  });

  await mongoose.disconnect();
  await mongoms.stop({ cleanup: false });
} catch (err) {
  console.error(err);
}
