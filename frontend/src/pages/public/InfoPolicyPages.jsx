// frontend/src/pages/public/InfoPolicyPages.jsx
// ClothMart-specific informational, FAQ, and policy pages powered by configurable storefront settings.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, RefreshCw, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';
import * as storefrontService from '../../services/storefrontService.js';

function PolicyLayout({ slug, title, subtitle, children }) {
  const [cmsPage, setCmsPage] = useState(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    storefrontService.getPublicPageContent(slug)
      .then((res) => {
        if (active && res.data?.isPublished && res.data?.contentHtml?.trim()) {
          setCmsPage(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);

  const effectiveTitle = cmsPage?.title || title;
  const effectiveSubtitle = cmsPage?.subtitle || subtitle;

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-4xl">
        <div className="card p-6 sm:p-10 space-y-6">
          <div className="pb-5 border-b border-gray-100">
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">{effectiveTitle}</h1>
            {effectiveSubtitle && <p className="text-sm text-gray-500 mt-1">{effectiveSubtitle}</p>}
          </div>
          {cmsPage ? (
            <div
              className="space-y-4 text-sm text-gray-700 leading-relaxed prose prose-sm max-w-none prose-headings:font-bold prose-a:text-primary-600"
              dangerouslySetInnerHTML={{ __html: cmsPage.contentHtml }}
            />
          ) : (
            <div className="space-y-5 text-sm text-gray-700 leading-relaxed">{children}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function useStoreConfig() {
  const [cfg, setCfg] = useState({
    storeName: 'ClothMart Bangladesh',
    supportEmail: 'clothmartshopping@gmail.com',
    supportPhone: '01516520790',
    officeAddress: 'Dhaka, Bangladesh',
    deliveryChargeInsideDhaka: 70,
    deliveryChargeOutsideDhaka: 120,
    freeShippingThreshold: 1500,
    wholesaleDeliveryFee: 120,
    returnWindowDays: 7,
  });
  useEffect(() => {
    storefrontService.getStorefrontConfig().then((res) => {
      if (res.data) setCfg((prev) => ({ ...prev, ...res.data }));
    }).catch(() => {});
  }, []);
  return cfg;
}

export function AboutUsPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout
      slug="about"
      title={`About ${cfg.storeName}`}
      subtitle="Unifying modern retail apparel shopping and verified B2B wholesale trade in Bangladesh."
    >
      <p>
        <strong>{cfg.storeName}</strong> is a Bangladesh-based clothing commerce platform designed for both everyday
        retail shoppers and verified boutique/wholesale buyers.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <div className="p-4 rounded-2xl bg-primary-50 border border-primary-100">
          <Truck size={20} className="text-primary-600 mb-2" />
          <h3 className="font-bold text-gray-900">Nationwide Delivery</h3>
          <p className="text-xs text-gray-600 mt-1">Cash on Delivery across Dhaka and all 64 districts of Bangladesh.</p>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
          <ShieldCheck size={20} className="text-amber-600 mb-2" />
          <h3 className="font-bold text-gray-900">Verified Wholesale Lots</h3>
          <p className="text-xs text-gray-600 mt-1">Separate B2B portal with MOQ protection and transparent tier discounts.</p>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
          <RefreshCw size={20} className="text-emerald-600 mb-2" />
          <h3 className="font-bold text-gray-900">Transparent Policies</h3>
          <p className="text-xs text-gray-600 mt-1">{cfg.returnWindowDays}-day size exchange and return request support.</p>
        </div>
      </div>
      <div className="pt-2 text-xs text-gray-500">
        Office: {cfg.officeAddress} • Support:{' '}
        <a
          href={`mailto:${cfg.supportEmail}`}
          className="text-primary-600 hover:underline"
        >
          {cfg.supportEmail}
        </a>{' '}
        • Phone: {cfg.supportPhone}
      </div>
    </PolicyLayout>
  );
}

export function FaqPage() {
  const cfg = useStoreConfig();
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'How do I place a Retail order on ClothMart?',
      a: 'Browse the Retail Store, select your preferred size and color, add items to your cart, and proceed to checkout. You will be asked to sign in or register before confirming your Cash on Delivery order.',
    },
    {
      q: 'How does stock reservation work in the cart?',
      a: 'When you add an item to your cart, ClothMart temporarily reserves that variant stock for 15 minutes so another shopper cannot buy your reserved units while you check out.',
    },
    {
      q: 'What are the delivery charges?',
      a: `Inside Dhaka retail delivery is ৳${cfg.deliveryChargeInsideDhaka} (free on retail orders over ৳${cfg.freeShippingThreshold}). Outside Dhaka delivery is ৳${cfg.deliveryChargeOutsideDhaka}. Wholesale lot delivery starts at ৳${cfg.wholesaleDeliveryFee}.`,
    },
    {
      q: 'How can I apply for a Wholesale account?',
      a: 'Choose "Wholesale" during registration or visit the Wholesale Partner page from the footer. Once an Admin reviews and approves your business application, you gain access to wholesale prices and MOQ bulk ordering.',
    },
    {
      q: 'How do I track my order or request a size exchange?',
      a: `Use the Track Order page with your Order Number and email/phone, or submit a Return/Exchange request from your account within ${cfg.returnWindowDays} days of delivery.`,
    },
  ];

  return (
    <PolicyLayout slug="faq" title="Frequently Asked Questions" subtitle="Quick answers about shopping, delivery, wholesale, and exchanges.">
      <div className="space-y-3">
        {faqs.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={idx} className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? -1 : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between font-bold text-gray-900"
              >
                <span className="flex items-center gap-2"><HelpCircle size={16} className="text-primary-600" /> {item.q}</span>
                {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {open && <div className="px-5 pb-4 text-xs sm:text-sm text-gray-600">{item.a}</div>}
            </div>
          );
        })}
      </div>
      <div className="pt-2">
        Still need help? <Link to="/contact" className="text-primary-600 font-bold hover:underline">Contact ClothMart Support →</Link>
      </div>
    </PolicyLayout>
  );
}

export function ShippingPolicyPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout slug="shipping-policy" title="Shipping Policy" subtitle="Delivery coverage, timelines, and shipping charges across Bangladesh.">
      <p><strong>Inside Dhaka:</strong> ৳{cfg.deliveryChargeInsideDhaka} standard delivery (Free for retail orders above ৳{cfg.freeShippingThreshold}). Estimated delivery: 1–3 business days.</p>
      <p><strong>Outside Dhaka (Nationwide):</strong> ৳{cfg.deliveryChargeOutsideDhaka} courier delivery. Estimated delivery: 2–5 business days.</p>
      <p><strong>Wholesale Bulk Orders:</strong> Flat ৳{cfg.wholesaleDeliveryFee} base dispatch fee; heavy commercial shipments may coordinate directly with our logistics desk.</p>
      <p>All orders include live delivery tracking from Confirmed → Packed → Dispatched → In Transit → Out for Delivery → Delivered.</p>
    </PolicyLayout>
  );
}

