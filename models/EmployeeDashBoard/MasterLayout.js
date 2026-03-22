/**
 * MasterLayout.js - Employee Dashboard Navigation and Layout Control
 * Handles module loading, sidebar navigation, and user profile
 */

// ========== CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const MODULE_PATHS = {
    pos: './Pages/POS.html',
    orders: './Pages/Orders.html'
};

const MODULE_TITLES = {
    pos: 'BÁN HÀNG (POS)',
    orders: 'ĐƠN HÀNG'
};

// ========== STATE ==========
let currentModule = 'pos';

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    checkAuthToken();
    initializeEventListeners();
    loadUserProfile();
    loadModule('pos');
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = localStorage.getItem('authToken');
    const userType = localStorage.getItem('userType');

    if (!token || userType !== 'employee') {
        window.location.href = '../Auth/Login.html';
        return;
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Sidebar menu items
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const module = item.dataset.module;
            loadModule(module);
        });
    });

    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }

    // Logout links
    const logoutLinks = document.querySelectorAll('.logout-link, .logout-item');
    logoutLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    });

    // User profile dropdown
    const userProfile = document.querySelector('.user-profile');
    if (userProfile) {
        userProfile.addEventListener('click', toggleUserDropdown);
    }
}

// ========== MODULE LOADING ==========
function loadModule(moduleName) {
    if (!MODULE_PATHS[moduleName]) return;

    // Update active menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-module="${moduleName}"]`)?.classList.add('active');

    // Update page title
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) {
        pageTitle.textContent = MODULE_TITLES[moduleName] || moduleName;
    }

    // Load module
    const moduleContainer = document.getElementById('moduleContainer');
    if (moduleContainer) {
        const iframe = document.createElement('iframe');
        iframe.src = MODULE_PATHS[moduleName];
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        iframe.style.borderRadius = '8px';

        moduleContainer.innerHTML = '';
        moduleContainer.appendChild(iframe);
    }

    currentModule = moduleName;
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
    }
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : {};

        // Set user initial
        const userName = user.fullname || user.username || 'Employee';
        const userInitial = userName.charAt(0).toUpperCase();

        document.getElementById('userInitial').textContent = userInitial;
        document.getElementById('userName').textContent = userName;
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// ========== USER DROPDOWN TOGGLE ==========
function toggleUserDropdown(e) {
    e.stopPropagation();
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    }
}

// Close dropdown when clicking outside
document.addEventListener('click', () => {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) {
        dropdown.style.display = 'none';
    }
});

// ========== LOGOUT ==========
function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    window.location.href = '../Auth/Login.html';
}
