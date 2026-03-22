/**
 * MenuPage.js - Curated static menu cards for quick browsing
 */

const FEATURED_PRODUCTS = [
    {
        id: 'matcha-latte-kyoto',
        name: 'Matcha Latte Kyoto',
        categoryName: 'Matcha Latte',
        description: 'Matcha hảo hạng khuấy cùng sữa hạnh nhân, cân bằng giữa vị đăng và béo.',
        price: 55000,
        tags: ['Best-seller', 'Ít đường'],
        imageUrl: 'https://images.unsplash.com/photo-1596803244618-8dcee441f327?auto=format&fit=crop&q=80&w=600'
    },
    {
        id: 'hojicha-cloud',
        name: 'Hojicha Cloud',
        categoryName: 'Roasted Tea',
        description: 'Vị trà rang thơm caramel với lớp foam vanilla nhẹ nhàng.',
        price: 59000,
        tags: ['Foam', 'Caramel'],
        imageUrl: 'https://images.unsplash.com/photo-1576092762791-dd9e2220c4c4?auto=format&fit=crop&q=80&w=600'
    },
    {
        id: 'espresso-matcha-tonic',
        name: 'Espresso Matcha Tonic',
        categoryName: 'Signature',
        description: 'Sự kết hợp giữa espresso, matcha và tonic mát lạnh.',
        price: 62000,
        tags: ['Năng lượng', 'Sparkling'],
        imageUrl: 'https://images.unsplash.com/photo-1627916564032-6aed3ecfef21?auto=format&fit=crop&q=80&w=600'
    },
    {
        id: 'coconut-matcha-coldbrew',
        name: 'Coconut Matcha Cold Brew',
        categoryName: 'Cold Brew',
        description: 'Cold brew matcha ủ lạnh cùng sữa dừa nướng thơm.',
        price: 60000,
        tags: ['Không đường', 'Cold Brew'],
        imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=600'
    },
    {
        id: 'genmaicha-cream',
        name: 'Genmaicha Cream',
        categoryName: 'Tea Latte',
        description: 'Trà gạo rang hòa cùng kem phô mai mặn nhẹ.',
        price: 57000,
        tags: ['Mặn ngọt', 'Tea latte'],
        imageUrl: 'https://images.unsplash.com/photo-1544787219-7f47ccb7fae5?auto=format&fit=crop&q=80&w=600'
    },
    {
        id: 'yuzu-matcha-fizz',
        name: 'Yuzu Matcha Fizz',
        categoryName: 'Refresh',
        description: 'Matcha pha yuzu Nhật và soda cho ngày oi bức.',
        price: 65000,
        tags: ['Yuzu', 'Có gas'],
        imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=600'
    }
];

function initMenuPage() {
    renderFeaturedProducts();
    updateCartBadgeSafe();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMenuPage);
} else {
    initMenuPage();
}

function renderFeaturedProducts() {
    const container = document.getElementById('menuShowcase');
    if (!container) return;

    container.innerHTML = FEATURED_PRODUCTS.map(product => `
        <article class="product-card">
            <div class="product-figure" onclick="viewProductDetail('${product.id}')" style="cursor: pointer;">
                <img src="${product.imageUrl}" alt="${escapeHtml(product.name)}" />
            </div>
            <div class="product-category">${escapeHtml(product.categoryName)}</div>
            <h2 class="product-name" onclick="viewProductDetail('${product.id}')" style="cursor: pointer;">${escapeHtml(product.name)}</h2>
            <p class="product-description">${escapeHtml(product.description)}</p>
            <div class="product-tags">
                ${(product.tags || []).map(tag => `<span class="product-tag">${escapeHtml(tag)}</span>`).join('')}
            </div>
            <div class="product-footer">
                <div>
                    <div class="product-price">${formatCurrency(product.price)}</div>
                    <small style="color: var(--text-muted);">Giá áp dụng cho size M</small>
                </div>
                <div class="product-actions">
                    <button class="btn-outline" onclick="viewProductDetail('${product.id}')">Chi tiết</button>
                    <button class="btn-solid" onclick="addSampleToCart('${product.id}')">Thêm</button>
                </div>
            </div>
        </article>
    `).join('');
}

function viewProductDetail(productId) {
    const product = FEATURED_PRODUCTS.find(item => item.id === productId);
    if (!product) return;

    localStorage.setItem('selectedProductId', product.id);
    localStorage.setItem('selectedProductData', JSON.stringify(product));

    if (typeof window.navigateTo === 'function') {
        window.navigateTo('productDetail');
    } else {
        window.location.href = '../ProductDetail/ProductDetail.html';
    }
}

function addSampleToCart(productId) {
    const product = FEATURED_PRODUCTS.find(item => item.id === productId);
    if (!product) return;

    try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const existingItem = cart.find(item => item.id === product.id && item.size === 'M');

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({
                id: product.id,
                productName: product.name,
                price: product.price,
                size: 'M',
                quantity: 1,
                productImage: product.emoji || '☕'
            });
        }

        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartBadgeSafe();
        showToast('Đã thêm vào giỏ hàng!');
    } catch (error) {
        console.error('Error adding sample to cart:', error);
        showToast('Không thể thêm vào giỏ hàng', 'error');
    }
}

function updateCartBadgeSafe() {
    if (typeof window.updateCartBadge === 'function') {
        window.updateCartBadge();
    } else {
        try {
            const cart = JSON.parse(localStorage.getItem('cart') || '[]');
            const badge = document.getElementById('cartBadge');
            if (badge) {
                const total = cart.reduce((sum, item) => sum + item.quantity, 0);
                badge.textContent = total;
            }
        } catch (error) {
            console.error('Error updating badge:', error);
        }
    }
}

function showToast(message, type = 'success') {
    const colors = {
        success: 'linear-gradient(135deg, #B6DA9F, #9FC885)',
        error: 'linear-gradient(135deg, #f56565, #e53e3e)'
    };
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type] || colors.success};
        color: ${type === 'error' ? '#fff' : '#1f2a24'};
        padding: 14px 20px;
        border-radius: 12px;
        box-shadow: 0 10px 20px rgba(0,0,0,0.15);
        font-weight: 600;
        z-index: 4000;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 2000);
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

window.viewProductDetail = viewProductDetail;
window.addSampleToCart = addSampleToCart;