export function ReturnPolicyPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout slug="return-policy" title="Return Policy" subtitle={`ClothMart ${cfg.returnWindowDays}-day return eligibility and inspection workflow.`}>
      <p>Customers may submit a return request within <strong>{cfg.returnWindowDays} days</strong> of order delivery if an item is damaged, defective, or incorrect.</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Items must be unworn, unwashed, and include original tags and packaging.</li>
        <li>Submit your request from <Link to="/returns" className="text-primary-600 font-bold hover:underline">Returns & Exchanges</Link> with photos if damaged.</li>
        <li>Our Admin team reviews every request and updates status transparently in your account notifications.</li>
      </ul>
    </PolicyLayout>
  );
}

export function ExchangePolicyPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout slug="exchange-policy" title="Exchange Policy" subtitle="Hassle-free size and variant exchange guidelines.">
      <p>Need a different size or color? You can request an exchange within <strong>{cfg.returnWindowDays} days</strong> of delivery, subject to variant stock availability.</p>
      <p>Defective or wrong-item exchanges carry zero extra delivery cost. Size-fit exchanges follow ClothMart standard courier rates.</p>
      <Link to="/returns" className="inline-block text-primary-600 font-bold hover:underline">Submit an Exchange Request →</Link>
    </PolicyLayout>
  );
}

export function RefundPolicyPage() {
  return (
    <PolicyLayout slug="refund-policy" title="Refund Policy" subtitle="How approved refunds are processed.">
      <p>Refunds are issued only after an eligible Return Request is reviewed and approved by the ClothMart Admin team and the returned item passes inspection.</p>
      <p>Approved refunds are coordinated via mobile financial service or bank transfer recorded in your resolution note.</p>
    </PolicyLayout>
  );
}

export function TermsPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout title="Terms & Conditions" subtitle={`Platform terms governing ${cfg.storeName}.`}>
      <p>By browsing or placing orders on {cfg.storeName}, you agree to provide accurate delivery and contact information.</p>
      <p>Wholesale pricing and bulk checkout are strictly reserved for Admin-approved wholesale accounts and require Minimum Order Quantity (MOQ) compliance per product.</p>
      <p>All prices are calculated and validated server-side at checkout in BDT (৳).</p>
    </PolicyLayout>
  );
}

export function PrivacyPage() {
  const cfg = useStoreConfig();
  return (
    <PolicyLayout title="Privacy Policy" subtitle="How we protect your personal and order data.">
      <p>{cfg.storeName} collects only the information necessary to authenticate your account, fulfill orders, and provide delivery tracking and support.</p>
      <p>Passwords are stored securely using bcrypt hashing, and customer order/address records are isolated per authenticated user.</p>
    </PolicyLayout>
  );
}
