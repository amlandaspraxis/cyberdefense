import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: String,
  source: {
    type: String,
    required: true, // e.g. 'Sigma Detection Engine', 'VirusTotal Scanner'
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low'],
    required: true,
  },
  status: {
    type: String,
    enum: ['unhandled', 'triaged', 'false-positive', 'resolved'],
    default: 'unhandled',
  },
  ioc: {
    type: String, // e.g., IP address, file hash, domain
    default: '',
  },
  iocType: {
    type: String, // e.g., 'ip', 'hash', 'domain', 'url'
    default: '',
  },
  mitreMapping: {
    tactic: String,
    technique: String,
  },
  ruleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DetectionRule',
    default: null,
  },
  matchedLog: mongoose.Schema.Types.Mixed, // The actual log block that triggered the alert
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

const Alert = mongoose.model('Alert', alertSchema);
export default Alert;
