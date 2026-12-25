import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { LoadingState } from './components/StatusUI';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import NetworkAssetsPage from './pages/NetworkAssetsPage';
import LiveSensorsPage from './pages/LiveSensorsPage';
import HealthMonitoringPage from './pages/HealthMonitoringPage';
import RiskAssessmentPage from './pages/RiskAssessmentPage';
import MlAnomalyPage from './pages/MlAnomalyPage';
import AlertsIncidentsPage from './pages/AlertsIncidentsPage';
import PredictiveMaintenancePage from './pages/PredictiveMaintenancePage';
import MaintenanceManagementPage from './pages/MaintenanceManagementPage';
import SimulationCentrePage from './pages/SimulationCentrePage';
import ReportsAuditPage from './pages/ReportsAuditPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#0B1120] flex items-center justify-center"><LoadingState /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="network" element={<NetworkAssetsPage />} />
            <Route path="sensors" element={<LiveSensorsPage />} />
            <Route path="health" element={<HealthMonitoringPage />} />
            <Route path="risk" element={<RiskAssessmentPage />} />
            <Route path="ml-anomaly" element={<MlAnomalyPage />} />
            <Route path="alerts" element={<AlertsIncidentsPage />} />
            <Route path="predictive" element={<PredictiveMaintenancePage />} />
            <Route path="maintenance" element={<MaintenanceManagementPage />} />
            <Route path="simulation" element={<SimulationCentrePage />} />
            <Route path="reports" element={<ReportsAuditPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
