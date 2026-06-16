import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';

// Pages
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ThreatIntelligence from './pages/ThreatIntelligence.jsx';
import DetectionEngine from './pages/DetectionEngine.jsx';
import IncidentResponse from './pages/IncidentResponse.jsx';
import SecurityLogs from './pages/SecurityLogs.jsx';
import AICopilot from './pages/AICopilot.jsx';
import DevSecOps from './pages/DevSecOps.jsx';

function App() {
  return (
    <AuthProvider>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* Public Authentication Portal */}
          <Route path="/login" element={<Login />} />

          {/* Protected SOC Panel Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/threats"
            element={
              <ProtectedRoute>
                <Layout>
                  <ThreatIntelligence />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/detection"
            element={
              <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                <Layout>
                  <DetectionEngine />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/incidents"
            element={
              <ProtectedRoute>
                <Layout>
                  <IncidentResponse />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/logs"
            element={
              <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                <Layout>
                  <SecurityLogs />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/copilot"
            element={
              <ProtectedRoute>
                <Layout>
                  <AICopilot />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/devsecops"
            element={
              <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                <Layout>
                  <DevSecOps />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Catch-all Redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
