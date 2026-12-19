import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const PublicHeader: React.FC = () => {
  const { currentUser } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-[#4A3300] text-white shadow-sm dark:bg-[#261F12]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
            <Compass className="h-4 w-4 text-white" />
          </span>
          Campus Connect
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-[15px] font-medium text-white/85">
          <a href="/#events-module" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Events
          </a>
          <a href="/#notices-module" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Notices
          </a>
          <a href="/#campus-utilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            More
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            to={currentUser ? '/dashboard' : '/login'}
            className="inline-flex min-h-[40px] items-center rounded-full bg-[#FFC107] px-5 py-2 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] whitespace-nowrap shrink-0"
          >
            {currentUser ? 'Open app' : 'Sign in'}
          </Link>
        </div>
      </div>
    </header>
  );
};
