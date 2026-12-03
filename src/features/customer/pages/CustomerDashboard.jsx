// frontend/src/features/customer/pages/CustomerDashboard.jsx
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import Button from '../../../components/common/Button.jsx';
import { Package, ShoppingBag, ShoppingCart, User, ArrowRight } from 'lucide-react';

export default function CustomerDashboard() {
  const { user, logout } = useAuth();

  return (
    <div className="container-page py-10 max-w-4xl">
      <div className="card p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-100 gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded-full mb-1">
              <User size={13} /> Account Portal
            </div>
            <h1 className="text-2xl font-black text-gray-900">Customer Dashboard</h1>
            <p className="text-gray-500 text-sm">Welcome back, {user?.name}</p>
          </div>
          <Button variant="danger" size="sm" onClick={logout}>Sign Out</Button>
        </div>

        {/* Quick action grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <Link to="/orders" className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-primary-500 hover:shadow-md transition">
            <Package size={24} className="text-primary-600 mb-2" />
            <div className="font-bold text-gray-900 text-sm">My Orders</div>
            <p className="text-xs text-gray-500 mt-1">Track live fulfillment & delivery history</p>
          </Link>
          <Link to="/cart" className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-primary-500 hover:shadow-md transition">
            <ShoppingCart size={24} className="text-primary-600 mb-2" />
            <div className="font-bold text-gray-900 text-sm">Shopping Cart</div>
            <p className="text-xs text-gray-500 mt-1">View saved items and proceed to checkout</p>
          </Link>
          <Link to="/shop/retail" className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-primary-500 hover:shadow-md transition">
            <ShoppingBag size={24} className="text-primary-600 mb-2" />
            <div className="font-bold text-gray-900 text-sm">Retail Store</div>
            <p className="text-xs text-gray-500 mt-1">Browse trendy clothing in Bangladesh</p>
          </Link>
        </div>

        <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 text-primary-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>Interested in buying bulk inventory for your retail business at commercial prices?</span>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link to="/shop/wholesale" className="font-bold text-gray-700 hover:text-primary-700 hover:underline">
              Wholesale Portal
            </Link>
            <Link to="/wholesale/application-status" className="font-bold text-gray-700 hover:text-primary-700 hover:underline">
              Application Status
            </Link>
            <Link to="/wholesale/apply" className="font-bold text-primary-700 hover:underline flex items-center gap-1">
              Apply for Wholesale <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
