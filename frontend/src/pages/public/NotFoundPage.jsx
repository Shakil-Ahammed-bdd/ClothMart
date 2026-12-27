// frontend/src/pages/public/NotFoundPage.jsx
// Dedicated 404 Not Found page for unknown client-side URLs.

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Home, ShoppingBag, SearchX } from 'lucide-react';
import Button from '../../components/common/Button.jsx';

export default function NotFoundPage() {
  useEffect(() => {
    document.title = '404 – Page Not Found | ClothMart';
  }, []);

  return (
    <div className="bg-gray-50 min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 sm:p-12 text-center max-w-md w-full">
        <div className="w-16 h-16 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-5">
          <SearchX size={32} />
        </div>
        <p className="text-sm font-black uppercase tracking-widest text-primary-600 mb-1">
          Error 404
        </p>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">
          Page Not Found
        </h1>
        <p className="text-sm text-gray-500 mb-7 leading-relaxed">
          Sorry, the page you are looking for does not exist or may have been moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/">
            <Button variant="primary" fullWidth className="gap-2 font-bold">
              <Home size={16} /> Back to Home
            </Button>
          </Link>
          <Link to="/shop">
            <Button variant="secondary" fullWidth className="gap-2 font-bold">
              <ShoppingBag size={16} /> Browse Shop
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
