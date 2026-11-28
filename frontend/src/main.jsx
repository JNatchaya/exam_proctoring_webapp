import React from 'react';
import CompactScrollbar from './CompactScrollbar.jsx';
import { createRoot } from 'react-dom/client';
// GitHub Pages hosts only static files. ExamFlow requires same-origin cookies
// from the locally running backend, so enter the app through that server.
if (import.meta.env.VITE_API_ORIGIN) {
  const destination = new URL('/', import.meta.env.VITE_API_ORIGIN);
  destination.search = location.search;
  location.replace(destination.href);
} else if (
  location.pathname === '/' ||
  location.pathname === '/examflow' ||
  location.pathname.startsWith('/examflow/') ||
  location.pathname === '/login'
) {
  import('./examflow/styles.css');
  const module =
    location.pathname === '/login'
      ? await import('./examflow/AuthPage.jsx')
      : await import('./examflow/ExamFlowApp.jsx');
  const Page = module.default;
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <Page />
      <CompactScrollbar />
    </React.StrictMode>
  );
} else {
  await import('./index.css');
  const { default: App } = await import('./App.jsx');
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
      <CompactScrollbar />
    </React.StrictMode>
  );
}
