// frontend/src/components/common/Footer.jsx
// Platform footer with Bangladesh clothing retail & wholesale details.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { subscribeNewsletter, getPublicFooterLinks } from '../../services/storefrontService.js';
import ClothMartLogo from './ClothMartLogo.jsx';

export default function Footer() {
  const { isAuthenticated, isAdmin, isWholesale, isPendingWholesale, isRejectedWholesale } = useAuth();
  const isApplicant = isPendingWholesale || isRejectedWholesale;
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [nlMsg, setNlMsg] = useState('');
  const [nlErr, setNlErr] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [policyLinks, setPolicyLinks] = useState([]);

  useEffect(() => {
    let active = true;
    const storefront = isWholesale ? 'WHOLESALE' : 'RETAIL';
    const loadLinks = () => {
      getPublicFooterLinks(storefront)
        .then((res) => {
          if (active) setPolicyLinks(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => {
          if (active) setPolicyLinks([]);
        });
    };
    loadLinks();
    window.addEventListener('clothmart:footer-updated', loadLinks);
    return () => {
      active = false;
      window.removeEventListener('clothmart:footer-updated', loadLinks);
    };
  }, [isWholesale]);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setNlMsg('');
    setNlErr('');
    try {
      setNlLoading(true);
      const res = await subscribeNewsletter(newsletterEmail);
      setNlMsg(res.message || 'Subscribed!');
      setNewsletterEmail('');
    } catch (err) {
      setNlErr(err.response?.data?.message || 'Subscription failed.');
    } finally {
      setNlLoading(false);
    }
  };
  return (
    <footer className="bg-gray-900 text-gray-300 pt-12 pb-8 border-t border-gray-800">
      <div className="container-page">
        {/* Main Footer Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 mb-12">
          {/* Brand Info */}
          <div>
            <div className="mb-4">
              <ClothMartLogo variant="horizontal" size="md" tone="dark" />
            </div>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              Bangladesh premier clothing commerce platform unifying retail apparel shopping and verified B2B wholesale trade.
            </p>
            <div className="space-y-1.5 text-xs text-gray-400">
              <p className="flex items-center gap-2"><MapPin size={14} className="text-primary-500" /> Dhaka, Bangladesh</p>
              <p className="flex items-center gap-2"><Phone size={14} className="text-primary-500" /> +880 1700-000000</p>
              <p className="flex items-center gap-2"><Mail size={14} className="text-primary-500" /> support@clothmart.com</p>
            </div>
          </div>

          {/* Role-Specific Storefront Links */}
          {!isWholesale && !isApplicant && !isAdmin && (
            <div>
              <h5 className="text-sm font-semibold text-white mb-3">Retail Store</h5>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><Link to="/shop/retail" className="hover:text-primary-400">Men&apos;s Apparel</Link></li>
                <li><Link to="/shop/retail" className="hover:text-primary-400">Women&apos;s Fashion</Link></li>
                <li><Link to="/shop/retail" className="hover:text-primary-400">Kids Collection</Link></li>
                <li><Link to="/shop/retail" className="hover:text-primary-400">Seasonal Offers</Link></li>
                <li><Link to="/shop/retail" className="hover:text-primary-400">New Arrivals</Link></li>
              </ul>
            </div>
          )}

          {(isWholesale || isApplicant || !isAuthenticated) && (
            <div>
              <h5 className="text-sm font-semibold text-white mb-3">Wholesale</h5>
              <ul className="space-y-2 text-xs text-gray-400">
                {isWholesale ? (
                  <>
                    <li><Link to="/shop/wholesale" className="hover:text-primary-400">Wholesale Home</Link></li>
                    <li><Link to="/wholesale/shop" className="hover:text-primary-400">Wholesale Shop All</Link></li>
                    <li><Link to="/wholesale/dashboard" className="hover:text-primary-400">B2B Dashboard</Link></li>
                    <li><Link to="/cart" className="hover:text-primary-400">Bulk Cart</Link></li>
                    <li><Link to="/orders" className="hover:text-primary-400">Wholesale Orders</Link></li>
                  </>
                ) : isApplicant ? (
                  <>
                    <li><Link to="/wholesale/application-status" className="hover:text-primary-400">Application Status</Link></li>
                    {isRejectedWholesale && (
                      <li><Link to="/wholesale/apply" className="hover:text-primary-400">Update Application</Link></li>
                    )}
                  </>
                ) : (
                  <>
                    <li><Link to="/register" state={{ accountType: 'WHOLESALE' }} className="hover:text-primary-400">Wholesale Registration</Link></li>
                    <li><Link to="/login" className="hover:text-primary-400">Wholesale Partner Sign In</Link></li>
                  </>
                )}
              </ul>
            </div>
          )}

          {/* Customer, Policies & Newsletter */}
          <div>
            <h5 className="text-sm font-semibold text-white mb-3">Policies &amp; Support</h5>
            <ul className="space-y-2 text-xs text-gray-400">
              {policyLinks.map((link) => {
                // Admin Portal link visibility never weakens auth; only show link to authenticated Admins
                if (link.url === '/admin/dashboard' && !isAdmin) return null;
                const isExternal = /^https?:\/\//i.test(link.url);
                return (
                  <li key={link.id}>
                    {isExternal ? (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-primary-400"
                      >
                        {link.title}
                      </a>
                    ) : (
                      <Link to={link.url} className="hover:text-primary-400">
                        {link.title}
                      </Link>
                    )}
                  </li>
                );
              })}
              {isAuthenticated && !isApplicant && !isAdmin && (
                <>
                  <li><Link to="/orders" className="hover:text-primary-400">My Orders</Link></li>
                  <li><Link to="/returns" className="hover:text-primary-400">Returns &amp; Exchanges</Link></li>
                </>
              )}
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h5 className="text-sm font-semibold text-white mb-3">Newsletter</h5>
            <p className="text-xs text-gray-400 mb-3">Get new arrivals and seasonal offer updates from ClothMart.</p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
              <button
                type="submit"
                disabled={nlLoading}
                className="px-3 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Send size={13} />
              </button>
            </form>
            {nlMsg && <p className="text-[11px] text-emerald-400 mt-2">{nlMsg}</p>}
            {nlErr && <p className="text-[11px] text-red-400 mt-2">{nlErr}</p>}
            <div className="flex gap-3 mt-4 text-[11px] text-gray-500">
              <Link to="/terms" className="hover:text-gray-300">Terms</Link>
              <Link to="/privacy" className="hover:text-gray-300">Privacy</Link>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-gray-800 text-center text-xs text-gray-500 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} ClothMart. All rights reserved.</p>
          <p>Built with React 19, Tailwind CSS, Express & Prisma ORM.</p>
        </div>
      </div>
    </footer>
  );
}
