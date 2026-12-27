// frontend/src/features/checkout/pages/CheckoutPage.jsx
// Complete checkout page for Retail, Buy Now (?mode=buynow), and Wholesale purchases.

import { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShoppingBag,
  CheckCircle2,
  Truck,
  AlertTriangle,
  Package,
  Trash2,
  Plus,
  Minus,
  ChevronRight,
  Tag,
  X,
  Banknote,
  Copy,
  Check,
  Download,
  PhoneCall,
} from 'lucide-react';
import { useCart } from '../../../context/CartContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { placeOrder, validateCoupon } from '../../../services/orderService.js';
import { getAddresses, getStorefrontConfig } from '../../../services/storefrontService.js';
import { downloadOrderReceipt } from '../../../utils/orderReceipt.js';
import { calculateDeliveryCharge } from '../../../utils/orderPricing.js';
import Button from '../../../components/common/Button.jsx';
import ClothMartLogo from '../../../components/common/ClothMartLogo.jsx';

const BUY_NOW_STORAGE_KEY = 'clothmart_buy_now';

// Bangladesh Division -> District -> Area lookup for cascading Delivery Address selects
const BD_LOCATIONS = {
  Dhaka: {
    Dhaka: ['Dhaka South', 'Dhaka North', 'Uttara', 'Mirpur', 'Dhanmondi', 'Gulshan', 'Banani', 'Mohammadpur', 'Badda', 'Kawla', 'Savar', 'Keraniganj', 'Dhamrai', 'Nawabganj', 'Dohar'],
    Gazipur: ['Gazipur Sadar', 'Tongi', 'Kaliakair', 'Kaliganj', 'Kapasia', 'Sreepur'],
    Narayanganj: ['Narayanganj Sadar', 'Fatullah', 'Siddhirganj', 'Bandar', 'Rupganj', 'Sonargaon', 'Araihazar'],
    Tangail: ['Tangail Sadar', 'Mirzapur', 'Kalihati', 'Ghatail', 'Sakhipur', 'Madhupur'],
    Narsingdi: ['Narsingdi Sadar', 'Palash', 'Shibpur', 'Raipura', 'Belabo', 'Monohardi'],
    Manikganj: ['Manikganj Sadar', 'Saturia', 'Singair', 'Shibaloy', 'Ghior'],
    Munshiganj: ['Munshiganj Sadar', 'Sreenagar', 'Lohajang', 'Sirajdikhan', 'Gazaria'],
    Faridpur: ['Faridpur Sadar', 'Boalmari', 'Bhanga', 'Madhukhali', 'Nagarkanda'],
    Kishoreganj: ['Kishoreganj Sadar', 'Bhairab', 'Bajitpur', 'Katiadi', 'Karimganj'],
    Gopalganj: ['Gopalganj Sadar', 'Kotalipara', 'Tungipara', 'Kashiani', 'Muksudpur'],
    Madaripur: ['Madaripur Sadar', 'Kalkini', 'Rajoir', 'Shibchar'],
    Rajbari: ['Rajbari Sadar', 'Goalanda', 'Pangsha', 'Baliakandi'],
    Shariatpur: ['Shariatpur Sadar', 'Zajira', 'Naria', 'Bhedarganj', 'Gosairhat'],
  },
  Chattogram: {
    Chattogram: ['Chattogram Sadar', 'Agrabad', 'Panchlaish', 'Nasirabad', 'Halishahar', 'Patenga', 'Kotwali', 'Sitakunda', 'Hathazari', 'Patiya'],
    "Cox's Bazar": ["Cox's Bazar Sadar", 'Teknaf', 'Ukhiya', 'Ramu', 'Chakaria', 'Maheshkhali'],
    Cumilla: ['Cumilla Sadar', 'Daudkandi', 'Chandina', 'Laksam', 'Chauddagram', 'Muradnagar'],
    Feni: ['Feni Sadar', 'Chhagalnaiya', 'Daganbhuiyan', 'Sonagazi', 'Parshuram'],
    Noakhali: ['Noakhali Sadar', 'Begumganj', 'Companiganj', 'Senbagh', 'Hatiya'],
    Brahmanbaria: ['Brahmanbaria Sadar', 'Ashuganj', 'Kasba', 'Nabinagar', 'Sarail'],
    Chandpur: ['Chandpur Sadar', 'Hajiganj', 'Kachua', 'Matlab', 'Shahrasti'],
    Lakshmipur: ['Lakshmipur Sadar', 'Raipur', 'Ramganj', 'Ramgati'],
    Rangamati: ['Rangamati Sadar', 'Kaptai', 'Baghaichhari', 'Langadu'],
    Khagrachhari: ['Khagrachhari Sadar', 'Ramgarh', 'Matiranga', 'Dighinala'],
    Bandarban: ['Bandarban Sadar', 'Lama', 'Ruma', 'Thanchi'],
  },
  Sylhet: {
    Sylhet: ['Sylhet Sadar', 'Zindabazar', 'Amberkhana', 'Subidbazar', 'Beanibazar', 'Golapganj', 'Companiganj'],
    Moulvibazar: ['Moulvibazar Sadar', 'Sreemangal', 'Kulaura', 'Kamalganj', 'Barlekha'],
    Habiganj: ['Habiganj Sadar', 'Nabiganj', 'Bahubal', 'Chunarughat', 'Madhabpur'],
    Sunamganj: ['Sunamganj Sadar', 'Chhatak', 'Jagannathpur', 'Tahirpur', 'Derai'],
  },
  Rajshahi: {
    Rajshahi: ['Rajshahi Sadar', 'Boalia', 'Rajpara', 'Motihar', 'Shah Makhdum', 'Paba', 'Godagari'],
    Bogura: ['Bogura Sadar', 'Sherpur', 'Shajahanpur', 'Shibganj', 'Gabtali', 'Sariakandi'],
    Pabna: ['Pabna Sadar', 'Ishwardi', 'Bera', 'Santhia', 'Chatmohar'],
    Natore: ['Natore Sadar', 'Singra', 'Gurudaspur', 'Baraigram', 'Lalpur'],
    Naogaon: ['Naogaon Sadar', 'Mohadevpur', 'Patnitala', 'Sapahar', 'Manda'],
    Sirajganj: ['Sirajganj Sadar', 'Ullahpara', 'Shahjadpur', 'Belkuchi', 'Kazipur'],
    Joypurhat: ['Joypurhat Sadar', 'Panchbibi', 'Kalai', 'Akkelpur'],
    Chapainawabganj: ['Chapainawabganj Sadar', 'Shibganj', 'Gomostapur', 'Nachole'],
  },
  Khulna: {
    Khulna: ['Khulna Sadar', 'Sonadanga', 'Khalishpur', 'Daulatpur', 'Rupsha', 'Dumuria'],
    Jashore: ['Jashore Sadar', 'Benapole', 'Jhikargachha', 'Manirampur', 'Keshabpur'],
    Satkhira: ['Satkhira Sadar', 'Kalaroa', 'Tala', 'Kaliganj', 'Shyamnagar'],
    Kushtia: ['Kushtia Sadar', 'Kumarkhali', 'Khoksa', 'Bheramara', 'Daulatpur'],
    Bagerhat: ['Bagerhat Sadar', 'Mongla', 'Fakirhat', 'Mollahat', 'Morelganj'],
    Jhenaidah: ['Jhenaidah Sadar', 'Kaliganj', 'Kotchandpur', 'Shailkupa'],
    Chuadanga: ['Chuadanga Sadar', 'Alamdanga', 'Damurhuda', 'Jibannagar'],
    Magura: ['Magura Sadar', 'Sreepur', 'Mohammadpur', 'Shalikha'],
    Meherpur: ['Meherpur Sadar', 'Gangni', 'Mujibnagar'],
    Narail: ['Narail Sadar', 'Lohagara', 'Kalia'],
  },
  Barishal: {
    Barishal: ['Barishal Sadar', 'Kotwali', 'Babuganj', 'Bakerganj', 'Gournadi', 'Banaripara'],
    Patuakhali: ['Patuakhali Sadar', 'Kalapara', 'Kuakata', 'Bauphal', 'Galachipa'],
    Bhola: ['Bhola Sadar', 'Char Fasson', 'Lalmohan', 'Borhanuddin'],
    Pirojpur: ['Pirojpur Sadar', 'Mathbaria', 'Bhandaria', 'Nesarabad'],
    Barguna: ['Barguna Sadar', 'Amtali', 'Betagi', 'Patharghata'],
    Jhalokathi: ['Jhalokathi Sadar', 'Nalchity', 'Rajapur', 'Kathalia'],
  },
  Rangpur: {
    Rangpur: ['Rangpur Sadar', 'Mithapukur', 'Pirganj', 'Badarganj', 'Kaunia'],
    Dinajpur: ['Dinajpur Sadar', 'Parbatipur', 'Birampur', 'Birganj', 'Fulbari'],
    Gaibandha: ['Gaibandha Sadar', 'Gobindaganj', 'Palashbari', 'Sundarganj'],
    Nilphamari: ['Nilphamari Sadar', 'Saidpur', 'Jaldhaka', 'Domar'],
    Kurigram: ['Kurigram Sadar', 'Ulipur', 'Nageshwari', 'Bhurungamari'],
    Lalmonirhat: ['Lalmonirhat Sadar', 'Hatibandha', 'Patgram', 'Kaliganj'],
    Thakurgaon: ['Thakurgaon Sadar', 'Pirganj', 'Ranisankail', 'Baliadangi'],
    Panchagarh: ['Panchagarh Sadar', 'Tetulia', 'Boda', 'Debiganj'],
  },
  Mymensingh: {
    Mymensingh: ['Mymensingh Sadar', 'Trishal', 'Bhaluka', 'Gafargaon', 'Muktagachha', 'Fulbaria'],
    Jamalpur: ['Jamalpur Sadar', 'Sarishabari', 'Islampur', 'Melandaha', 'Dewanganj'],
    Netrokona: ['Netrokona Sadar', 'Kendua', 'Mohanganj', 'Durgapur'],
    Sherpur: ['Sherpur Sadar', 'Nalitabari', 'Nakla', 'Sreebardi'],
  },
};

