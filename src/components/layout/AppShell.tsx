import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  Car,
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PackageSearch,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Search,
  UserCircle,
  X,
} from 'lucide-react';
import { getOrganizerTypeLabel, inferIdentityFromRajagiriEmail } from '../../constants/campus';
import { useApp } from '../../context/AppContext';
import { DemoModeBanner } from '../ui/StateViews';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const AppShell: React.FC = () => {
  const {
    currentUser,
    isOrganizer,
    isFaculty,
    notifications,
    globalSearch,
    setGlobalSearch,
    signOut,
    mode,
  } = useApp();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const visibleNotifications = isFaculty
    ? notifications.filter((n) => n.category !== 'lost_found' && n.category !== 'marketplace')
    : notifications;
  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;
  const identity = inferIdentityFromRajagiriEmail(currentUser?.email ?? '', currentUser?.fullName);

  const navItems: NavItem[] = [
    {
      to: '/dashboard',
      label: isFaculty ? 'Faculty Dashboard' : isOrganizer ? 'Organizer Hub' : 'Student Dashboard',
      icon: LayoutDashboard,
    },
    { to: '/events', label: 'Events Discovery', icon: CalendarDays },
    { to: '/notices', label: 'Notice Board', icon: Megaphone },
    ...(!isFaculty
      ? [
          { to: '/lost-found', label: 'Lost & Found', icon: PackageSearch },
          { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
        ]
      : []),
    { to: '/travel', label: 'Travel Buddy', icon: Car },
    { to: '/profile', label: isOrganizer ? 'Organizer Profile' : 'Student Profile', icon: UserCircle },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate('/events');
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await signOut();
    navigate('/login');
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <div className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onSelect}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#2563EB]/10 text-[#172554]'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]'
              }`
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="font-mono text-xs font-semibold text-[#2563EB] tabular-nums">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}

      {isOrganizer && (
        <div className="mt-4 border-t border-slate-200 pt-4 space-y-1">
          <p className="px-3 pb-1.5 text-xs font-medium text-[#64748B]">Organizer Console</p>
          <NavLink
            to="/organizer"
            end
            onClick={onSelect}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#172554] text-white'
                  : 'text-[#172554] hover:bg-slate-100'
              }`
            }
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span className="truncate">Organizer Dashboard</span>
          </NavLink>
          <NavLink
            to="/organizer/events/new"
            onClick={onSelect}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#172554] hover:bg-slate-100'
              }`
            }
          >
            <CalendarPlus className="h-4 w-4 shrink-0" />
            <span className="truncate">Create Event</span>
          </NavLink>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <DemoModeBanner />

      <div className="flex min-h-[calc(100vh-0px)]">
        {/* Persistent Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
          <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172554] text-white">
              <Compass className="h-4 w-4 text-[#06B6D4]" />
            </div>
            <Link
              to="/dashboard"
              className="font-display text-base font-bold tracking-tight text-[#172554] whitespace-nowrap"
            >
              Campus Connect
            </Link>
          </div>

          <nav aria-label="Primary campus navigation" className="flex-1 overflow-y-auto px-3 py-4">
            {renderNavLinks()}
          </nav>

          <div className="border-t border-slate-200 p-4 text-xs text-[#64748B]">
            <p className="font-medium text-[#0F172A] truncate">
              {currentUser?.department || 'Engineering Campus'}
            </p>
            <p className="mt-0.5 truncate">
              {mode === 'supabase' ? 'Connected to Supabase' : 'Local Demo Workspace'}
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#0F172A]/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="font-display text-base font-bold text-[#172554]"
                >
                  Campus Connect
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4">
                {renderNavLinks(() => setMobileMenuOpen(false))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex flex-1 items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={
                    isFaculty ? 'Search events, notices...' : 'Search events, notices, items...'
                  }
                  aria-label="Search campus"
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </form>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563EB] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
                >
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.fullName}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 rounded-md object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#172554] font-display text-xs font-semibold text-white">
                      {currentUser?.fullName?.slice(0, 2).toUpperCase() || 'CC'}
                    </div>
                  )}
                  <div className="hidden sm:block max-w-[140px]">
                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                      {currentUser?.fullName || 'Student'}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {isOrganizer
                        ? getOrganizerTypeLabel(currentUser?.organizerType)
                        : identity.classification === 'club'
                        ? 'Student Club'
                        : identity.classification === 'faculty'
                        ? 'Faculty'
                        : `Sem ${currentUser?.semester ?? 1}`}
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {currentUser?.fullName}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">{currentUser?.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-slate-50"
                    >
                      <UserCircle className="h-4 w-4 text-slate-500" />
                      My Profile
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-slate-50"
                    >
                      <Settings className="h-4 w-4 text-slate-500" />
                      Settings
                    </Link>
                    {isOrganizer && (
                      <Link
                        to="/organizer"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#172554] hover:bg-slate-50"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                        Organizer Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-slate-100 px-3 py-2 text-sm text-[#DC2626] hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
