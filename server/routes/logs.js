import express from 'express';
import SecurityLog from '../models/SecurityLog.js';
import { protect } from '../middleware/auth.js';
import { logAudit } from '../middleware/audit.js';

const router = express.Router();

// @route   GET api/logs
// @desc    Get logs with full-text search, pagination, and filter levels/sources
router.get('/', protect, async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const search = req.query.search || '';
  const level = req.query.level || '';
  const source = req.query.source || '';

  const query = {};

  // Level filter
  if (level) {
    query.level = level;
  }

  // Source filter
  if (source) {
    query.source = source;
  }

  // Search filter
  if (search) {
    query.$text = { $search: search };
  }

  try {
    const total = await SecurityLog.countDocuments(query);
    const logs = await SecurityLog.find(query)
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/logs/ingest
// @desc    Ingest security logs (single or array of logs)
router.post('/ingest', async (req, res) => {
  const logsData = Array.isArray(req.body) ? req.body : [req.body];

  try {
    const logsToCreate = logsData.map(log => ({
      timestamp: log.timestamp || new Date(),
      source: log.source || 'syslog',
      level: log.level || 'info',
      message: log.message,
      ip: log.ip || null,
      user: log.user || null,
      metadata: log.metadata || {},
    }));

    const createdLogs = await SecurityLog.insertMany(logsToCreate);
    res.status(201).json({ success: true, count: createdLogs.length });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// @route   GET api/logs/correlation
// @desc    Correlate warning/critical logs by user or IP address
router.get('/correlation', protect, async (req, res) => {
  try {
    // Look back 1 hour for correlation
    const timeLimit = new Date(Date.now() - 60 * 60 * 1000);

    const pipeline = [
      {
        $match: {
          timestamp: { $gte: timeLimit },
          level: { $in: ['warning', 'critical'] },
          ip: { $ne: null }
        }
      },
      {
        $group: {
          _id: { ip: '$ip', source: '$source' },
          count: { $sum: 1 },
          messages: { $push: '$message' },
          firstSeen: { $min: '$timestamp' },
          lastSeen: { $max: '$timestamp' }
        }
      },
      {
        $match: {
          count: { $gte: 3 } // At least 3 warnings/critical alerts from same source/IP within hour
        }
      },
      {
        $sort: { count: -1 }
      }
    ];

    const correlation = await SecurityLog.aggregate(pipeline);
    res.json({ success: true, data: correlation });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
