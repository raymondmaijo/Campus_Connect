import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  Car,
  Compass,
  Home,
  LogOut,
  Megaphone,
  Moon,
  PackageSearch,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  UserCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { applyTheme, getStoredTheme, ThemeMode } from '../../utils/theme';
import { DemoModeBanner } from '../ui/StateViews';

interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  matchPaths?: string[];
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
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    if (profileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [profileMenuOpen]);

  const visibleNotifications = isFaculty
    ? notifications.filter((n) => n.category !== 'lost_found' && n.category !== 'marketplace')
    : notifications;
  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  // Slim desktop icon sidebar items
  const sidebarTopItems: NavItem[] = [
    { to: '/dashboard', label: 'Home', icon: Home },
    {
      to: '/events',
      label: 'Events and Notices',
      shortLabel: 'Events',
      icon: CalendarDays,
      matchPaths: ['/events', '/notices'],
    },
    ...(!isFaculty
      ? [
          {
            to: '/lost-found',
            label: 'Lost and Found',
            shortLabel: 'Lost & Found',
            icon: PackageSearch,
          },
          {
            to: '/marketplace',
            label: 'Marketplace',
            shortLabel: 'Market',
            icon: ShoppingBag,
          },
        ]
      : []),
    { to: '/travel', label: 'Travel Buddy', shortLabel: 'Travel', icon: Car },
  ];

  // Mobile bottom navigation bar — 5 clear tabs
  const mobileBottomItems: NavItem[] = isFaculty
    ? [
        { to: '/dashboard', label: 'Home', icon: Home },
        { to: '/events', label: 'Events', icon: CalendarDays },
        { to: '/notices', label: 'Notices', icon: Megaphone },
        { to: '/travel', label: 'Travel', icon: Car },
        { to: '/profile', label: 'Profile', icon: UserCircle },
      ]
    : [
        { to: '/dashboard', label: 'Home', icon: Home },
        {
          to: '/events',
          label: 'Events',
          icon: CalendarDays,
          matchPaths: ['/events', '/notices'],
        },
        { to: '/lost-found', label: 'Lost & Found', icon: PackageSearch },
        { to: '/marketplace', label: 'Market', icon: ShoppingBag },
        { to: '/travel', label: 'Travel', icon: Car },
      ];

  const isNavItemActive = (item: NavItem) => {
    if (item.matchPaths && item.matchPaths.length > 0) {
      return item.matchPaths.some(
        (prefix) => location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
      );
    }
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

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

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const renderIconButton = (item: NavItem) => {
    const Icon = item.icon;
    const active = isNavItemActive(item);
    return (
      <NavLink
        key={item.to}
        to={item.to}
        title={item.label}
        aria-label={item.label}
        className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
          active
            ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
            : 'text-[#6F6A5C] hover:bg-[#FFFBF0] hover:text-[#1F1A0F] dark:text-[#B6A98D] dark:hover:bg-[#3A2F1C] dark:hover:text-[#F0E8D0]'
        }`}
      >
        <Icon className="h-[22px] w-[22px]" />
        {typeof item.badge === 'number' && item.badge > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FFC107] px-1 text-[10px] font-bold text-[#3B2A00] tabular-nums dark:bg-[#FFC107]">
            {item.badge > 9 ? '9+' : item.badge}
          </span>
        )}
      </NavLink>
    );
  };

  const isSplitWorkspaceRoute =
    location.pathname === '/events' ||
    location.pathname === '/notices' ||
    location.pathname === '/lost-found' ||
    location.pathname === '/marketplace' ||
    location.pathname === '/travel';

  return (
    <div className="min-h-screen bg-[#FFFBF0] text-[#1F1A0F] dark:bg-[#1B160C] dark:text-[#FAF3E0]">
      <DemoModeBanner />

      <div className="flex min-h-screen">
        {/* Desktop Sticky Rounded Icon Sidebar */}
        <div className="hidden lg:block lg:w-[88px] lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh lg:p-3">
          <aside className="flex h-full w-full flex-col items-center rounded-3xl border border-[#F0E8D0] bg-white py-3 shadow-md shadow-[#4A3300]/10 dark:border-[#3A2F1C] dark:bg-[#261F12] dark:shadow-black/30">
            {/* Fixed Top Icon */}
            <div className="shrink-0 pb-2">
              <Link
                to="/dashboard"
                title="Campus Connect"
                aria-label="Campus Connect Home"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4A3300] text-white shadow-xs transition-colors hover:bg-[#3B2A00] dark:bg-[#FFC107] dark:text-[#3B2A00] dark:hover:bg-[#E59F00]"
              >
                <Compass className="h-5 w-5" />
              </Link>
            </div>

            {/* Scrollable Middle Navigation Icons */}
            <nav
              aria-label="Primary campus navigation"
              className="flex w-full min-h-0 flex-1 flex-col items-center gap-1.5 overflow-y-auto overflow-x-hidden py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {sidebarTopItems.map(renderIconButton)}

              {isOrganizer && (
                <>
                  <div className="my-1.5 h-px w-8 shrink-0 bg-[#F0E8D0] dark:bg-[#3A2F1C]" />
                  {renderIconButton({
                    to: '/organizer',
                    label: 'Organizer Dashboard',
                    icon: ShieldCheck,
                  })}
                  {renderIconButton({
                    to: '/organizer/events/new',
                    label: 'Create Event',
                    icon: CalendarPlus,
                  })}
                </>
              )}
            </nav>

            {/* Fixed Bottom Icons & Online Dot */}
            <div className="mt-1 flex w-12 shrink-0 flex-col items-center gap-1.5 border-t border-[#F0E8D0] pt-2 dark:border-[#3A2F1C]">
              {renderIconButton({
                to: '/notifications',
                label: 'Notifications',
                icon: Bell,
                badge: unreadCount,
              })}
              {renderIconButton({ to: '/settings', label: 'Settings', icon: Settings })}
              {renderIconButton({ to: '/profile', label: 'Profile', icon: UserCircle })}

              <div
                className="mt-1 flex w-12 flex-col items-center gap-0.5 border-t border-[#F0E8D0] pt-2 dark:border-[#3A2F1C]"
                title="Online"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#25D366]" aria-hidden="true" />
                <span className="text-[10px] font-medium text-[#6F6A5C] dark:text-[#B6A98D]">
                  Online
                </span>
              </div>
            </div>
          </aside>
        </div>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* WhatsApp Dark Teal Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 bg-[#4A3300] px-4 text-white shadow-sm sm:px-5 dark:bg-[#261F12] dark:border-b dark:border-[#3A2F1C]">
            <div className="flex flex-1 items-center gap-3 min-w-0">
              <Link
                to="/dashboard"
                className="flex items-center gap-2.5 shrink-0 whitespace-nowrap"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 lg:hidden">
                  <Compass className="h-5 w-5 text-white" />
                </span>
                <span className="text-lg font-semibold tracking-tight text-white">
                  Campus Connect
                </span>
              </Link>

              <form onSubmit={handleSearchSubmit} className="relative hidden sm:block w-full max-w-md ml-2">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/75" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={isFaculty ? 'Search events or notices' : 'Search events, notices, items'}
                  aria-label="Search campus"
                  className="w-full rounded-full bg-white/15 py-2 pl-10 pr-4 text-[15px] text-white placeholder:text-white/70 focus:bg-white focus:text-[#1F1A0F] focus:placeholder:text-[#6F6A5C] focus:outline-none dark:bg-[#3A2F1C] dark:focus:bg-[#1B160C] dark:focus:text-[#FAF3E0]"
                />
              </form>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-11 w-11 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
              >
                <Bell className="h-[21px] w-[21px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FFC107] px-1 text-[11px] font-bold text-[#3B2A00] tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label="Open account menu"
                  aria-expanded={profileMenuOpen}
                  className="flex h-11 items-center gap-2 rounded-full pl-1 pr-2 transition-colors hover:bg-white/10"
                >
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.fullName}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-full object-cover ring-2 ring-white/30"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFC107] text-sm font-bold text-[#3B2A00] ring-2 ring-white/30">
                      {currentUser?.fullName?.slice(0, 2).toUpperCase() || 'CC'}
                    </div>
                  )}
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#F0E8D0] bg-white p-1.5 text-[#1F1A0F] shadow-xl dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]">
                    <div className="border-b border-[#F0E8D0] px-3.5 py-3 dark:border-[#3A2F1C]">
                      <p className="truncate text-[15px] font-semibold">
                        {currentUser?.fullName || 'Member'}
                      </p>
                      <p className="truncate text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                        {currentUser?.email}
                      </p>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
                      >
                        <UserCircle className="h-5 w-5 text-[#4A3300]" />
                        Profile
                      </Link>
                      <Link
                        to="/notifications"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-[15px] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
                      >
                        <span className="flex items-center gap-3">
                          <Bell className="h-5 w-5 text-[#4A3300]" />
                          Notifications
                        </span>
                        {unreadCount > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFC107] px-1.5 text-xs font-bold text-[#3B2A00] tabular-nums">
                            {unreadCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        to="/notices"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
                      >
                        <Megaphone className="h-5 w-5 text-[#4A3300]" />
                        Notice Board
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
                      >
                        <Settings className="h-5 w-5 text-[#4A3300]" />
                        Settings
                      </Link>

                      <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[15px] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
                      >
                        {theme === 'dark' ? (
                          <Sun className="h-5 w-5 text-[#F5A623]" />
                        ) : (
                          <Moon className="h-5 w-5 text-[#4A3300]" />
                        )}
                        {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                      </button>

                      {isOrganizer && (
                        <>
                          <div className="my-1 h-px bg-[#F0E8D0] dark:bg-[#3A2F1C]" />
                          <Link
                            to="/organizer"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] text-[#4A3300] hover:bg-[#FFF3C4]/60 dark:text-[#FFC107] dark:hover:bg-[#3A2F1C]"
                          >
                            <ShieldCheck className="h-5 w-5 text-[#4A3300]" />
                            Organizer Dashboard
                          </Link>
                          <Link
                            to="/organizer/events/new"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] text-[#4A3300] hover:bg-[#FFF3C4]/60 dark:text-[#FFC107] dark:hover:bg-[#3A2F1C]"
                          >
                            <CalendarPlus className="h-5 w-5 text-[#4A3300]" />
                            Create Event
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="border-t border-[#F0E8D0] pt-1 dark:border-[#3A2F1C]">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-[#EA0038] hover:bg-[#EA0038]/5"
                      >
                        <LogOut className="h-5 w-5" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Page Content */}
          <main
            className={
              isSplitWorkspaceRoute
                ? 'w-full flex-1 pb-20 lg:pb-0'
                : 'mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:pb-8'
            }
          >
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (5 tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#F0E8D0] bg-white px-1 pb-[env(safe-area-inset-bottom)] lg:hidden dark:border-[#3A2F1C] dark:bg-[#261F12]"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[58px] transition-colors ${
                active
                  ? 'text-[#4A3300] dark:text-[#FFC107]'
                  : 'text-[#6F6A5C] dark:text-[#B6A98D]'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-[#FFF3C4] dark:bg-[#FFC107]/25' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className={`text-[11px] leading-tight truncate max-w-[72px] ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
