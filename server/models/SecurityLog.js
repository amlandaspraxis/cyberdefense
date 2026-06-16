import mongoose from 'mongoose';

const securityLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  source: {
    type: String,
    required: true, // e.g. 'auth-service', 'firewall', 'web-app', 'database'
    index: true,
  },
  level: {
    type: String,
    enum: ['info', 'warning', 'error', 'critical'],
    default: 'info',
    index: true,
  },
  message: {
    type: String,
    required: true,
  },
  ip: String,
  user: String,
  metadata: mongoose.Schema.Types.Mixed, // Key-value object for customized log structures
});

// Create text index for full-text search
securityLogSchema.index({ message: 'text', source: 'text', user: 'text', ip: 'text' });

const SecurityLog = mongoose.model('SecurityLog', securityLogSchema);
export default SecurityLog;
