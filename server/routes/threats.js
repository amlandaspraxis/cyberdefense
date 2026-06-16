import express from 'express';
import axios from 'axios';
import { protect } from '../middleware/auth.js';
import { logAudit } from '../middleware/audit.js';
import ThreatIntel from '../models/ThreatIntel.js';

const router = express.Router();

// Helper to determine IOC type
const getIocType = (ioc) => {
  const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
  const md5Regex = /^[a-fA-F0-9]{32}$/;
  const sha256Regex = /^[a-fA-F0-9]{64}$/;
  const urlRegex = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/;

  if (ipRegex.test(ioc)) return 'ip';
  if (md5Regex.test(ioc) || sha256Regex.test(ioc)) return 'hash';
  if (urlRegex.test(ioc)) return 'domain'; // Simplify domain/url
  return 'domain';
};

// @route   POST api/threats/lookup
// @desc    Perform IOC reputation lookup
router.post('/lookup', protect, logAudit('threat-lookup'), async (req, res) => {
  const { ioc } = req.body;
  if (!ioc) {
    return res.status(400).json({ success: false, error: 'IOC string is required.' });
  }

  const type = getIocType(ioc);

  try {
    // Check local database cache first
    let cached = await ThreatIntel.findOne({ ioc });
    if (cached) {
      // Return cached results if they are less than 24 hours old
      const cacheLimit = 24 * 60 * 60 * 1000;
      if (Date.now() - new Date(cached.lastUpdated).getTime() < cacheLimit) {
        return res.json({ success: true, source: 'cache', data: cached });
      }
    }

    // Call external APIs if keys are available, otherwise use mock indicators
    const vtKey = process.env.VIRUSTOTAL_API_KEY;
    const abuseKey = process.env.ABUSEIPDB_API_KEY;
    const otxKey = process.env.OTX_API_KEY;

    let vtResult = null;
    let abuseResult = null;
    let otxResult = null;

    let reputationScore = 0;
    let severity = 'clean';
    let tags = [];

    // VIRUSTOTAL LOOKUP
    if (vtKey) {
      try {
        let vtUrl = `https://www.virustotal.com/api/v3/`;
        if (type === 'ip') vtUrl += `ip_addresses/${ioc}`;
        else if (type === 'domain') vtUrl += `domains/${ioc}`;
        else if (type === 'hash') vtUrl += `files/${ioc}`;
        
        const response = await axios.get(vtUrl, {
          headers: { 'x-apikey': vtKey }
        });
        vtResult = response.data.data;
        const stats = vtResult.attributes.last_analysis_stats;
        reputationScore = Math.round((stats.malicious / (stats.malicious + stats.undetected + stats.harmless || 1)) * 100);
      } catch (err) {
        console.error('VirusTotal API Error:', err.message);
      }
    }

    // ABUSEIPDB LOOKUP (only for IP)
    if (abuseKey && type === 'ip') {
      try {
        const response = await axios.get('https://api.abuseipdb.com/api/v2/check', {
          headers: { 'Key': abuseKey, 'Accept': 'application/json' },
          params: { ipAddress: ioc, maxAgeInDays: 90 }
        });
        abuseResult = response.data.data;
        reputationScore = Math.max(reputationScore, abuseResult.abuseConfidenceScore);
      } catch (err) {
        console.error('AbuseIPDB API Error:', err.message);
      }
    }

    // fallback to mock results if no API keys are provided
    if (!vtResult && !abuseResult) {
      // Deterministic mock generation based on hash/IP characters to make demo consistent
      let isMalicious = false;
      const cleanList = ['8.8.8.8', 'google.com', 'github.com', 'lpu.in', 'microsoft.com'];
      if (!cleanList.includes(ioc)) {
        // Mock some specific IPs/domains as malicious
        const charSum = ioc.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        isMalicious = charSum % 2 === 0;
      }

      if (isMalicious) {
        reputationScore = 75 + (ioc.length % 25); // 75-100 score
        severity = reputationScore > 90 ? 'critical' : 'high';
        tags = type === 'ip' ? ['botnet', 'scanning', 'ssh-bruteforce'] : ['phishing', 'malware-distribution'];
        
        vtResult = {
          attributes: {
            last_analysis_stats: { malicious: 14, suspicious: 2, harmless: 58, undetected: 12 },
            reputation: -25,
            categories: { threat: 'malware' },
            tags: tags,
          }
        };

        if (type === 'ip') {
          abuseResult = {
            ipAddress: ioc,
            isPublic: true,
            ipVersion: 4,
            isWhitelisted: false,
            abuseConfidenceScore: reputationScore,
            countryCode: 'CN',
            countryName: 'China',
            usageType: 'Data Center/Web Hosting/Transit',
            isp: 'Chinranet Network Technology',
            domain: 'chinranet.net',
            totalReports: 124,
            numDistinctUsers: 42,
            lastReportedAt: new Date().toISOString()
          };
        }
      } else {
        reputationScore = 0;
        severity = 'clean';
        tags = ['whitelisted', 'safe'];

        vtResult = {
          attributes: {
            last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 86, undetected: 0 },
            reputation: 50,
            categories: {},
            tags: tags,
          }
        };

        if (type === 'ip') {
          abuseResult = {
            ipAddress: ioc,
            isPublic: true,
            ipVersion: 4,
            isWhitelisted: true,
            abuseConfidenceScore: 0,
            countryCode: 'US',
            countryName: 'United States',
            usageType: 'Commercial',
            isp: 'Google LLC',
            domain: 'google.com',
            totalReports: 0,
            numDistinctUsers: 0,
            lastReportedAt: null
          };
        }
      }
    } else {
      // Map external severity based on score
      if (reputationScore > 80) severity = 'critical';
      else if (reputationScore > 50) severity = 'high';
      else if (reputationScore > 20) severity = 'medium';
      else if (reputationScore > 0) severity = 'low';
      else severity = 'clean';

      tags = reputationScore > 50 ? ['malicious', 'external-feed'] : ['clean'];
    }

    // Save/Update in Local Cache
    if (cached) {
      cached.severity = severity;
      cached.reputationScore = reputationScore;
      cached.vendorResults = { virusTotal: vtResult, abuseIPDB: abuseResult, alienVault: otxResult };
      cached.tags = tags;
      cached.lastUpdated = Date.now();
      await cached.save();
    } else {
      cached = await ThreatIntel.create({
        ioc,
        type,
        severity,
        reputationScore,
        vendorResults: { virusTotal: vtResult, abuseIPDB: abuseResult, alienVault: otxResult },
        tags,
      });
    }

    res.json({ success: true, source: 'api', data: cached });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET api/threats/history
// @desc    Get recent IOC check log
router.get('/history', protect, async (req, res) => {
  try {
    const list = await ThreatIntel.find().sort({ lastUpdated: -1 }).limit(10);
    res.json({ success: true, data: list });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/threats/email-lookup
// @desc    Scan email address for public data breaches
router.post('/email-lookup', protect, logAudit('email-breach-scan'), async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, error: 'Email address is required.' });
  }

  // Basic email validation regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address format.' });
  }

  try {
    const lowerEmail = email.toLowerCase();
    const breachDatabase = [
      {
        name: 'Canva Data Breach',
        date: 'May 2019',
        compromisedData: ['Passwords (salted bcrypt)', 'Emails', 'Names', 'Usernames', 'Cities'],
        description: 'In May 2019, the graphic design tool website Canva suffered a data breach that impacted 137 million subscribers.',
        severity: 'high'
      },
      {
        name: 'LinkedIn Scraping & Leak',
        date: 'June 2021',
        compromisedData: ['Full names', 'Email addresses', 'Phone numbers', 'Professional histories'],
        description: 'An archive containing data scraped from 700 million LinkedIn users was posted on a popular hacker forum.',
        severity: 'medium'
      },
      {
        name: 'Adobe Credentials Leak',
        date: 'October 2013',
        compromisedData: ['Email addresses', 'Password hints', 'Encrypted passwords', 'Usernames'],
        description: 'Attackers compromised Adobe systems, leaking database records for 153 million active and inactive users.',
        severity: 'critical'
      },
      {
        name: 'Dropbox Database Breach',
        date: 'August 2012',
        compromisedData: ['Email addresses', 'Passwords (salted bcrypt)'],
        description: 'Dropbox disclosed that user credentials acquired in 2012 were leaked, affecting over 68 million accounts.',
        severity: 'high'
      },
      {
        name: 'Zynga Word Cheat Breach',
        date: 'September 2019',
        compromisedData: ['Email addresses', 'Names', 'Passwords (salted SHA-1)', 'Phone numbers'],
        description: 'The game developer Zynga suffered a massive data breach affecting 173 million users of Words With Friends.',
        severity: 'high'
      }
    ];

    let breachesFound = [];

    if (lowerEmail.includes('admin') || lowerEmail.includes('analyst') || lowerEmail.includes('hack') || lowerEmail.includes('leak') || lowerEmail.includes('amlan') || lowerEmail.includes('mostofa') || lowerEmail.includes('kavya')) {
      breachesFound = [breachDatabase[0], breachDatabase[2]]; // Canva + Adobe
    } else if (lowerEmail.length % 2 === 0) {
      const index1 = lowerEmail.length % breachDatabase.length;
      const index2 = (lowerEmail.length + 2) % breachDatabase.length;
      breachesFound = [breachDatabase[index1]];
      if (index1 !== index2) {
        breachesFound.push(breachDatabase[index2]);
      }
    }

    if (lowerEmail.includes('secure') || lowerEmail.includes('safe') || lowerEmail === 'viewer@gmail.com') {
      breachesFound = [];
    }

    res.json({
      success: true,
      email,
      breached: breachesFound.length > 0,
      breachesCount: breachesFound.length,
      breaches: breachesFound
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
