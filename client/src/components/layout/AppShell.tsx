import { useState, useEffect, type ReactNode } from 'react';
import { Link, useLocation, useParams, Routes, Route } from 'react-router-dom';
import {
  LayoutDashboard,
  Home,
  Settings,
  Menu,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { UndoToast } from '@/components/ui/UndoToast';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { AddFab } from '@/components/ui/AddFab';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { usePanel } from '@/hooks/usePanels';
import type { PanelWithRows } from '@fusemapper/shared';

/** Rendered inside a /panels/:id Route so useParams returns the panel id.
 *  The API response includes rows even though the TS type says PanelWithFuses,
 *  so we cast the same way PanelEditor does. */
function CommandPaletteForPanel() {
  const { id = '' } = useParams<{ id: string }>();
  const { data } = usePanel(id);
  const panel = (data ?? null) as unknown as PanelWithRows | null;
  return <CommandPalette currentPanel={panel} />;
}

interface AppShellProps {
  children: ReactNode;
}

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/rooms', icon: Home, label: 'Rooms' },
  { path: '/settings', icon: Settings, label: 'Settings' },
];

function SearchButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      onClick={() => useCommandPalette.getState().setOpen(true)}
      aria-keyshortcuts="Control+K Meta+K"
      className={`flex items-center gap-3 h-10 px-3 rounded border text-sm font-medium transition-colors ${className}`}
    >
      <Search size={18} aria-hidden />
      Search
      <kbd aria-hidden className="ml-auto font-mono text-xs">Ctrl K</kbd>
    </button>
  );
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const bp = useBreakpoint();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const palette = useCommandPalette.getState();
        // Never stack on another dialog: jumping away would lose what was typed there.
        if (palette.open || !document.querySelector('[role="dialog"]')) palette.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="min-h-screen flex">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — w-14 icon-only rail on tablet, w-60 full on desktop */}
      <aside
        className={`fixed lg:sticky lg:h-screen inset-y-0 left-0 z-50 bg-slate-chrome-900 text-white border-r border-slate-chrome-700 flex flex-col
          transform transition-transform lg:transform-none
          ${bp === 'tablet' ? 'w-14' : 'w-60'}
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Brand block */}
        <div className={`flex items-center border-b border-slate-chrome-700 ${bp === 'tablet' ? 'justify-center px-0 py-5' : 'gap-3 px-5 py-5'}`}>
          <Zap size={18} className="stroke-white flex-shrink-0" />
          {bp !== 'tablet' && (
            <span className="text-base font-medium leading-none">FuseMapper</span>
          )}
          {bp !== 'tablet' && (
            <button
              className="lg:hidden ml-auto p-2 hover:bg-slate-chrome-800 rounded"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {bp !== 'tablet' && (
          <SearchButton className="mx-3 mt-3 border-slate-chrome-700 text-slate-300 hover:text-white hover:bg-slate-chrome-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" />
        )}

        {/* Nav */}
        <nav className="flex-1 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                title={bp === 'tablet' ? item.label : undefined}
                aria-label={bp === 'tablet' ? item.label : undefined}
                className={`relative flex items-center h-10 transition-colors
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white
                  ${bp === 'tablet' ? 'justify-center px-0' : 'gap-3 px-5'}
                  ${isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-white'
                  }
                `}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-0 bottom-0 w-[3px]"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  />
                )}
                <Icon size={18} />
                {bp !== 'tablet' && (
                  <span className="text-sm font-medium">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer — hidden on tablet */}
        {bp !== 'tablet' && (
          <span className="font-mono text-xs text-slate-400 p-4">v1.0.0</span>
        )}
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center gap-4 px-4 py-3 bg-white border-b border-hairline">
          <button
            className="p-2 hover:bg-gray-100 rounded-lg"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>
          <div className="flex items-center gap-2">
            <Zap size={18} className="stroke-current text-ink" />
            <span className="text-base font-medium">FuseMapper</span>
          </div>
          <SearchButton className="ml-auto border-hairline text-ink-muted hover:text-ink hover:bg-gray-100 focus-ring" />
        </header>

        {/* Page content */}
        <main className="flex-1">
          {children}
        </main>
      </div>

      <UndoToast />
      {/* CommandPalette + AddFab — rendered inside nested Routes so useParams returns the panel id */}
      <Routes>
        <Route
          path="/panels/:id"
          element={
            <>
              <CommandPaletteForPanel />
              <AddFab />
            </>
          }
        />
        <Route path="*" element={<CommandPalette currentPanel={null} />} />
      </Routes>
    </div>
  );
}
