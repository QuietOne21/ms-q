import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function Layout() {
  const location = useLocation();
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <Header />
      <main id="main" tabIndex={-1} className="container">
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </>
  );
}