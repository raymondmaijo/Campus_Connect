import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

export const PublicHeader: React.FC = () => {
  const { currentUser } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-[#172554] whitespace-nowrap shrink-0"
        >
          Campus Connect
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#64748B]">
          <a
            href="/#events-module"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            Events
          </a>
          <a
            href="/#notices-module"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            Notices
          </a>
          <a
            href="/#campus-utilities"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            Utilities
          </a>
          <a
            href="/#community-module"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            Community
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={currentUser ? '/dashboard' : '/login'}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {currentUser ? 'Open Dashboard' : 'Student Sign In'}
          </Link>
        </div>
      </div>
    </header>
  );
};
