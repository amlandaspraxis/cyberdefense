import express from 'express';
import Incident from '../models/Incident.js';
import Alert from '../models/Alert.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { logAudit } from '../middleware/audit.js';

const router = express.Router();

// ==================== ALERTS ====================

// @route   GET api/incidents/alerts
// @desc    Get all alerts (filtered)
router.get('/alerts', protect, async (req, res) => {
  try {
    const alerts = await Alert.find().sort({ createdAt: -1 });
    res.json({ success: true, data: alerts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   PUT api/incidents/alerts/:id/status
// @desc    Update alert status (e.g. false positive, triaged)
router.put('/alerts/:id/status', protect, logAudit('update-alert-status'), async (req, res) => {
  const { status } = req.body;
  try {
    const alert = await Alert.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!alert) return res.status(404).json({ success: false, error: 'Alert not found' });
    res.json({ success: true, data: alert });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});


// ==================== INCIDENTS ====================

// @route   GET api/incidents
// @desc    Get all cases
router.get('/', protect, async (req, res) => {
  try {
    const cases = await Incident.find()
      .populate('assignee', 'name email role')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: cases });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/incidents
// @desc    Create case manually
router.post('/', protect, logAudit('create-incident'), async (req, res) => {
  const { title, description, severity, alerts, mitreTactics, mitreTechniques, tags } = req.body;

  try {
    const newCase = await Incident.create({
      title,
      description,
      severity,
      alerts: alerts || [],
      mitreTactics: mitreTactics || [],
      mitreTechniques: mitreTechniques || [],
      tags: tags || [],
      timeline: [{
        action: 'Incident Created',
        performedBy: req.user.name,
        comment: 'Case opened by SOC analyst.'
      }]
    });

    // If alerts were attached, update their status to triaged
    if (alerts && alerts.length > 0) {
      await Alert.updateMany(
        { _id: { $in: alerts } },
        { status: 'triaged' }
      );
    }

    res.status(201).json({ success: true, data: newCase });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET api/incidents/:id
// @desc    Get case detail (with timeline & populated alerts)
router.get('/:id', protect, async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate('assignee', 'name email role')
      .populate('alerts');
    
    if (!incident) return res.status(404).json({ success: false, error: 'Case not found' });
    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   PUT api/incidents/:id/assign
// @desc    Assign case to analyst
router.put('/:id/assign', protect, logAudit('assign-incident'), async (req, res) => {
  const { userId } = req.body;

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, error: 'Case not found' });

    incident.assignee = user._id;
    incident.assigneeName = user.name;
    incident.timeline.push({
      action: 'Case Assigned',
      performedBy: req.user.name,
      comment: `Assigned to ${user.name} (${user.role})`
    });

    await incident.save();
    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   PUT api/incidents/:id/status
// @desc    Update status and add timeline event
router.put('/:id/status', protect, logAudit('update-incident-status'), async (req, res) => {
  const { status, comment } = req.body;

  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, error: 'Case not found' });

    const oldStatus = incident.status;
    incident.status = status;
    incident.timeline.push({
      action: 'Status Updated',
      performedBy: req.user.name,
      comment: `Status changed from '${oldStatus}' to '${status}'. ${comment || ''}`
    });

    await incident.save();
    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/incidents/:id/timeline
// @desc    Add manual comment/timeline event
router.post('/:id/timeline', protect, logAudit('add-timeline-comment'), async (req, res) => {
  const { comment } = req.body;

  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, error: 'Case not found' });

    incident.timeline.push({
      action: 'Note Added',
      performedBy: req.user.name,
      comment: comment
    });

    await incident.save();
    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
