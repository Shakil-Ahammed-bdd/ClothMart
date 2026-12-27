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
  const normalizedUrl = (url = '') => String(url || '').trim().toLowerCase().replace(/\/+$/, '') || '/';

  // Build Company links while honoring CMS-managed titles from DB if present
  const cmsByUrl = new Map(policyLinks.map((l) => [normalizedUrl(l.url), l]));
  const aboutCms = cmsByUrl.get('/about');
  const contactCms = cmsByUrl.get('/contact');

  const companyLinks = [
    { key: 'about', title: aboutCms?.title || 'About Us', url: '/about' },
    { key: 'contact', title: contactCms?.title || 'Contact Us', url: '/contact' },
    ...(isWholesale
      ? [
          { key: 'ws-home', title: 'Wholesale Home', url: '/shop/wholesale' },
          { key: 'ws-shop', title: 'Wholesale Shop All', url: '/wholesale/shop' },
          { key: 'ws-dash', title: 'B2B Dashboard', url: '/wholesale/dashboard' },
          { key: 'ws-cart', title: 'Bulk Cart', url: '/cart' },
          { key: 'ws-orders', title: 'Wholesale Orders', url: '/orders' },
        ]
      : isApplicant
      ? [
          { key: 'ws-status', title: 'Application Status', url: '/wholesale/application-status' },
          ...(isRejectedWholesale
            ? [{ key: 'ws-apply', title: 'Update Application', url: '/wholesale/apply' }]
            : []),
        ]
      : !isAuthenticated
      ? [
          { key: 'ws-reg', title: 'Wholesale Registration', url: '/register', state: { accountType: 'WHOLESALE' } },
          { key: 'ws-login', title: 'Wholesale Partner Sign In', url: '/login' },
        ]
      : []),
  ];

  // Build deduplicated Policy & Support links from DB + existing static policy/customer routes
  const companyUrlSet = new Set(['/about', '/contact']);
  const seenPolicyUrls = new Set();
  const policyAndSupportLinks = [];
  const pushPolicyLink = (item) => {
    const key = normalizedUrl(item.url);
    if (companyUrlSet.has(key) || seenPolicyUrls.has(key)) return;
    if (key === '/admin/dashboard' && !isAdmin) return;
    seenPolicyUrls.add(key);
    policyAndSupportLinks.push(item);
  };

  for (const link of policyLinks) {
    pushPolicyLink({
      key: `cms-${link.id}`,
      title: link.title,
      url: link.url,
    });
  }
  pushPolicyLink({ key: 'static-terms', title: 'Terms & Conditions', url: '/terms' });
  pushPolicyLink({ key: 'static-privacy', title: 'Privacy Policy', url: '/privacy' });
  if (isAuthenticated && !isApplicant && !isAdmin) {
    pushPolicyLink({ key: 'cust-orders', title: 'My Orders', url: '/orders' });
    pushPolicyLink({ key: 'cust-returns', title: 'Returns & Exchanges', url: '/returns' });
  }

  return (
    <footer className="bg-gray-900 text-gray-300 pt-12 pb-8 border-t border-gray-800 overflow-x-clip">
      <div className="container-page">
        {/* Main Footer Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {/* Brand Info */}
          <div className="min-w-0">
            <div className="mb-4">
              <ClothMartLogo variant="horizontal" size="md" tone="dark" />
            </div>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              Bangladesh premier clothing commerce platform unifying retail apparel shopping and verified B2B wholesale trade.
            </p>
            <div className="space-y-1.5 text-xs text-gray-400">
              <p className="flex items-center gap-2"><MapPin size={14} className="text-primary-500 shrink-0" /> <span>Dhaka, Bangladesh</span></p>
              <p className="flex items-center gap-2"><Phone size={14} className="text-primary-500 shrink-0" /> <a href="tel:01516520790" className="hover:text-primary-400 transition-colors">01516520790</a></p>
              <p className="flex items-center gap-2 break-all"><Mail size={14} className="text-primary-500 shrink-0" /> <a href="mailto:clothmartshopping@gmail.com" className="hover:text-primary-400 transition-colors">clothmartshopping@gmail.com</a></p>
            </div>
          </div>

          {/* Section 1: Company (replaces Retail Store; Row 1 on mobile) */}
          <div className="min-w-0">
            <h5 className="text-sm font-semibold text-white mb-3">Company</h5>
            <ul className="space-y-2 text-xs text-gray-400">
              {companyLinks.map((link) => {
                const isExternal = /^https?:\/\//i.test(link.url);
                return (
                  <li key={link.key} className="break-words">
                    {isExternal ? (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-primary-400 transition-colors"
                      >
                        {link.title}
                      </a>
                    ) : (
                      <Link
                        to={link.url}
                        state={link.state}
                        className="hover:text-primary-400 transition-colors"
                      >
                        {link.title}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Section 2: Policy & Support (combined single section; Row 2 on mobile) */}
          <div className="min-w-0">
            <h5 className="text-sm font-semibold text-white mb-3">Policy &amp; Support</h5>
            <ul className="space-y-2 text-xs text-gray-400">
              {policyAndSupportLinks.map((link) => {
                const isExternal = /^https?:\/\//i.test(link.url);
                return (
                  <li key={link.key} className="break-words">
                    {isExternal ? (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-primary-400 transition-colors"
                      >
                        {link.title}
                      </a>
                    ) : (
                      <Link to={link.url} className="hover:text-primary-400 transition-colors">
                        {link.title}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Newsletter */}
          <div className="min-w-0">
            <h5 className="text-sm font-semibold text-white mb-3">Newsletter</h5>
            <p className="text-xs text-gray-400 mb-3">Get new arrivals and seasonal offer updates from ClothMart.</p>
            <form onSubmit={handleSubscribe} className="space-y-2">
              <label
                htmlFor="footer-newsletter-email"
                className="block text-[11px] font-medium text-gray-300"
              >
                Email address
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-newsletter-email"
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
                  aria-label="Subscribe to newsletter"
                  className="px-3 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
                >
                  <Send size={13} />
                </button>
              </div>
            </form>
            {nlMsg && <p className="text-[11px] text-emerald-400 mt-2">{nlMsg}</p>}
            {nlErr && <p className="text-[11px] text-red-400 mt-2">{nlErr}</p>}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-gray-800 text-center text-xs text-gray-500 flex items-center justify-center">
          <p>© {new Date().getFullYear()} ClothMart. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
