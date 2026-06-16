import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'icd_super_secret_jwt_key_2026', {
    expiresIn: '8h',
  });
};

// Seed default users if they don't exist
router.get('/seed', async (req, res) => {
  try {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      return res.status(200).json({ success: true, message: 'Users already exist.' });
    }

    const defaultUsers = [
      { name: 'ICD Administrator', email: 'amlandas23@lpu.in',   password: '@amlan23', role: 'admin' },
      { name: 'SOC Analyst',       email: 'socanalyst@gmail.com', password: 'Analyst@2026!',    role: 'analyst' },
      { name: 'Security Viewer',   email: 'viewer@gmail.com',     password: 'Viewer@2026!',     role: 'viewer' },
    ];

    for (const u of defaultUsers) {
      await User.create(u);
    }

    res.status(201).json({ success: true, message: 'Default users seeded successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/auth/register
// @desc    Register user
router.post('/register', async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ success: false, error: 'User already exists' });
    }

    // Reject admin registrations
    if (role === 'admin') {
      return res.status(400).json({ success: false, error: 'Registration of Administrator accounts is not permitted.' });
    }

    // Domain validation (matching frontend restriction but server-side enforced)
    const allowedDomains = ["gmail.com", "outlook.com", "lpu.in", "ehow.com"];
    const emailDomain = email.split('@')[1];
    if (!allowedDomains.includes(emailDomain)) {
      return res.status(400).json({ success: false, error: 'Email domain not authorized. Access restricted to corporate and student domains.' });
    }

    user = await User.create({
      name,
      email,
      password,
      role: role || 'analyst', // default to analyst
    });

    const token = generateToken(user._id);

    // Audit log
    await AuditLog.create({
      userEmail: user.email,
      action: 'user-signup',
      details: { role: user.role, name: user.name },
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Set last login time
    user.lastLogin = Date.now();
    await user.save();

    const token = generateToken(user._id);

    // Audit log
    await AuditLog.create({
      userId: user._id,
      userEmail: user.email,
      action: 'user-login',
      details: { role: user.role },
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent']
    });

    res.json({
      success: true,
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET api/auth/me
// @desc    Get current user details
router.get('/me', protect, async (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      status: req.user.status,
      lastLogin: req.user.lastLogin
    }
  });
});

export default router;
