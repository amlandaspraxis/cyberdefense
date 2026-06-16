import mongoose from 'mongoose';

const threatIntelSchema = new mongoose.Schema({
  ioc: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['ip', 'domain', 'hash', 'url'],
    required: true,
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low', 'clean'],
    default: 'clean',
  },
  reputationScore: {
    type: Number, // 0 to 100 malicious score
    default: 0,
  },
  vendorResults: {
    virusTotal: mongoose.Schema.Types.Mixed,
    abuseIPDB: mongoose.Schema.Types.Mixed,
    alienVault: mongoose.Schema.Types.Mixed,
  },
  tags: [String],
  lastUpdated: {
    type: Date,
    default: Date.now,
  }
});

const ThreatIntel = mongoose.model('ThreatIntel', threatIntelSchema);
export default ThreatIntel;
