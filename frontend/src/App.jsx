import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';

import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { FilesPage } from './pages/FilesPage';
import { SharedFilesPage } from './pages/SharedFilesPage';
import { FilePreviewPage } from './pages/FilePreviewPage';
import { VersionHistoryPage } from './pages/VersionHistoryPage';
import { MembersPage } from './pages/MembersPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedPage({ children }) {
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
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<RegisterPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/dashboard" element={<ProtectedPage><DashboardPage /></ProtectedPage>} />
            <Route path="/files" element={<ProtectedPage><FilesPage /></ProtectedPage>} />
            <Route path="/files/:id/preview" element={<ProtectedPage><FilePreviewPage /></ProtectedPage>} />
            <Route path="/files/:id/versions" element={<ProtectedPage><VersionHistoryPage /></ProtectedPage>} />
            <Route path="/shared" element={<ProtectedPage><SharedFilesPage /></ProtectedPage>} />
            <Route path="/members" element={<ProtectedPage><MembersPage /></ProtectedPage>} />
            <Route path="/activity" element={<ProtectedPage><ActivityLogsPage /></ProtectedPage>} />
            <Route path="/analytics" element={<ProtectedPage><AnalyticsPage /></ProtectedPage>} />
            <Route path="/settings" element={<ProtectedPage><SettingsPage /></ProtectedPage>} />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
