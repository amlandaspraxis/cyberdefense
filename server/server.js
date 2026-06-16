import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

// Route imports
import authRoutes from './routes/auth.js';
import threatRoutes from './routes/threats.js';
import incidentRoutes from './routes/incidents.js';
import logRoutes from './routes/logs.js';
import detectionRoutes from './routes/detection.js';
import copilotRoutes from './routes/copilot.js';
import devsecopsRoutes from './routes/devsecops.js';

// Database seeder
import { seedDatabase } from './data/seedData.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middlewares
app.use(helmet());
app.use(cors({
  origin: '*', // For development flexibility
  credentials: true
}));

// Request Logger
app.use(morgan('dev'));

// Body Parser
app.use(express.json());

// Rate Limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests from this IP, please try again after 15 minutes.' }
});
app.use('/api', apiLimiter);

// ─────────────────────────────────────────────────────────────────────────────
// Database Connection — tries real MongoDB first, falls back to in-memory
// ─────────────────────────────────────────────────────────────────────────────
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;
  const hasUri = mongoUri && !mongoUri.includes('placeholder');

  if (hasUri) {
    try {
      console.log('🔌 Connecting to configured MongoDB URI...');
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2000 });
      console.log('✅ MongoDB connection established.');
      return;
    } catch (err) {
      console.warn('⚠️  MongoDB connection failed, falling back to local persistent store:', err.message);
    }
  }

  // Fallback: MongoDB Memory Server with local disk persistence
  try {
    console.log('⚙️  Starting embedded persistent MongoDB Memory Server...');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const path = await import('path');
    const fs = await import('fs');

    const dbPath = path.join(process.cwd(), 'data/db_local');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }

    const mongoms = await MongoMemoryServer.create({
      instance: {
        dbPath: dbPath,
        storageEngine: 'wiredTiger',
      }
    });
    const uri = mongoms.getUri();
    await mongoose.connect(uri, { dbName: 'icd-platform' });
    console.log('✅ Local persistent MongoDB started successfully (data saved in server/data/db_local).');
  } catch (err) {
    console.error('❌ All MongoDB connection methods failed:', err.message);
    console.error('   Please ensure mongodb-memory-server is installed: npm install in server/');
    process.exit(1);
  }
};

// Connect then seed
connectDB().then(async () => {
  await seedDatabase();
}).catch(err => {
  console.error('Fatal startup error:', err);
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/threats', threatRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/detection', detectionRoutes);
app.use('/api/copilot', copilotRoutes);
app.use('/api/devsecops', devsecopsRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date(), db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: 'Internal Server Error' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`\n🛡️  ICD Platform Server running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
});
