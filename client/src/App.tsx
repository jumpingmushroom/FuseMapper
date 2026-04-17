import { Routes, Route } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ResponsiveGate } from './components/layout/ResponsiveGate';
import { Dashboard } from './pages/Dashboard';
import { PanelEditor } from './pages/PanelEditor';
import { RoomsPage } from './pages/RoomsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <ResponsiveGate>
      <AppShell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/panels/:id" element={<PanelEditor />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppShell>
    </ResponsiveGate>
  );
}
