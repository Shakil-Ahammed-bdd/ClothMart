// frontend/src/App.jsx
// Main application root component hosting the application routes.

import AppRoutes from './routes/index.jsx';
import ScrollToTop from './components/common/ScrollToTop.jsx';

export default function App() {
  return (
    <>
      <ScrollToTop />
      <AppRoutes />
    </>
  );
}
