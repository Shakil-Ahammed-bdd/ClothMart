// frontend/src/features/customer/pages/WishlistPage.jsx
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2, ArrowRight } from 'lucide-react';
import { useWishlist } from '../../../context/WishlistContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCart } from '../../../context/CartContext.jsx';
import * as retailService from '../../retail/services/retailService.js';
import { formatPrice } from '../../../utils/formatters.js';
import Button from '../../../components/common/Button.jsx';

export default function WishlistPage() {
  const { items, guestIds, toggleWishlist } = useWishlist();
  const { isAuthenticated, isWholesale } = useAuth();
  const { addRetailItem } = useCart();
  const [guestProducts, setGuestProducts] = useState([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isAuthenticated && guestIds.length > 0) {
      retailService
        .getRetailProducts({ limit: 50 })
        .then((res) => {
          const all = res.data?.products || [];
          setGuestProducts(all.filter((p) => guestIds.includes(p.id)));
        })
        .catch(() => {});
    } else {
      setGuestProducts([]);
    }
  }, [isAuthenticated, guestIds]);

  const list = isAuthenticated ? items : guestProducts;

  const handleMoveToCart = async (product) => {
    const v = (product.variants || []).find((x) => x.stock > 0);
    if (!v) {
      setNotice(`"${product.name}" is currently out of stock.`);
      return;
    }
    try {
      await addRetailItem({
        productId: product.id,
        variantId: v.id,
        name: product.name,
        slug: product.slug,
        size: v.size,
        color: v.color,
        price: product.retailPrice,
        quantity: 1,
        stock: v.stock,
        imageUrl: product.images?.[0]?.url || '',
      });
      setNotice(`Added "${product.name}" (${v.size} / ${v.color}) to cart.`);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not add item to cart.');
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 flex items-center gap-2">
              <Heart size={24} className="text-primary-600 fill-primary-600" /> My Wishlist
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {list.length} saved {list.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          <Link to={isWholesale ? '/shop/wholesale' : '/shop/retail'}>
            <Button variant="outline" size="sm">
              Continue Shopping <ArrowRight size={14} />
            </Button>
          </Link>
        </div>

        {notice && (
          <div className="mb-5 p-3 rounded-xl bg-primary-50 border border-primary-200 text-primary-800 text-xs font-semibold">
            {notice}
          </div>
        )}

        {list.length === 0 ? (
          <div className="card p-12 text-center">
            <Heart size={40} className="mx-auto text-gray-300 mb-3" />
            <h2 className="text-lg font-bold text-gray-900">Your wishlist is empty</h2>
            <p className="text-sm text-gray-500 mt-1 mb-6">Save your favorite outfits here to revisit or add to cart anytime.</p>
            <Link to={isWholesale ? '/shop/wholesale' : '/shop/retail'}>
              <Button variant="primary">Explore Collection</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {list.map((product) => {
              const totalStock = (product.variants || []).reduce((acc, v) => acc + (v.stock || 0), 0);
              const img = product.images?.find((i) => i.isPrimary)?.url || product.images?.[0]?.url;
              return (
                <div key={product.id} className="card overflow-hidden flex flex-col justify-between">
                  <Link to={`${isWholesale ? '/shop/wholesale' : '/shop/retail'}/${product.slug}`} className="block aspect-[4/3] bg-gray-100 overflow-hidden">
                    <img src={img} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
                  </Link>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <Link to={`${isWholesale ? '/shop/wholesale' : '/shop/retail'}/${product.slug}`} className="font-bold text-gray-900 hover:text-primary-600">
                        {product.name}
                      </Link>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-base font-black text-primary-700">
                          {formatPrice(isWholesale && product.wholesalePrice ? product.wholesalePrice : product.retailPrice)}
                        </span>
                        <span className={`text-[11px] font-bold ${totalStock > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {totalStock > 0 ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-4">
                      {!isWholesale && (
                        <Button size="sm" variant="primary" className="flex-1 text-xs" disabled={totalStock <= 0} onClick={() => handleMoveToCart(product)}>
                          <ShoppingCart size={14} /> Add to Cart
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => toggleWishlist(product.id)} aria-label="Remove from wishlist">
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
