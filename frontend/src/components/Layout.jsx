import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import AssistantPanel from './AssistantPanel.jsx';

export default function Layout() {
  const location = useLocation();
  const [assistantOpen, setAssistantOpen] = useState(false);

  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <Header onAssistant={() => setAssistantOpen((o) => !o)} />
      <main id="main" tabIndex={-1} className="container">
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} />
    </>
  );
}