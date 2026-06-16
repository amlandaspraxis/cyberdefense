import mongoose from 'mongoose';

const timelineEventSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
  },
  action: {
    type: String,
    required: true,
  },
  performedBy: {
    type: String,
    required: true,
  },
  comment: String,
});

const incidentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low'],
    required: true,
  },
  status: {
    type: String,
    enum: ['new', 'investigating', 'contained', 'resolved', 'closed'],
    default: 'new',
  },
  assignee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  assigneeName: {
    type: String,
    default: 'Unassigned',
  },
  alerts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Alert',
  }],
  mitreTactics: [String],
  mitreTechniques: [String],
  tags: [String],
  timeline: [timelineEventSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  }
});

incidentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const Incident = mongoose.model('Incident', incidentSchema);
export default Incident;
