import { Outlet, NavLink } from 'react-router-dom';
import { Users, Search, UserPlus, Activity, Settings, HeartPulse, HelpCircle } from 'lucide-react';

const navItems = [
  { path: '/',       icon: Users,     label: 'Patients',       end: true },
  { path: '/search', icon: Search,    label: 'Search' },
  { path: '/create', icon: UserPlus,  label: 'Create Patient' },
  { path: '/activity', icon: Activity, label: 'Activity' },
  { path: '/settings', icon: Settings, label: 'Settings' },
];

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside
        className="w-64 h-screen fixed left-0 top-0 bg-white border-r border-slate-200 flex flex-col z-20"
        data-testid="sidebar"
      >
        {/* Brand */}
        <div className="px-6 py-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm">
              <HeartPulse className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
              FHIR App Challenge
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ path, icon: Icon, label, end }) => (
            <NavLink
              key={path}
              to={path}
              end={end}
              data-testid={`sidebar-nav-${label.toLowerCase().replace(/\s+/g, '-')}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100">
          <button className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-600 transition-colors">
            <HelpCircle className="w-4 h-4" />
            Help
          </button>
        </div>
      </aside>

      <main className="ml-64 flex-1 min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
