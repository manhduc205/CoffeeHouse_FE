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