const BD_DIVISIONS = Object.keys(BD_LOCATIONS);

function readBuyNowItem() {
  try {
    const raw = sessionStorage.getItem(BUY_NOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.variantId ? parsed : null;
  } catch {
    return null;
  }
}

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isBuyNowMode = searchParams.get('mode') === 'buynow';

  const {
    retailItems,
    wholesaleItems,
    removePurchasedItems,
    updateRetailQty,
    updateWholesaleQty,
    removeRetailItem,
    removeWholesaleItem,
  } = useCart();

  // Isolated Buy Now item state
  const [buyNowItem, setBuyNowItem] = useState(() => (isBuyNowMode ? readBuyNowItem() : null));

  useEffect(() => {
    if (isBuyNowMode) {
      setBuyNowItem(readBuyNowItem());
    }
  }, [isBuyNowMode]);

  // Admin can toggle between Retail & Wholesale preview; customers are locked to their role's channel
  const [adminChannel, setAdminChannel] = useState(() =>
    searchParams.get('type') === 'wholesale' ? 'WHOLESALE' : 'RETAIL'
  );
  const orderType = isBuyNowMode
    ? 'RETAIL'
    : user?.role === 'WHOLESALE_CUSTOMER'
    ? 'WHOLESALE'
    : user?.role === 'CUSTOMER'
    ? 'RETAIL'
    : adminChannel;

  const isRetail = orderType === 'RETAIL';
  const cartItems = isBuyNowMode
    ? buyNowItem
      ? [buyNowItem]
      : []
    : isRetail
    ? retailItems
    : wholesaleItems;

  const itemsTotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  // Form State
  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    division: 'Dhaka',
    district: 'Dhaka',
    area: 'Dhaka South',
    street: '',
    city: 'Dhaka South',
    postalCode: '1212',
    notes: '',
  });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billingData, setBillingData] = useState({
    fullName: '',
    phone: '',
    email: '',
    district: 'Dhaka',
    city: '',
    street: '',
  });
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [termsError, setTermsError] = useState('');

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [storeCfg, setStoreCfg] = useState({
    deliveryChargeInsideDhaka: 60,
    deliveryChargeOutsideDhaka: 120,
    freeShippingThreshold: 1500,
    wholesaleDeliveryFee: 150,
  });

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    getStorefrontConfig()
      .then((r) => {
        if (r.data) setStoreCfg((p) => ({ ...p, ...r.data }));
      })
      .catch(() => {});
    if (user) {
      getAddresses()
        .then((r) => setSavedAddresses(r.data?.addresses || []))
        .catch(() => {});
    }
  }, [user]);

  const [paymentMethod] = useState('CASH_ON_DELIVERY');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState(null);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [receiptSnapshot, setReceiptSnapshot] = useState(null);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  // Re-clear applied coupon if subtotal drops below minimum
  useEffect(() => {
    if (appliedCoupon && itemsTotal <= 0) {
      setAppliedCoupon(null);
    }
  }, [itemsTotal, appliedCoupon]);

  const availableDistricts = Object.keys(BD_LOCATIONS[formData.division] || BD_LOCATIONS.Dhaka);
  const availableAreas =
    (BD_LOCATIONS[formData.division] && BD_LOCATIONS[formData.division][formData.district]) ||
    BD_LOCATIONS.Dhaka.Dhaka;

  const { deliveryZoneLabel, deliveryCharge } = calculateDeliveryCharge({
    division: formData.division,
    district: formData.district,
    city: formData.city,
  });
  const deliveryFee = cartItems.length === 0 ? 0 : deliveryCharge;

  const couponDiscount = Number(appliedCoupon?.discountAmount || 0);
  const discountedSubtotal = Math.max(0, itemsTotal - couponDiscount);
  const grandTotal = discountedSubtotal + deliveryFee;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'division') {
      const nextDistricts = Object.keys(BD_LOCATIONS[value] || BD_LOCATIONS.Dhaka);
      const nextDistrict = nextDistricts[0] || '';
      const nextAreas = (BD_LOCATIONS[value] && BD_LOCATIONS[value][nextDistrict]) || [];
      const nextArea = nextAreas[0] || '';
      setFormData((prev) => ({
        ...prev,
        division: value,
        district: nextDistrict,
        area: nextArea,
        city: nextArea || nextDistrict,
      }));
    } else if (name === 'district') {
      const nextAreas =
        (BD_LOCATIONS[formData.division] && BD_LOCATIONS[formData.division][value]) || [];
      const nextArea = nextAreas[0] || '';
      setFormData((prev) => ({
        ...prev,
        district: value,
        area: nextArea,
        city: nextArea || value,
      }));
    } else if (name === 'area') {
      setFormData((prev) => ({
        ...prev,
        area: value,
        city: value,
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    if (error) setError(null);
  };

  const handleItemQtyChange = async (item, nextQty) => {
    if (nextQty < 1) return;
    if (item.stock && nextQty > item.stock) return;

    if (isBuyNowMode) {
      const updated = { ...item, quantity: nextQty };
      setBuyNowItem(updated);
      sessionStorage.setItem(BUY_NOW_STORAGE_KEY, JSON.stringify(updated));
      return;
    }

    if (isRetail) {
      await updateRetailQty(item.variantId, nextQty);
    } else {
      await updateWholesaleQty(item.variantId, nextQty);
    }
  };

  const handleRemoveItem = async (item) => {
    if (isBuyNowMode) {
      setBuyNowItem(null);
      sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
      return;
    }

    if (isRetail) {
      await removeRetailItem(item.variantId);
    } else {
      await removeWholesaleItem(item.variantId);
    }
  };

  const handleApplyCoupon = async () => {
    setCouponError('');
    const code = couponInput.trim();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    try {
      setCouponLoading(true);
      const res = await validateCoupon({
        code,
        orderType,
        subtotal: itemsTotal,
      });
      setAppliedCoupon(res.data);
      setCouponInput(res.data.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.message || 'Invalid coupon code.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setError(null);

    if (cartItems.length === 0) {
      setError(`Your ${isRetail ? 'retail' : 'wholesale'} order list is empty.`);
      return;
    }

    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.street.trim()) {
      setError('Please provide your full name, phone number, and street address.');
      return;
    }

    if (!agreedTerms) {
      const msg = 'Please agree to the Terms and Conditions, Privacy Policy & Refund Policy before placing your order.';
      setTermsError(msg);
      setError(msg);
      return;
    }
    setTermsError('');

    if (!isRetail && user?.role !== 'WHOLESALE_CUSTOMER' && user?.role !== 'ADMIN') {
      setError('Wholesale checkout requires an approved Wholesale Customer account.');
      return;
    }

    if (!isRetail) {
      for (const item of cartItems) {
        const moq = parseInt(item.moq, 10) || 1;
        if (item.quantity < moq) {
          setError(`"${item.name}" requires a minimum order quantity (MOQ) of ${moq} units.`);
          return;
        }
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const payload = {
        orderType,
        requireReservation: !isBuyNowMode,
        items: cartItems.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || undefined,
          division: formData.division,
          district: formData.district.trim(),
          area: formData.area.trim() || undefined,
          street: formData.street.trim(),
          city: formData.area.trim() || formData.city.trim() || formData.district.trim(),
          postalCode: formData.postalCode.trim() || '1212',
          billingAddress: sameAsShipping ? undefined : billingData,
        },
        paymentMethod,
        couponCode: appliedCoupon?.code || undefined,
        notes: formData.notes.trim() || null,
      };

      const res = await placeOrder(payload);
      const createdOrder = res.data;

      // Capture exact order items & pricing before clearing cart for downloadable receipt
      setReceiptSnapshot({
        orderId: createdOrder.id,
        orderType,
        paymentMethod,
        items: cartItems.map((i) => ({
          name: i.name,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
          price: i.price,
        })),
        subtotal: itemsTotal,
        discount: couponDiscount,
        couponCode: appliedCoupon?.code || null,
        deliveryFee,
        shippingAddress: payload.shippingAddress,
        notes: payload.notes,
      });

      // Show confirmation immediately once DB transaction has committed
      setOrderSuccess(createdOrder);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Clear local/DB cart state in the background (backend already cleared DB cart inside transaction)
      if (isBuyNowMode) {
        sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
        setBuyNowItem(null);
      } else {
        const orderedVariantIds = cartItems.map((i) => i.variantId);
        Promise.resolve(removePurchasedItems(orderType, orderedVariantIds)).catch(() => {});
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to complete order checkout';
      setError(msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // Success Confirmation View (Merged ClothMart + Reference Design)
  if (orderSuccess) {
    const confirmedAddr = orderSuccess.shippingAddress || receiptSnapshot?.shippingAddress || {};
    const customerName = confirmedAddr.fullName || user?.name || 'Customer';
    const orderTypeLabel = orderSuccess.orderType || receiptSnapshot?.orderType || orderType;
    const isOrderRetail = String(orderTypeLabel).toUpperCase() === 'RETAIL';
    const paymentLabel = String(orderSuccess.paymentMethod || paymentMethod).replace(/_/g, ' ');
    const totalPayable = Number(orderSuccess.totalAmount ?? grandTotal);
    const placedDate = orderSuccess.createdAt ? new Date(orderSuccess.createdAt) : new Date();
    const placedDateText = placedDate.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const displayAddress = [
      confirmedAddr.street,
      confirmedAddr.area || confirmedAddr.city,
      confirmedAddr.district,
    ]
      .filter(Boolean)
      .join(', ');

    const handleCopyOrderId = async () => {
      try {
        await navigator.clipboard.writeText(`#${orderSuccess.id}`);
        setCopiedOrderId(true);
        setTimeout(() => setCopiedOrderId(false), 2000);
      } catch {
        // ignore clipboard denial
      }
    };

    const handleDownloadReceipt = async () => {
      if (downloadingReceipt) return;
      setReceiptError('');
      setDownloadingReceipt(true);
      try {
        await downloadOrderReceipt({ order: orderSuccess, snapshot: receiptSnapshot });
      } catch (err) {
        setReceiptError(err?.message || 'Unable to generate PDF receipt. Please try again.');
      } finally {
        setDownloadingReceipt(false);
      }
    };

    const nextSteps = [
      {
        step: 'Step 1',
        title: 'We call to confirm',
        description: 'We check the order and your address with you.',
        icon: PhoneCall,
      },
      {
        step: 'Step 2',
        title: 'We pack and ship',
        description: 'Once confirmed, it goes to the courier.',
        icon: Package,
      },
      {
        step: 'Step 3',
        title: 'Delivered, you pay',
        description: '1-2 days inside Dhaka city. Cash on delivery.',
        icon: Truck,
      },
    ];

    return (
      <div className="bg-gray-50 min-h-screen py-10 sm:py-14">
        <div className="container-page max-w-4xl space-y-6">
          {/* 1. Order Success / Confirmation Card (Merged) */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-10 text-center shadow-sm">
            <div className="flex justify-center mb-5">
              <ClothMartLogo variant="horizontal" size="sm" tone="light" />
            </div>

            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
              <CheckCircle2 size={36} />
            </div>

            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
              Order placed
            </p>

            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-2">
              Thank you, {customerName}!
            </h1>

            <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed mb-5">
              Your {String(orderTypeLabel).toLowerCase()} order has been received. Pay{' '}
              <strong className="text-gray-900">৳{totalPayable.toLocaleString()}</strong> in cash
              when it arrives.
            </p>

            {/* Copyable Order Number Pill */}
            <div className="inline-flex items-center gap-2.5 bg-gray-100 border border-gray-200 rounded-full px-5 py-2 mb-3">
              <span className="text-xs font-medium text-gray-500">Order</span>
              <span className="text-sm sm:text-base font-black text-gray-900 tracking-wide">
                #{orderSuccess.id}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderId}
                aria-label="Copy order number"
                title="Copy order number"
                className="p-1 rounded-full text-gray-500 hover:text-primary-600 hover:bg-white transition"
              >
                {copiedOrderId ? (
                  <Check size={15} className="text-emerald-600" />
                ) : (
                  <Copy size={15} />
                )}
              </button>
            </div>

            <p className="text-xs text-gray-500">
              Placed {placedDateText} · keep this number to track your order
            </p>

            {/* 2. Actual Order Information Summary Box */}
            <div className="mt-7 bg-gray-50 rounded-xl p-5 text-left text-xs sm:text-sm text-gray-700 space-y-2.5 border border-gray-200 max-w-2xl mx-auto">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 shrink-0">Order Number:</span>
                <span className="font-bold text-gray-900">#{orderSuccess.id}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 shrink-0">Order Channel:</span>
                <span className="font-bold text-gray-900">{orderTypeLabel}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 shrink-0">Payment Mode:</span>
                <span className="font-bold text-gray-900">{paymentLabel}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 shrink-0">Delivery Address:</span>
                <span className="font-semibold text-gray-900 text-right">
                  {displayAddress || '—'}
                </span>
              </div>
              {receiptSnapshot?.notes && (
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500 shrink-0">Delivery Note:</span>
                  <span className="text-gray-800 text-right">{receiptSnapshot.notes}</span>
                </div>
              )}
              {receiptSnapshot && (
                <>
                  <div className="flex justify-between gap-4 pt-2 border-t border-gray-200">
                    <span className="text-gray-500 shrink-0">Subtotal:</span>
                    <span className="font-semibold text-gray-900">
                      ৳{Number(receiptSnapshot.subtotal || 0).toLocaleString()}
                    </span>
                  </div>
                  {Number(receiptSnapshot.discount || 0) > 0 && (
                    <div className="flex justify-between gap-4 text-emerald-700">
                      <span className="shrink-0">
                        Discount{receiptSnapshot.couponCode ? ` (${receiptSnapshot.couponCode})` : ''}:
                      </span>
                      <span className="font-semibold">
                        -৳{Number(receiptSnapshot.discount).toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Delivery Charge:</span>
                    <span className="font-semibold text-gray-900">
                      {Number(receiptSnapshot.deliveryFee || 0) === 0
                        ? '৳0'
                        : `৳${Number(receiptSnapshot.deliveryFee).toLocaleString()}`}
                    </span>
                  </div>
                </>
              )}
              <div className="pt-2 border-t border-gray-200 flex justify-between font-black text-sm sm:text-base">
                <span className="text-gray-900">Total Amount:</span>
                <span className="text-primary-600">৳{totalPayable.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* 3. What happens next (Exactly 3 steps) */}
          <section aria-labelledby="what-happens-next-heading" className="space-y-3">
            <h2
              id="what-happens-next-heading"
              className="text-base sm:text-lg font-bold text-gray-900 px-1"
            >
              What happens next
            </h2>
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200">
              {nextSteps.map(({ step, title, description, icon: Icon }) => (
                <div key={step} className="p-5 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-400">
                      {step}
                    </span>
                    <h3 className="text-sm font-bold text-gray-900 mt-0.5">{title}</h3>
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Bottom Action Buttons (Exactly 3 actions at the very bottom) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <Link to="/orders" className="block">
              <Button variant="primary" fullWidth className="font-bold gap-2 py-3">
                <Package size={16} /> View My Orders
              </Button>
            </Link>
            <Link to={isOrderRetail ? '/shop/retail' : '/shop/wholesale'} className="block">
              <Button variant="secondary" fullWidth className="font-bold py-3">
                Continue Shopping
              </Button>
            </Link>
            <button
              type="button"
              onClick={handleDownloadReceipt}
              disabled={downloadingReceipt}
              className="w-full py-3 px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-bold inline-flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-60"
            >
              <Download size={16} />
              {downloadingReceipt ? 'Generating PDF...' : 'Download Order Receipt'}
            </button>
          </div>
          {receiptError && (
            <p className="text-xs font-medium text-red-600 text-center" role="alert">
              {receiptError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] min-h-screen py-8">
      <div className="container-page max-w-6xl">
        {/* Centered Header + Breadcrumb */}
        <div className="text-center mb-7">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Checkout</h1>
          <nav className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-gray-500">
            <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'} className="hover:text-primary-600">
              Home
            </Link>
            <ChevronRight size={12} />
            <span className="text-primary-600 font-medium">Checkout</span>
          </nav>

          {user?.role === 'ADMIN' && !isBuyNowMode && (
            <div className="mt-4 inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setAdminChannel('RETAIL')}
                className={`px-3 py-1 rounded text-xs font-bold transition ${
                  isRetail ? 'bg-primary-600 text-white' : 'text-gray-600'
                }`}
              >
                Retail ({retailItems.length})
              </button>
              <button
                type="button"
                onClick={() => setAdminChannel('WHOLESALE')}
                className={`px-3 py-1 rounded text-xs font-bold transition ${
                  !isRetail ? 'bg-gray-900 text-white' : 'text-gray-600'
                }`}
              >
                Wholesale ({wholesaleItems.length})
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center gap-3 text-sm font-semibold">
            <AlertTriangle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
            <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
            <h2 className="text-lg font-bold text-gray-900 mb-1">
              {isBuyNowMode ? 'No Buy Now item selected' : `Your ${isRetail ? 'retail' : 'wholesale'} cart is empty`}
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              Browse our clothing collection and select a product before checking out.
            </p>
            <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'}>
              <Button variant="primary">Browse Products</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* ── LEFT COLUMN (Order Review, Shipping Address, Billing Address) ── */}
            <div className="lg:col-span-7 space-y-5">
              {/* 1. Order Review */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                    Order review
                  </h2>
                  {isBuyNowMode && (
                    <span className="text-[11px] font-semibold bg-primary-50 text-primary-700 px-2.5 py-0.5 rounded-full">
                      Express Buy Now
                    </span>
                  )}
                </div>

                <div className="divide-y divide-gray-100">
                  {cartItems.map((item) => (
                    <div key={item.variantId} className="py-3 first:pt-0 last:pb-0 flex items-center gap-4">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-14 h-16 rounded-lg object-cover border border-gray-200 shrink-0 bg-gray-50"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900 truncate">{item.name}</p>
                          {item.isPreOrder && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase tracking-wide shrink-0">
                              PRE-ORDER
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Size: <span className="font-medium text-gray-700">{item.size}</span>
                          {item.color && (
                            <> · Color: <span className="font-medium text-gray-700">{item.color}</span></>
                          )}
                        </p>
                        {item.isPreOrder && (
                          <p className="text-[11px] font-semibold text-amber-700 mt-0.5">
                            Advance order (COD)
                            {item.preOrderExpectedArrival
                              ? ` • Est. Arrival: ${new Date(item.preOrderExpectedArrival).toLocaleDateString()}`
                              : item.preOrderEstimatedDelivery
                              ? ` • ${item.preOrderEstimatedDelivery}`
                              : ''}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <span className="text-xs text-gray-500">Qty:</span>
                          <div className="inline-flex items-center border border-gray-200 rounded-md bg-gray-50">
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              aria-label="Decrease quantity"
                              className="px-2 py-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="px-2.5 text-xs font-bold text-gray-900">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item, item.quantity + 1)}
                              disabled={item.stock && item.quantity >= item.stock}
                              aria-label="Increase quantity"
                              className="px-2 py-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-gray-900">
                            ৳{(Number(item.price) * Number(item.quantity)).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item)}
                        aria-label="Remove item"
                        className="p-2 rounded-lg text-primary-600 hover:bg-primary-50 transition shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 1. Contact (Reference Card 1) */}
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-200 flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-white text-xs font-bold shrink-0">
                    1
                  </span>
                  <h2 className="text-sm font-bold text-gray-900">Contact</h2>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-fullName" className="block text-xs font-bold text-gray-800 mb-1.5">
                        Full name
                      </label>
                      <input
                        id="checkout-fullName"
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleChange}
                        placeholder="Enter your full name"
                        required
                        className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                      />
                    </div>
                    <div>
                      <label htmlFor="checkout-phone" className="block text-xs font-bold text-gray-800 mb-1.5">
                        Phone
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="01XXXXXXXXX"
                        required
                        className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-bold text-gray-800 mb-1.5">
                      Email (optional)
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                    />
                    <p className="mt-1.5 text-xs text-gray-500">
                      For order updates. Leave it blank if you like.
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Delivery address (Reference Card 2) */}
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-white text-xs font-bold shrink-0">
                      2
                    </span>
                    <h2 className="text-sm font-bold text-gray-900">Delivery address</h2>
                  </div>
                  {savedAddresses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {savedAddresses.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            const matchedDiv = BD_DIVISIONS.includes(a.division) ? a.division : 'Dhaka';
                            const divDistricts = Object.keys(BD_LOCATIONS[matchedDiv]);
                            const matchedDist = divDistricts.includes(a.district)
                              ? a.district
                              : divDistricts[0];
                            const distAreas = BD_LOCATIONS[matchedDiv][matchedDist] || [];
                            const matchedArea = distAreas.includes(a.city) ? a.city : distAreas[0] || '';
                            setFormData((p) => ({
                              ...p,
                              fullName: a.recipientName || p.fullName,
                              phone: a.phone || p.phone,
                              division: matchedDiv,
                              district: matchedDist,
                              area: matchedArea,
                              city: a.city || matchedArea,
                              street: a.street || '',
                              postalCode: a.postalCode || '1212',
                            }));
                          }}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gray-100 hover:bg-primary-50 text-gray-700 hover:text-primary-700 border border-gray-200 transition"
                        >
                          Use {a.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-division" className="block text-xs font-bold text-gray-800 mb-1.5">
                        Division
                      </label>
                      <select
                        id="checkout-division"
                        name="division"
                        value={formData.division}
                        onChange={handleChange}
                        className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                      >
                        {BD_DIVISIONS.map((div) => (
                          <option key={div} value={div}>
                            {div}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="checkout-district" className="block text-xs font-bold text-gray-800 mb-1.5">
                        District
                      </label>
                      <select
                        id="checkout-district"
                        name="district"
                        value={formData.district}
                        onChange={handleChange}
                        className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                      >
                        {availableDistricts.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-area" className="block text-xs font-bold text-gray-800 mb-1.5">
                        Area
                      </label>
                      <select
                        id="checkout-area"
                        name="area"
                        value={formData.area}
                        onChange={handleChange}
                        className="w-full rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 transition"
                      >
                        {availableAreas.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-street" className="block text-xs font-bold text-gray-800 mb-1.5">
                      Address
                    </label>
                    <textarea
                      id="checkout-street"
                      name="street"
                      value={formData.street}
                      onChange={handleChange}
                      rows={3}
                      required
                      placeholder="House no. / road / building / landmark"
                      className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 resize-none transition"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-notes" className="block text-xs font-bold text-gray-800 mb-1.5">
                      Note for delivery (optional)
                    </label>
                    <textarea
                      id="checkout-notes"
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      rows={2}
                      placeholder="Anything the delivery person should know"
                      className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100 resize-none transition"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Billing Address */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                    Billing Address
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsShipping}
                      onChange={(e) => setSameAsShipping(e.target.checked)}
                      className="rounded text-primary-600 focus:ring-primary-500"
                    />
                    Same as shipping address
                  </label>
                </div>

                {!sameAsShipping && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <input
                        type="text"
                        value={billingData.fullName}
                        onChange={(e) => setBillingData((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Your Full Name *"
                        className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                      />
                      <input
                        type="tel"
                        value={billingData.phone}
                        onChange={(e) => setBillingData((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="017XXXXXXXX"
                        className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={billingData.street}
                      onChange={(e) => setBillingData((p) => ({ ...p, street: e.target.value }))}
                      placeholder="ex: House no. / building / street / area"
                      className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* ── RIGHT COLUMN (Payment, Coupon, Summary, Notes, Place Order) ── */}
            <div className="lg:col-span-5 space-y-5">
              {/* 1. Payment Method */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                  Payment method
                </h2>
                <div className="rounded-lg border-2 border-primary-600 bg-primary-50/20 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Banknote size={18} className="text-primary-600 shrink-0" />
                    <div>
                      <span className="text-sm font-semibold text-gray-900 block">Cash On Delivery</span>
                      <span className="text-[11px] text-gray-500">Pay in cash when your parcel arrives</span>
                    </div>
                  </div>
                  <CheckCircle2 size={18} className="text-primary-600 shrink-0" />
                </div>
              </div>

              {/* 2. Coupon or Gift Voucher */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                    <Tag size={14} className="text-primary-600" />
                    Have any coupon or gift voucher?
                  </h2>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value);
                      if (couponError) setCouponError('');
                    }}
                    placeholder="Enter Coupon"
                    disabled={Boolean(appliedCoupon)}
                    className="flex-1 rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-primary-600 focus:outline-none disabled:bg-gray-50"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading}
                      className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition disabled:opacity-50 shrink-0"
                    >
                      {couponLoading ? 'Applying...' : 'Apply coupon'}
                    </button>
                  )}
                </div>
                {appliedCoupon && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Coupon {appliedCoupon.code} applied (-৳{Number(appliedCoupon.discountAmount).toLocaleString()})
                  </p>
                )}
                {couponError && (
                  <p className="text-xs font-medium text-red-600">{couponError}</p>
                )}
              </div>

              {/* 3. Order Totals Summary */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-2.5 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Sub total</span>
                  <span className="font-semibold text-gray-900">{itemsTotal.toLocaleString()} BDT</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon discount</span>
                    <span className="font-semibold">-{couponDiscount.toLocaleString()} BDT</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck size={14} className="text-gray-400" /> Delivery Charge ({deliveryZoneLabel})
                  </span>
                  <span className="font-semibold text-gray-900">
                    ৳{deliveryFee.toLocaleString()}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-gray-100 flex justify-between text-base font-bold text-gray-900">
                  <span>Total</span>
                  <span>{grandTotal.toLocaleString()} BDT</span>
                </div>
              </div>

              {/* 4. Terms & Place Order Button */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="flex items-start gap-2.5 text-xs text-gray-600 cursor-pointer leading-relaxed">
                    <input
                      type="checkbox"
                      checked={agreedTerms}
                      onChange={(e) => {
                        setAgreedTerms(e.target.checked);
                        if (e.target.checked) setTermsError('');
                        if (error) setError(null);
                      }}
                      className="mt-0.5 rounded text-primary-600 focus:ring-primary-500"
                    />
                    <span>
                      I have read and agree to the{' '}
                      <Link to="/terms" className="text-primary-600 font-medium hover:underline">
                        Terms and Conditions
                      </Link>
                      ,{' '}
                      <Link to="/privacy" className="text-primary-600 font-medium hover:underline">
                        Privacy Policy
                      </Link>{' '}
                      &amp;{' '}
                      <Link to="/return-policy" className="text-primary-600 font-medium hover:underline">
                        Refund and Return Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {termsError && (
                    <p className="text-xs font-medium text-red-600 pl-6" role="alert">
                      {termsError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold uppercase tracking-wider shadow-md transition disabled:opacity-60"
                >
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
