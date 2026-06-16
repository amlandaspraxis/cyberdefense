import express from 'express';
import axios from 'axios';
import { protect } from '../middleware/auth.js';
import { logAudit } from '../middleware/audit.js';
import Incident from '../models/Incident.js';
import Alert from '../models/Alert.js';

const router = express.Router();

const SYSTEM_PROMPT = `You are "Antigravity Copilot", an advanced AI SOC Security Copilot. 
Your goal is to assist SOC Analysts, Security Engineers, and Threat Hunters.
Provide highly technical, concise, and actionable guidance about alerts, incident responses, and mitigation.
If asked about general topics outside cybersecurity, gently redirect them back to cyber defense.
Always reply using clean, structure-based markdown format.`;

// Helper for Gemini API calls
async function askGemini(prompt, history = []) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Gemini API key is not configured.');
  }

  const contents = [];
  
  // Load history if any
  history.forEach(item => {
    contents.push({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.text }]
    });
  });

  // Add system prompt to the user input to enforce guidelines
  const fullPrompt = `${SYSTEM_PROMPT}\n\nUser Question: ${prompt}`;
  contents.push({
    role: 'user',
    parts: [{ text: fullPrompt }]
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const response = await axios.post(url, { contents }, {
    headers: { 'Content-Type': 'application/json' }
  });

  if (response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
    return response.data.candidates[0].content.parts[0].text;
  }
  throw new Error('Unexpected Gemini response structure.');
}

// @route   POST api/copilot/chat
// @desc    Generic chatbot endpoint
router.post('/chat', protect, async (req, res) => {
  const { prompt, history } = req.body;
  if (!prompt) {
    return res.status(400).json({ success: false, error: 'Prompt is required.' });
  }

  try {
    const reply = await askGemini(prompt, history || []);
    res.json({ success: true, data: reply });
  } catch (error) {
    console.error('Gemini API Error, falling back to mock response:', error.message);
    
    // Fallback Mock Responses for portfolio demo if key is invalid
    let mockReply = `### AI Security Assessment
    
Based on your inquiry regarding **${prompt}**, here are the findings and recommendations:

1. **Risk Analysis**: This activity should be monitored closely as it represents potential indicators of compromise (IOCs).
2. **Mitigation steps**:
   - Check source IP reputation and trace active sessions.
   - Quarantine affected hosts if persistence is suspected.
   - Enforce multi-factor authentication (MFA) on suspicious administrative profiles.
   - Restrict traffic ports via firewall access control lists (ACLs).

Let me know if you would like me to compile an investigation playbook or summarize any active SOC incidents.`;
    
    res.json({ success: true, data: mockReply, mock: true });
  }
});

// @route   POST api/copilot/summarize/:incidentId
// @desc    Generate a summary for an incident case
router.post('/summarize/:incidentId', protect, logAudit('summarize-incident'), async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.incidentId).populate('alerts');
    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    const alertDetails = incident.alerts.map(a => `- **Alert**: ${a.title} (Severity: ${a.severity}) matched log source: ${a.source}. matched IOC: ${a.ioc || 'none'}`).join('\n');
    const timelineDetails = incident.timeline.map(t => `- [${t.timestamp.toISOString()}] ${t.action} by ${t.performedBy}: ${t.comment || ''}`).join('\n');

    const prompt = `Please summarize this cybersecurity incident and provide brief mitigation guidelines:
    
**Case Title**: ${incident.title}
**Severity**: ${incident.severity}
**Status**: ${incident.status}
**Description**: ${incident.description}
**MITRE Tactics**: ${incident.mitreTactics.join(', ')}

**Associated Alerts**:
${alertDetails || 'No alerts connected.'}

**Case Timeline**:
${timelineDetails}
`;

    try {
      const summary = await askGemini(prompt);
      res.json({ success: true, data: summary });
    } catch (apiErr) {
      console.warn('Gemini API Error on Incident Summary. Using mock summary.');
      
      const mockSummary = `### Executive Summary for Case: ${incident.title}

#### 1. Incident Overview
This is a **${incident.severity.toUpperCase()}** severity case currently marked as **${incident.status.toUpperCase()}**. The incident was triggered due to indicators matching MITRE tactics: **${incident.mitreTactics.join(', ') || 'Initial Access'}**.

#### 2. Root Cause Analysis
The investigation timeline shows primary activity originating from matched alerts. System logs indicate automated scanning or malicious access attempts targeting application boundaries.

#### 3. Current Mitigation & Recommendations
- **Immediate Action**: Implement firewall blocking on associated IOC inputs.
- **Credential Rotation**: Force password changes for the affected accounts.
- **Monitoring**: Increase log retention and monitor connection logs for secondary ingress attempts.`;

      res.json({ success: true, data: mockSummary, mock: true });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST api/copilot/playbook/:alertId
// @desc    Generate a customized step-by-step investigation playbook
router.post('/playbook/:alertId', protect, logAudit('generate-playbook'), async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.alertId);
    if (!alert) {
      return res.status(404).json({ success: false, error: 'Alert not found' });
    }

    const prompt = `Generate a step-by-step SOC triage/investigation playbook for this alert:
    
**Alert Title**: ${alert.title}
**Source**: ${alert.source}
**Severity**: ${alert.severity}
**IOC**: ${alert.ioc || 'N/A'} (Type: ${alert.iocType || 'N/A'})
**MITRE ATT&CK Tactic**: ${alert.mitreMapping?.tactic || 'Execution'}
**MITRE ATT&CK Technique**: ${alert.mitreMapping?.technique || 'Command and Scripting Interpreter'}
`;

    try {
      const playbook = await askGemini(prompt);
      res.json({ success: true, data: playbook });
    } catch (apiErr) {
      console.warn('Gemini API Error on Playbook. Using mock playbook.');

      const mockPlaybook = `### Triage Playbook: ${alert.title}

Follow these operational steps to investigate this threat:

#### Phase 1: Verification & Triage
1. Check the local cache database to see if IOC **${alert.ioc || 'N/A'}** has active reputation flags.
2. Cross-reference source: **${alert.source}** log feeds to determine alert veracity.
3. Classify alert as **True Positive (TP)** or **False Positive (FP)**.

#### Phase 2: Scope & Containment
1. If TP, isolate the source host or account.
2. Inspect log timelines for related alerts within 5 minutes of event.
3. Review MITRE **${alert.mitreMapping?.technique || 'T1059'}** documentation for standard containment playbooks.

#### Phase 3: Mitigation
1. Update firewall ACLs to block the suspicious source.
2. Notify the affected team or system administrator.
3. Mark Alert Status as **Resolved**.`;

      res.json({ success: true, data: mockPlaybook, mock: true });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
