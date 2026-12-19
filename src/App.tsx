/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { EmptyState, LoadingSkeleton, ToastContainer } from './components/ui/StateViews';
import { AppProvider, useApp } from './context/AppContext';
import { CreateLostFoundPage } from './pages/CreateLostFoundPage';
import { CreateMarketplacePage } from './pages/CreateMarketplacePage';
import { CreateTravelPage } from './pages/CreateTravelPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { EventFormPage } from './pages/EventFormPage';
import { EventsPage } from './pages/EventsPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { LostFoundPage } from './pages/LostFoundPage';
import { MarketplaceDetailsPage } from './pages/MarketplaceDetailsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { NoticesPage } from './pages/NoticesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { OrganizerDashboardPage } from './pages/OrganizerDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SettingsPage } from './pages/SettingsPage';
import { TravelBuddyPage } from './pages/TravelBuddyPage';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, loading } = useApp();
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RequireOnboarding: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, loading } = useApp();
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (!currentUser.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
};

const RequireOrganizer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isOrganizer, currentUser, loading } = useApp();
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (!isOrganizer) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6 text-[#EA0038]" />}
        title="Organizer access needed"
        description="Only approved campus organizers and admins can open this page."
        action={
          <Link
            to="/dashboard"
            className="inline-flex min-h-[42px] items-center rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00]"
          >
            Back to Home
          </Link>
        }
      />
    );
  }
  return <>{children}</>;
};

const DisallowFaculty: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isFaculty, loading } = useApp();
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (isFaculty) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/onboarding"
            element={
              <RequireAuth>
                <OnboardingPage />
              </RequireAuth>
            }
          />

          <Route
            element={
              <RequireOnboarding>
                <AppShell />
              </RequireOnboarding>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:eventId" element={<EventDetailsPage />} />
            <Route path="/notices" element={<NoticesPage />} />
            <Route
              path="/lost-found"
              element={
                <DisallowFaculty>
                  <LostFoundPage />
                </DisallowFaculty>
              }
            />
            <Route
              path="/lost-found/new"
              element={
                <DisallowFaculty>
                  <CreateLostFoundPage />
                </DisallowFaculty>
              }
            />
            <Route
              path="/marketplace"
              element={
                <DisallowFaculty>
                  <MarketplacePage />
                </DisallowFaculty>
              }
            />
            <Route
              path="/marketplace/new"
              element={
                <DisallowFaculty>
                  <CreateMarketplacePage />
                </DisallowFaculty>
              }
            />
            <Route
              path="/marketplace/:listingId"
              element={
                <DisallowFaculty>
                  <MarketplaceDetailsPage />
                </DisallowFaculty>
              }
            />
            <Route path="/travel" element={<TravelBuddyPage />} />
            <Route path="/travel/new" element={<CreateTravelPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route
              path="/organizer"
              element={
                <RequireOrganizer>
                  <OrganizerDashboardPage />
                </RequireOrganizer>
              }
            />
            <Route
              path="/organizer/events/new"
              element={
                <RequireOrganizer>
                  <EventFormPage />
                </RequireOrganizer>
              }
            />
            <Route
              path="/organizer/events/:eventId/edit"
              element={
                <RequireOrganizer>
                  <EventFormPage />
                </RequireOrganizer>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastContainer />
    </AppProvider>
  );
}
