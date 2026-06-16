import mongoose from 'mongoose';

const detectionRuleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  description: String,
  sigmaYaml: {
    type: String,
    required: true,
  },
  queryJson: {
    type: mongoose.Schema.Types.Mixed, // The query generated to search logs, e.g. { source: 'auth-service', level: 'warning' }
    required: true,
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low'],
    required: true,
  },
  mitreTactic: {
    type: String,
    required: true,
  },
  mitreTechnique: {
    type: String,
    required: true,
  },
  enabled: {
    type: Boolean,
    default: true,
  },
  alertCount: {
    type: Number,
    default: 0,
  },
  lastTriggered: Date,
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

const DetectionRule = mongoose.model('DetectionRule', detectionRuleSchema);
export default DetectionRule;
