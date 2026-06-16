import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  userEmail: {
    type: String,
    required: true,
  },
  action: {
    type: String,
    required: true, // e.g. 'user-login', 'create-incident', 'threat-lookup', 'update-rule'
  },
  details: mongoose.Schema.Types.Mixed,
  ip: String,
  userAgent: String,
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
