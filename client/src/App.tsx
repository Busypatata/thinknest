import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { useLiveConnection } from './hooks/useLive';
import { Shell } from './components/layout/Layout';
import { GuestRoute, ProtectedRoute } from './routes/guards';
import { Button, Spinner } from './components/common/ui';
import { EmptyNest } from './components/common/Art';
import { Landing } from './pages/public/Landing';
import { Explore, SearchPage } from './pages/public/Explore';
import { About, NotFound, Privacy, Terms } from './pages/public/Static';
import { ForgotPassword, Login, ResetPassword, Signup, VerifyEmail } from './pages/auth/Auth';
import { Bookmarks, Collaborations, Dashboard, MyIdeas, Notifications } from './pages/dashboard/Dashboard';
import { IdeaFormPage } from './pages/ideas/IdeaForm';
import { InvitationPage, ProposalPage } from './pages/ideas/Proposal';
import { Workspace } from './pages/workspace/Workspace';
import { Profile } from './pages/profile/Profile';
import { SettingsPage } from './pages/settings/Settings';

export function App() {
  const { ready, offline, retry } = useAuth();
  const { pathname } = useLocation();
  useLiveConnection();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  // Nothing private renders until the session check has finished.
  if (!ready) return <div className="grid min-h-screen place-items-center"><Spinner label="Opening ThinkNest" /></div>;
  if (offline) return (
    <div role="alert" className="grid min-h-screen place-items-center p-6 text-center">
      <div><EmptyNest className="mx-auto h-32" /><h1 className="text-xl">We can't reach ThinkNest</h1><p className="my-2 text-sm text-muted">The server is not responding. Check your connection, then try again.</p><Button onClick={retry}>Retry</Button></div>
    </div>
  );
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />
      <Route element={<Shell />}>
        <Route path="/explore" element={<Explore />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/ideas/:id" element={<Workspace />} />
        <Route path="/ideas/:id/proposal" element={<ProposalPage />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/about" element={<About />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/my-ideas" element={<MyIdeas />} />
          <Route path="/collaborations" element={<Collaborations />} />
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/ideas/new" element={<IdeaFormPage />} />
          <Route path="/ideas/:id/edit" element={<IdeaFormPage />} />
          <Route path="/workspace/:id" element={<Workspace />} />
          <Route path="/invitations/:token" element={<InvitationPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
