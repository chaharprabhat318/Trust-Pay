import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, ScanLine, QrCode, ArrowLeftRight, Lock } from 'lucide-react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import OfflineIndicator from './OfflineIndicator';

const mobileNavItems = [
  { to: '/', icon: LayoutDashboard, label: 'Home', end: true },
  { to: '/receive', icon: QrCode, label: 'Receive' },
  { to: '/scan', icon: ScanLine, label: 'Scan & Pay', primary: true },
  { to: '/offline-wallet', icon: Lock, label: 'Offline' },
  { to: '/transactions', icon: ArrowLeftRight, label: 'History' },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);

  return (
    <div className="min-h-screen bg-[#0b0d1f] text-[#f8fafc] flex relative">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_left,_rgba(124,58,237,0.10),_transparent_50%)] pointer-events-none" />
      <Sidebar
        isOpen={sidebarOpen}
        desktopOpen={desktopOpen}
        onClose={() => setSidebarOpen(false)}
        onToggleDesktop={() => setDesktopOpen((prev) => !prev)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          desktopOpen ? 'lg:pl-64' : 'lg:pl-0'
        }`}
      >
        <Navbar
          desktopOpen={desktopOpen}
          onMenuClick={() => {
            if (window.innerWidth >= 1024) {
              setDesktopOpen((prev) => !prev);
            } else {
              setSidebarOpen(true);
            }
          }}
        />
        <OfflineIndicator />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0e1026]/95 backdrop-blur-md border-t border-indigo-950/80 px-2 py-1.5 flex justify-around items-center shadow-lg">
        {mobileNavItems.map(({ to, icon: Icon, label, end, primary }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              primary
                ? 'flex flex-col items-center -mt-6'
                : `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                    isActive ? 'text-[#818cf8] font-bold' : 'text-indigo-200/70 hover:text-white'
                  }`
            }
          >
            {primary ? (
              <>
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#6366f1] to-[#7c3aed] flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 border-4 border-[#0b0d1f]">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-[#818cf8] mt-0.5">{label}</span>
              </>
            ) : (
              <>
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
