# ICD Platform: Intelligent Cyber Defense and Forensic Gateway

[Node.js Version: >= 18.0.0](https://nodejs.org/)
[React Version: 18.x](https://react.dev/)
[Tailwind CSS: v4](https://tailwindcss.com/)
[Database: MongoDB Memory Server](https://github.com/nodkz/mongodb-memory-server)
[AI Engine: Gemini Active](https://deepmind.google/technologies/gemini/)

The Intelligent Cyber Defense (ICD) Platform is an enterprise-grade Security Operations Center (SOC) dashboard and digital forensics gateway. It is designed for active Blue Team threat containment, log analysis (SIEM), and incident management. Leveraging distributed log pipelines, MITRE ATT&CK tactics alignment, live reputation checks (VirusTotal, AbuseIPDB), and an integrated Google Gemini AI Copilot, the platform automates threat intelligence and speeds up response times to under 15 minutes.

---

## Table of Contents
1. System Overview (The Basics)
2. Key Logic and Custom Implementations
   - A. Two-Factor Authentication (MFA OTP) via EmailJS
   - B. 10-Minute Inactivity Session Auto-Logout
   - C. Accurate Timezone Clock Offset Sync
   - D. Custom Radix UI Light/Dark Mode Toggler
   - E. Embedded Zero-Setup MongoDB Fallback
3. Project Architecture and Codebase Layout
4. Database Models and Schema Specifications
5. REST API Endpoints Specification
6. Installation and Setup Guide
7. Seeded Corporate Logins (For Testing)

---

## System Overview (The Basics)

The ICD Platform serves as a central operational console for cybersecurity analysts:
- SIEM (Security Information and Event Management): Ingests and displays log data generated from firewalls, auth-servers, endpoints, and web applications.
- Sigma Detection Engine: Searches log parameters against custom Sigma-compatible rules to flag threats.
- Incident Response Case Management: Groups related alerts, maps them to MITRE ATT&CK techniques, and assigns them to SOC analysts.
- DevSecOps Scanner: Runs checks across code files to identify credentials leak, vulnerability indicators, and secrets.
- AI Security Copilot: Links the dashboard directly with Google Gemini to guide containment steps and write Sigma rules.

---

## Key Logic and Custom Implementations

### A. Two-Factor Authentication (MFA OTP) via EmailJS
The portal implements a secure, two-stage authentication flow:
1. Credentials Validation: Checks email and password against stored database hashes using bcrypt via a POST /api/auth/login request.
2. OTP Generation: If credentials are correct, the frontend generates a random 6-digit verification code (100000 - 999999) and caches the user session temporarily.
3. EmailJS Dispatch: Sends the verification code to the user's email using the EmailJS REST API (https://api.emailjs.com/api/v1.0/email/send) with payload parameters:
   - service_id: VITE_EMAILJS_SERVICE_ID
   - template_id: VITE_EMAILJS_TEMPLATE_ID
   - user_id: VITE_EMAILJS_PUBLIC_KEY
   - template_params: { to_email, to_name, otp_code }
4. Fallback/Demo Mode: If EmailJS keys are not configured, the platform prints the OTP to the developer console and shows a clear banner alert with the code to allow quick out-of-the-box local testing.

### B. 10-Minute Inactivity Session Auto-Logout
To secure sensitive telemetry screens in corporate environments:
- Built in AuthContext.jsx, a global listener tracks user events: mousemove, keydown, click, scroll, and touchstart.
- An inactivity timeout is set for 10 minutes (600,000 ms). Any interaction resets the timer. If no event is detected within 10 minutes, the session is cleared from localStorage and the user is redirected to the login gate.

### C. Accurate Timezone Clock Offset Sync
- Refactored in Layout.jsx to sync the clock with the client's actual timezone instead of hardcoded UTC time.
- Uses new Date().getTimezoneOffset() to calculate local offset hours and minutes. Displays ticking time with the offset tag (e.g. 13:09:11 (GMT+05:30) for Indian Standard Time).

### D. Custom Radix UI Light/Dark Mode Toggler
The color scheme is designed based on Radix UI Colors:
- Accent: Royal Blue (#3D63DD) for key highlights, buttons, and active tabs.
- Grays: #8B8D98 and #70727d for borders, dividers, and secondary text.
- Dark Mode Background: #111111 for body, #161616 for sidebars/headers, and #1c1c1c for panels.
- Light Mode Background: #ffffff for body/panels, #f9f9fa` for sidebars/headers, and #f3f3f5 for widgets.
- Managed dynamically via document.documentElement.classList.add('light') and persisted via localStorage. Global overrides in index.css ensure high contrast and readability.

### E. Embedded Zero-Setup MongoDB Fallback
- Backend connection inside `server.js` checks if a remote/local MongoDB instance is active.
- If the connection fails or is left default, it launches an embedded MongoDB Memory Server (`mongodb-memory-server`) dynamically in the background.
- Unlike typical volatile in-memory setups, this server is configured with the `wiredTiger` storage engine and saves database files to disk inside [server/data/db_local](file:///d:/SOFTWARE/anticode/petv83l-icd/server/data/db_local), keeping data persistent across server restarts.
- It then seeds default corporate users, mock SIEM logs, Sigma rules, alerts, and incident response cases instantly, making it fully operational in any environment.

---

## Project Architecture and Codebase Layout

The workspace is divided into client and server folders:

```
petv83l-icd/
├── client/                     # Frontend Application
│   ├── src/
│   │   ├── components/         # Reusable layouts and route guards
│   │   │   ├── Layout.jsx      # Sidebar navigation, GMT clock, Theme Switcher
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx # Authentication state & 10m inactivity timeout
│   │   ├── pages/              # Core functional modules
│   │   │   ├── Dashboard.jsx
│   │   │   ├── ThreatIntelligence.jsx # IOC Lookup + Email Breach Scanner
│   │   │   ├── DetectionEngine.jsx
│   │   │   ├── IncidentResponse.jsx
│   │   │   ├── SecurityLogs.jsx
│   │   │   ├── AICopilot.jsx   # Gemini AI Chat interface
│   │   │   └── DevSecOps.jsx
│   │   ├── index.css           # Global custom Radix CSS variables
│   │   └── main.jsx
│   └── package.json
├── server/                     # Backend API Server
│   ├── data/
│   │   └── seedData.js         # Auto-seeding database routines
│   ├── middleware/
│   │   ├── auth.js             # JWT verification gate
│   │   └── audit.js            # Admin SIEM audit loggers
│   ├── models/                 # Database Schemas
│   ├── routes/                 # Routing controllers
│   │   ├── auth.js
│   │   ├── copilot.js          # Google Gemini AI connection
│   │   ├── detection.js
│   │   ├── devsecops.js
│   │   ├── incidents.js
│   │   ├── logs.js
│   │   └── threats.js          # VirusTotal, AbuseIPDB, and Email Breach Lookup
│   ├── server.js               # Database fallbacks & server startup
│   └── package.json
├── package.json                # Monorepo Workspaces Configuration
└── README.md
```

---

## Database Models and Schema Specifications

The platform is designed around 6 core MongoDB schemas:

1. User: Account models for role-based access control (RBAC). Stores name, email, password hash (bcrypt), and role (admin, analyst, viewer).
2. SecurityLog: Stores raw SIEM records. Tracks source (node), level (severity), message (payload), ip address, user handle, and timestamp.
3. DetectionRule: Sigma-compatible rule definitions. Stores rule name, MITRE mapping info (mitreTactic, mitreTechnique), raw sigmaYaml, and matching query parameters.
4. Alert: System alerts generated from rule matches. Stores title, severity, status (unhandled, triaged, dismissed), associated Indicators of Compromise (ioc), and matched raw log references.
5. Incident: Operational ticket cases correlating multiple alerts. Keeps assignee, severity, mitreTactics, custom tags, and a chronological history log (timeline).
6. ThreatIntel: Local database cache for IOC evaluations, storing vendor scores (VirusTotal, AbuseIPDB) to throttle API rate limits.

---

## REST API Endpoints Specification

### Authentication (/api/auth)
- POST /api/auth/register - Create new corporate credentials.
- POST /api/auth/login - Authenticate credentials and retrieve JWT.
- GET /api/auth/me - Get profile of current logged-in analyst.

### Threat Intelligence and Lookup (/api/threats)
- POST /api/threats/lookup - Query reputations for IPs, domains, or hashes.
- POST /api/threats/email-lookup - Scan email addresses against compromised breach registries.
- GET /api/threats/history - Retrieve recent lookup operational logs.

### Incident Management (/api/incidents)
- GET /api/incidents - List correlation case incidents.
- POST /api/incidents - Create new ticket case.
- PUT /api/incidents/:id - Update status, timeline, or tags of an incident.
- GET /api/incidents/alerts - List generated alerts.

### SIEM Logs and Ingestion (/api/logs)
- GET /api/logs - Query SIEM log events (with pagination, search, and severity filters).
- POST /api/logs/ingest - Ingest raw telemetry log event.
- GET /api/logs/correlation - Retrieve automated IP correlation groups.

### AI Copilot (/api/copilot)
- POST /api/copilot/chat - Dispatch log data & prompt inquiries to the Gemini API.

---

## Installation and Setup Guide

### 1. Pre-requisites
Make sure you have Node.js (version 18 or higher) installed.

### 2. Workspace Installation
Install dependencies for all workspaces concurrently from the root directory:
```bash
npm run install:all
```

### 3. Environment Settings
Create a .env file in the server/ directory:
```bash
cp .env.example server/.env
```
Open server/.env and update the parameters:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/icd-platform
JWT_SECRET=your_jwt_secret_here

# Credentials for live feeds (Optional)
VIRUSTOTAL_API_KEY=your_virustotal_api_key
ABUSEIPDB_API_KEY=your_abuseipdb_api_key

# Required for AI features
GEMINI_API_KEY=your_gemini_api_key

# Required for actual email dispatch of MFA OTPs (Optional)
VITE_EMAILJS_SERVICE_ID=your_service_id
VITE_EMAILJS_TEMPLATE_ID=your_template_id
VITE_EMAILJS_PUBLIC_KEY=your_public_key
```

### 4. Running the Platform
Launch both frontend and backend concurrently:
```bash
npm run dev
```
- The client web UI will run on: http://localhost:5173/
- The Express server API will run on: http://localhost:5000/

---

## Seeded Corporate Logins (For Testing)

For quick testing, use the corporate credentials or click the Quick-Connect buttons on the login portal:

| Role Profile | Email Address | Password | Access Rights |
| :--- | :--- | :--- | :--- |
| **Lead Administrator** | amlandas23@lpu.in | @amlan23 | Admin SIEM audit, DevSecOps, Incident assignment, Rule edits |
| **SOC Analyst** | socanalyst@gmail.com | Analyst@2026! | Incident management, Rule matches, Ingestion inputs, SIEM search |
| **Security Viewer** | viewer@gmail.com | Viewer@2026! | Read-only metrics overview dashboard |
