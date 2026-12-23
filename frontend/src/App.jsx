import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';

import { DashboardPage } from './pages/DashboardPage';
import { FilesPage } from './pages/FilesPage';
import { SharedFilesPage } from './pages/SharedFilesPage';
import { FilePreviewPage } from './pages/FilePreviewPage';
import { VersionHistoryPage } from './pages/VersionHistoryPage';
import { MembersPage } from './pages/MembersPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function DemoPage({ children }) {
  return (
    <ProtectedRoute>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/signup" element={<Navigate to="/dashboard" replace />} />
            <Route path="/register" element={<Navigate to="/dashboard" replace />} />

            <Route path="/dashboard" element={<DemoPage><DashboardPage /></DemoPage>} />
            <Route path="/files" element={<DemoPage><FilesPage /></DemoPage>} />
            <Route path="/files/:id/preview" element={<DemoPage><FilePreviewPage /></DemoPage>} />
            <Route path="/files/:id/versions" element={<DemoPage><VersionHistoryPage /></DemoPage>} />
            <Route path="/shared" element={<DemoPage><SharedFilesPage /></DemoPage>} />
            <Route path="/members" element={<DemoPage><MembersPage /></DemoPage>} />
            <Route path="/activity" element={<DemoPage><ActivityLogsPage /></DemoPage>} />
            <Route path="/analytics" element={<DemoPage><AnalyticsPage /></DemoPage>} />
            <Route path="/settings" element={<DemoPage><SettingsPage /></DemoPage>} />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
