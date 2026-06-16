import express from 'express';
import fs from 'fs';
import path from 'path';
import { protect } from '../middleware/auth.js';
import { logAudit } from '../middleware/audit.js';

const router = express.Router();

// Helper to recursively list files to scan
function getFilesToScan(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    // Skip node_modules, .git, and client/build
    if (file === 'node_modules' || file === '.git' || file === 'dist' || file === '.gemini') {
      return;
    }
    
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      getFilesToScan(filePath, fileList);
    } else {
      // Only scan text/code files
      const ext = path.extname(file);
      if (['.js', '.html', '.css', '.json', '.php', '.env'].includes(ext)) {
        fileList.push(filePath);
      }
    }
  });
  
  return fileList;
}

// @route   POST api/devsecops/scan
// @desc    Execute security scan for secrets and dependencies
router.post('/scan', protect, logAudit('run-security-scan'), async (req, res) => {
  const rootDir = path.resolve('..'); // scan the workspace

  const secretFindings = [];
  const dependencyFindings = [];

  try {
    // 1. SECRET SCANNING
    const files = getFilesToScan(rootDir);
    
    // Regular expressions for secrets
    const rules = [
      { name: 'Firebase API Key', regex: /AIzaSy[A-Za-z0-9_-]{35}/g },
      { name: 'EmailJS Key', regex: /emailjs\.init\(['"][A-Za-z0-9_-]{17}['"]\)/g },
      { name: 'Generic Secret Variable', regex: /(secret|password|api_key|apikey)\s*=\s*['"][a-zA-Z0-9_!@#$%-^&*()]{8,}['"]/gi },
    ];

    files.forEach(file => {
      try {
        const content = fs.readFileSync(file, 'utf8');
        
        rules.forEach(rule => {
          let match;
          // reset regex index
          rule.regex.lastIndex = 0;
          
          while ((match = rule.regex.exec(content)) !== null) {
            // Get relative path for clean UI presentation
            const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
            
            // Extract a snippet around the match
            const startIndex = Math.max(0, match.index - 30);
            const endIndex = Math.min(content.length, match.index + match[0].length + 30);
            const snippet = content.substring(startIndex, endIndex).replace(/\r?\n/g, ' ').trim();

            secretFindings.push({
              ruleName: rule.name,
              file: relPath,
              line: content.substring(0, match.index).split('\n').length,
              severity: 'critical',
              snippet: `...${snippet}...`,
              remediation: 'Move secret credential to a server-side .env file and reference it securely.'
            });
          }
        });
      } catch (err) {
        // Skip unreadable files
      }
    });

    // 2. DEPENDENCY SCANNING
    // We check the package.json dependencies and compare them to simple static list of known vulnerable libraries for demo purposes
    const packageFiles = ['package.json', 'server/package.json', 'client/package.json'];
    packageFiles.forEach(pf => {
      const fullPath = path.join(rootDir, pf);
      if (fs.existsSync(fullPath)) {
        try {
          const pkg = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
          
          // Static vulnerable database mocks
          const vulnerabilities = [
            { name: 'axios', minAffected: '1.0.0', maxAffected: '1.6.0', id: 'CVE-2023-45857', severity: 'high', remediation: 'Upgrade axios to version >= 1.6.1' },
            { name: 'jsonwebtoken', minAffected: '9.0.0', maxAffected: '9.0.1', id: 'CVE-2023-26159', severity: 'critical', remediation: 'Upgrade jsonwebtoken to >= 9.0.2' },
            { name: 'express', minAffected: '4.0.0', maxAffected: '4.18.0', id: 'CVE-2022-24999', severity: 'medium', remediation: 'Upgrade express to >= 4.18.2' }
          ];

          vulnerabilities.forEach(v => {
            if (deps[v.name]) {
              dependencyFindings.push({
                package: v.name,
                currentVersion: deps[v.name],
                id: v.id,
                severity: v.severity,
                file: pf,
                remediation: v.remediation
              });
            }
          });
        } catch (err) {
          // ignore parsing error
        }
      }
    });

    // If no real findings, add a clean alert to confirm successful scan
    res.json({
      success: true,
      timestamp: new Date(),
      summary: {
        totalFilesScanned: files.length,
        secretsFound: secretFindings.length,
        vulnerabilitiesFound: dependencyFindings.length,
      },
      secrets: secretFindings,
      dependencies: dependencyFindings
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
