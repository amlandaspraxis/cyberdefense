import DetectionRule from '../models/DetectionRule.js';
import SecurityLog from '../models/SecurityLog.js';
import Alert from '../models/Alert.js';
import Incident from '../models/Incident.js';
import User from '../models/User.js';

const defaultSigmaRules = [
  {
    name: 'Brute-Force Attack on Admin Account',
    description: 'Detects high numbers of failed login attempts targeting corporate administrative profiles.',
    severity: 'high',
    mitreTactic: 'Credential Access',
    mitreTechnique: 'Brute Force (T1110)',
    sigmaYaml: `title: Brute-Force Attack on Admin Account
status: experimental
description: Detects multiple failed authentication attempts on user portals.
logsource:
    service: auth-service
detection:
    selection:
        source: auth-service
        level: warning
    condition: selection
falsepositives:
    - User forgot password
level: high`,
    queryJson: { source: 'auth-service', level: 'warning' }
  },
  {
    name: 'Outbound Traffic Anomaly to Suspicious Host',
    description: 'Detects internal resources communicating with potential Command and Control (C2) servers.',
    severity: 'critical',
    mitreTactic: 'Command and Control',
    mitreTechnique: 'Commonly Used Port (T1043)',
    sigmaYaml: `title: Outbound Traffic Anomaly
status: active
description: Identifies outbound data packets going to known bad hosting endpoints.
logsource:
    service: firewall
detection:
    selection:
        source: firewall
        level: critical
    condition: selection
falsepositives:
    - Safe external update channel
level: critical`,
    queryJson: { source: 'firewall', level: 'critical' }
  },
  {
    name: 'Ransomware Indicators Detected',
    description: 'Detects batch file renaming operations or high disk write rates indicating ransomware payload activation.',
    severity: 'critical',
    mitreTactic: 'Impact',
    mitreTechnique: 'Data Encrypted for Impact (T1486)',
    sigmaYaml: `title: Ransomware Indicators Detected
status: active
description: Detects bulk writing anomalies associated with file system encryption.
logsource:
    service: endpoint-protection
detection:
    selection:
        source: endpoint-protection
        level: critical
    condition: selection
falsepositives:
    - Backup software compressing directory
level: critical`,
    queryJson: { source: 'endpoint-protection', level: 'critical' }
  },
  {
    name: 'SSH Port Scan Activity',
    description: 'Detects multiple rapid connection requests targeting SSH port 22.',
    severity: 'medium',
    mitreTactic: 'Discovery',
    mitreTechnique: 'Network Service Discovery (T1046)',
    sigmaYaml: `title: SSH Port Scan Activity
status: active
description: Identifies horizontal network scanning targeting port 22.
logsource:
    service: firewall
detection:
    selection:
        source: firewall
        level: warning
    condition: selection
falsepositives:
    - Internal auditing vulnerability scanner
level: medium`,
    queryJson: { source: 'firewall', level: 'warning' }
  }
];

const mockLogs = [
  // Brute force logs
  { source: 'auth-service', level: 'info', message: 'User log-in attempt succeeded for user amlan@gmail.com', ip: '192.168.1.15', user: 'amlan@gmail.com' },
  { source: 'auth-service', level: 'warning', message: 'Failed authentication attempt: User not found for admin@lpu.in', ip: '185.23.44.11', user: 'admin@lpu.in' },
  { source: 'auth-service', level: 'warning', message: 'Failed authentication attempt: Password incorrect for admin@lpu.in', ip: '185.23.44.11', user: 'admin@lpu.in' },
  { source: 'auth-service', level: 'warning', message: 'Failed authentication attempt: Account lockout triggered for admin@lpu.in', ip: '185.23.44.11', user: 'admin@lpu.in' },
  { source: 'auth-service', level: 'info', message: 'Session session_id_a89a0f terminated due to inactivity', ip: '192.168.1.4', user: 'kavya@gmail.com' },

  // Firewall logs C2
  { source: 'firewall', level: 'info', message: 'Inbound packet allowed from 8.8.8.8 to port 443', ip: '8.8.8.8' },
  { source: 'firewall', level: 'critical', message: 'Blocked outbound traffic: Connection payload matched known C2 signature to IP 185.23.44.11', ip: '185.23.44.11' },
  { source: 'firewall', level: 'warning', message: 'Connection reset: Outbound connection spike to host port 22 from 192.168.1.200', ip: '192.168.1.200' },
  { source: 'firewall', level: 'warning', message: 'Outbound TCP port sweep alert: port 22, 80, 443 from 192.168.1.200', ip: '192.168.1.200' },
  { source: 'firewall', level: 'info', message: 'Connection established: 192.168.1.12 to 52.4.1.92 on port 443', ip: '52.4.1.92' },

  // Endpoint Ransomware logs
  { source: 'endpoint-protection', level: 'info', message: 'File scan complete. Clean.', ip: '192.168.1.55' },
  { source: 'endpoint-protection', level: 'warning', message: 'Suspicious process write attempt: powershell.exe editing critical hosts file', ip: '192.168.1.55', user: 'mostofa' },
  { source: 'endpoint-protection', level: 'critical', message: 'Ransomware threat block: Crypt_Payload.dll isolated on workstation C-1029', ip: '192.168.1.99', user: 'mostofa' },

  // Web logs
  { source: 'web-app', level: 'info', message: 'GET /api/dashboard HTTP/1.1 200 OK', ip: '192.168.1.15', user: 'amlan@gmail.com' },
  { source: 'web-app', level: 'warning', message: 'POST /api/auth/admin-login HTTP/1.1 401 Unauthorized SQLi attempt suspected in payload parameter email', ip: '185.23.44.11' },
];

export const seedDatabase = async () => {
  try {
    // 0. Seed default users (individually if not already present)
    const defaultUsers = [
      { name: 'ICD Administrator', email: 'amlandas23@lpu.in', password: '@amlan23', role: 'admin' },
      { name: 'SOC Analyst',       email: 'socanalyst@gmail.com', password: 'Analyst@2026!',  role: 'analyst' },
      { name: 'Security Viewer',   email: 'viewer@gmail.com',     password: 'Viewer@2026!',   role: 'viewer' },
    ];

    let seededNew = false;
    for (const u of defaultUsers) {
      const exists = await User.findOne({ email: u.email.toLowerCase() });
      if (!exists) {
        await User.create(u);
        seededNew = true;
      }
    }

    if (seededNew) {
      console.log('Seeded default users.');
      console.log('  → Admin:    amlandas23@lpu.in   / @amlan23');
      console.log('  → Analyst:  socanalyst@gmail.com / Analyst@2026!');
      console.log('  → Viewer:   viewer@gmail.com     / Viewer@2026!');
    }

    // 1. Seed rules
    const ruleCount = await DetectionRule.countDocuments();
    if (ruleCount === 0) {
      await DetectionRule.insertMany(defaultSigmaRules);
      console.log('Seeded default detection rules.');
    }
  } catch (err) {
    console.error('Database seeding error:', err);
  }
};
