/**
 * MasterLayout.js - Master Layout Controller
 * Handles sidebar navigation, user profile, and authentication
 */

// ========== INITIALIZATION ==========
export function initMasterLayout(currentPage = '', pageTitle = 'Staff Dashboard') {
    checkAuthToken();
    loadUserProfile();
    setActivePage(currentPage);
    setPageTitle(pageTitle);
    setupEventListeners();
}

const PAGE_CONFIG = {
    staff_order: {
        title: 'Tạo Đơn Hàng - POS',
        html: './staff_order/staff_order.html',
        css: './staff_order/staff_order.css',
        module: './staff_order/staff_order.js'
    },
    order_list: {
        title: 'Quản Lý Đơn Hàng',
        html: './order_list/order_list.html',
        css: './order_list/order_list.css',
        module: './order_list/order_list.js'
    }
};

const DEFAULT_PAGE = 'staff_order';
const PAGE_STYLE_ID = 'staff-page-style';

function isMasterLayoutPage() {
    return Boolean(document.getElementById('contentWrapper'));
}

function getPageFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('page');
}

function normalizePage(pageKey) {
    return PAGE_CONFIG[pageKey] ? pageKey : DEFAULT_PAGE;
}

function updateUrl(pageKey) {
    const url = new URL(window.location.href);
    url.searchParams.set('page', pageKey);
    window.history.replaceState({}, '', url);
}

function setPageStyles(href) {
    let link = document.getElementById(PAGE_STYLE_ID);

    if (!link) {
        link = document.createElement('link');
        link.id = PAGE_STYLE_ID;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    }

    if (link.getAttribute('href') !== href) {
        link.setAttribute('href', href);
    }
}

async function loadPageContent(pageKey) {
    const config = PAGE_CONFIG[pageKey];
    const wrapper = document.getElementById('contentWrapper');

    if (!config || !wrapper) {
        return;
    }

    setPageStyles(config.css);

    try {
        const response = await fetch(config.html, { cache: 'no-store' });
        if (!response.ok) {
            throw new Error(`Failed to load ${config.html}`);
        }

        wrapper.innerHTML = await response.text();
        await import(config.module);
    } catch (error) {
        console.error('Error loading staff page:', error);
        wrapper.innerHTML = '<div style="padding: 24px; color: #b91c1c;">Không thể tải nội dung.</div>';
    }
}

function bootMasterLayout() {
    if (!isMasterLayoutPage()) {
        return;
    }

    const requestedPage = getPageFromUrl();
    const pageKey = normalizePage(requestedPage);
    const pageConfig = PAGE_CONFIG[pageKey];

    if (!requestedPage || requestedPage !== pageKey) {
        updateUrl(pageKey);
    }

    initMasterLayout(pageKey, pageConfig?.title || 'Staff Dashboard');
    loadPageContent(pageKey);
}

document.addEventListener('DOMContentLoaded', bootMasterLayout);

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');

    if (!token || userType !== 'employee') {
        window.location.href = '/models/Auth/Login.html';
        return;
    }
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }

    // Logout link
    const logoutLink = document.getElementById('logout-link');
    if (logoutLink) {
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    }
}

// ========== SIDEBAR FUNCTIONS ==========
export function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
    }
}

export function setActivePage(pageName) {
    if (!pageName) return;

    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });

    const activeMenuItem = document.querySelector(`[data-page="${pageName}"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('active');
    }
}

export function setPageTitle(title) {
    const pageTitleEl = document.getElementById('pageTitle');
    if (pageTitleEl) {
        pageTitleEl.textContent = title;
    }
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = sessionStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : {};

        // Set user initial
        const userName = user.fullname || user.username || 'Employee';
        const userInitial = userName.charAt(0).toUpperCase();

        const userAvatarEl = document.getElementById('userAvatar');
        const userNameEl = document.getElementById('userName');

        if (userAvatarEl) {
            userAvatarEl.textContent = userInitial;
        }

        if (userNameEl) {
            userNameEl.textContent = userName;
        }
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// ========== LOGOUT ==========
function logout() {
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('userType');
    window.location.href = '/models/Auth/Login.html';
}

// ========== UTILITY FUNCTIONS ==========
export function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(amount);
}

export function showLoading(message = 'Đang tải...') {
    // Implementation for showing loading indicator
    console.log(message);
}

export function hideLoading() {
    // Implementation for hiding loading indicator
    console.log('Loading complete');
}

export function showError(message) {
    alert(message);
}

export function showSuccess(message) {
    alert(message);
}

// Expose functions to global scope for backward compatibility
window.toggleSidebar = toggleSidebar;
window.setActivePage = setActivePage;
window.setPageTitle = setPageTitle;
window.formatCurrency = formatCurrency;
