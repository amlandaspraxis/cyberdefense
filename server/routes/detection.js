import express from 'express';
import yaml from 'js-yaml';
import DetectionRule from '../models/DetectionRule.js';
import SecurityLog from '../models/SecurityLog.js';
import Alert from '../models/Alert.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { logAudit } from '../middleware/audit.js';

const router = express.Router();

// @route   GET api/detection/rules
// @desc    Get all detection rules
router.get('/rules', protect, async (req, res) => {
  try {
    const rules = await DetectionRule.find().sort({ createdAt: -1 });
    res.json({ success: true, data: rules });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/detection/rules
// @desc    Create detection rule from Sigma YAML
router.post('/rules', protect, authorize('admin', 'analyst'), logAudit('create-detection-rule'), async (req, res) => {
  const { name, description, sigmaYaml, severity, mitreTactic, mitreTechnique } = req.body;

  try {
    // Basic Sigma YAML compilation to Mongo query logic
    let queryJson = {};
    try {
      const doc = yaml.load(sigmaYaml);
      // Compile search identifiers from Sigma structure
      if (doc.detection && doc.detection.selection) {
        // Simple Sigma selection compilation: selection: source: 'auth-service', level: 'warning'
        const selection = doc.detection.selection;
        Object.keys(selection).forEach(key => {
          queryJson[key] = selection[key];
        });
      } else {
        return res.status(400).json({ success: false, error: 'Invalid Sigma rule: missing detection.selection block.' });
      }
    } catch (err) {
      return res.status(400).json({ success: false, error: 'Failed to parse Sigma YAML: ' + err.message });
    }

    const rule = await DetectionRule.create({
      name,
      description,
      sigmaYaml,
      queryJson,
      severity,
      mitreTactic,
      mitreTechnique,
    });

    res.status(201).json({ success: true, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   DELETE api/detection/rules/:id
// @desc    Delete detection rule
router.delete('/rules/:id', protect, authorize('admin'), logAudit('delete-detection-rule'), async (req, res) => {
  try {
    const rule = await DetectionRule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ success: false, error: 'Rule not found' });
    res.json({ success: true, message: 'Detection rule deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   PUT api/detection/rules/:id/toggle
// @desc    Toggle rule status
router.put('/rules/:id/toggle', protect, authorize('admin', 'analyst'), logAudit('toggle-detection-rule'), async (req, res) => {
  try {
    const rule = await DetectionRule.findById(req.params.id);
    if (!rule) return res.status(404).json({ success: false, error: 'Rule not found' });

    rule.enabled = !rule.enabled;
    await rule.save();

    res.json({ success: true, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/detection/run
// @desc    Run the detection engine on recent logs to generate alerts
router.post('/run', protect, authorize('admin', 'analyst'), logAudit('run-detection-engine'), async (req, res) => {
  try {
    const rules = await DetectionRule.find({ enabled: true });
    let alertsGenerated = 0;

    for (const rule of rules) {
      // Find matching logs from the last 15 minutes that haven't been correlated into alerts yet
      const timeWindow = new Date(Date.now() - 15 * 60 * 1000);
      const query = {
        ...rule.queryJson,
        timestamp: { $gte: timeWindow }
      };

      const matchingLogs = await SecurityLog.find(query);

      for (const log of matchingLogs) {
        // Avoid duplicate alerts for the exact same log within short interval
        const duplicate = await Alert.findOne({
          ruleId: rule._id,
          createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) },
          matchedLog: { $ne: null }, // or specifically match IP/user
          ioc: log.ip || log.user || ''
        });

        if (!duplicate) {
          await Alert.create({
            title: `Rule Match: ${rule.name}`,
            description: rule.description,
            source: 'Sigma Detection Engine',
            severity: rule.severity,
            status: 'unhandled',
            ioc: log.ip || log.user || '',
            iocType: log.ip ? 'ip' : (log.user ? 'user' : ''),
            mitreMapping: {
              tactic: rule.mitreTactic,
              technique: rule.mitreTechnique,
            },
            ruleId: rule._id,
            matchedLog: log
          });

          // Update trigger state
          rule.alertCount += 1;
          rule.lastTriggered = Date.now();
          await rule.save();

          alertsGenerated += 1;
        }
      }
    }

    res.json({ success: true, message: `Detection pass complete. Generated ${alertsGenerated} alert(s).` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
