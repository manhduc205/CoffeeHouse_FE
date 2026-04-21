/**
 * MasterLayout.js - Navigation and Module Loading
 * Handles switching between different admin modules
 */

// ========== MODULE MAPPING ==========
const MODULES = {
    'categories': {
        path: './Categories/Categories.html',
        title: 'DANH MỤC'
    },
    'products': {
        path: './Products/Products.html',
        title: 'SẢN PHẨM'
    },
    'customers': {
        path: './Customers/Customers.html',
        title: 'KHÁCH HÀNG'
    },
    'employees': {
        path: './Employees/Employees.html',
        title: 'NHÂN VIÊN'
    },
    'orders': {
        path: './Orders/Orders.html',
        title: 'ĐƠN HÀNG'
    },
    'ingredients': {
        path: './Ingredients/Ingredients.html',
        title: 'NGUYÊN LIỆU'
    },
    'recipe': {
        path: './Recipe/Recipe.html',
        title: 'CÔNG THỨC'
    },
    'inventory-imports': {
        path: './InventoryImports/InventoryImports.html',
        title: 'NHẬP KHO'
    },
    'inventory-check': {
        path: './InventoryCheck/InventoryCheck.html',
        title: 'KIỂM KHO'
    },
    'vouchers': {
        path: './Vouchers/Vouchers.html',
        title: 'KHUYẾN MÃI'
    },
    'reports': {
        path: './Reports/Reports.html',
        title: 'BÁO CÁO THU CHI'
    },
    'product-reports': {
        path: './ProductReports/product_report.html',
        title: 'PHÂN TÍCH SẢN PHẨM'
    },
    'inventory-check-month': {
        path: './InventoryCheckMonth/InventoryCheckMonth.html',
        title: 'BÁO CÁO THẤT THOÁT'
    }
};

// ========== STATE ==========
let currentModule = null;
const MODULE_QUERY_KEY = 'module';
const LAST_ADMIN_MODULE_KEY = 'adminCurrentModule';

// ========== AUTHENTICATION CHECK ==========
function checkAuthentication() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');
    
    // Nếu không có token hoặc không phải admin, chuyển về trang login
    if (!token || userType !== 'admin') {
        console.warn('⚠️ Không có quyền truy cập trang Admin. Đang chuyển hướng về trang đăng nhập...');
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('userType');
        window.location.href = '../Auth/Login.html';
        return false;
    }
    
    console.log('✅ Xác thực Admin thành công');
    return true;
}

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    if (!checkAuthentication()) return;
    initializeMenuListeners();

    // Restore current module from URL/query or session, fallback to Categories.
    const initialModule = getInitialModule();
    loadModule(initialModule);
    updateActiveMenu(initialModule);
});

function getInitialModule() {
    const urlParams = new URLSearchParams(window.location.search);
    const moduleFromUrl = urlParams.get(MODULE_QUERY_KEY);
    if (moduleFromUrl && MODULES[moduleFromUrl]) {
        return moduleFromUrl;
    }

    const moduleFromSession = sessionStorage.getItem(LAST_ADMIN_MODULE_KEY);
    if (moduleFromSession && MODULES[moduleFromSession]) {
        return moduleFromSession;
    }

    return 'categories';
}

function persistCurrentModule(moduleName) {
    if (!MODULES[moduleName]) return;

    sessionStorage.setItem(LAST_ADMIN_MODULE_KEY, moduleName);

    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set(MODULE_QUERY_KEY, moduleName);
    const nextUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
    window.history.replaceState({ module: moduleName }, '', nextUrl);
}

// ========== MENU EVENT LISTENERS ==========
function initializeMenuListeners() {
    const submenuItems = document.querySelectorAll('.submenu-item');
    const groupToggles = document.querySelectorAll('.group-toggle');

    submenuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const module = item.getAttribute('data-module');
            if (module && MODULES[module]) {
                loadModule(module);
                updateActiveMenu(module);
            }
        });
    });

    groupToggles.forEach(toggle => {
        toggle.addEventListener('click', () => {
            const parentGroup = toggle.closest('.menu-group');
            if (!parentGroup) return;

            const isOpen = parentGroup.classList.contains('open');
            document.querySelectorAll('.menu-group').forEach(group => group.classList.remove('open'));

            if (!isOpen) {
                parentGroup.classList.add('open');
            }
        });
    });

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Logout
    document.querySelector('.logout-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        handleLogout();
    });
}

// ========== MODULE LOADING ==========
async function loadModule(moduleName) {
    if (!MODULES[moduleName]) {
        console.error(`Module ${moduleName} not found`);
        return;
    }

    try {
        const module = MODULES[moduleName];
        const container = document.getElementById('moduleContainer');

        // Update page title
        document.getElementById('pageTitle').textContent = module.title;

        // Create iframe to load module
        const iframe = document.createElement('iframe');
        iframe.src = module.path;
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        iframe.style.borderRadius = '8px';
        iframe.title = module.title;

        // Clear previous content
        container.innerHTML = '';
        container.appendChild(iframe);

        currentModule = moduleName;
        persistCurrentModule(moduleName);

        // Log for debugging
        console.log(`✅ Loaded module: ${moduleName}`);
    } catch (error) {
        console.error(`Error loading module ${moduleName}:`, error);
        document.getElementById('moduleContainer').innerHTML = `
            <div style="padding: 40px; text-align: center; color: #999;">
                <h3>❌ Lỗi khi tải module</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// ========== UPDATE ACTIVE MENU ==========
function updateActiveMenu(moduleName) {
    // Remove active class from all items
    document.querySelectorAll('.submenu-item').forEach(item => {
        item.classList.remove('active');
    });

    // Add active class to selected item
    const activeItem = document.querySelector(`.submenu-item[data-module="${moduleName}"]`);
    if (activeItem) {
        activeItem.classList.add('active');

        const parentGroup = activeItem.closest('.menu-group');
        if (parentGroup) {
            document.querySelectorAll('.menu-group').forEach(group => group.classList.remove('open'));
            parentGroup.classList.add('open');
        }
    }
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== LOGOUT HANDLER ==========
function handleLogout() {
    if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
        // Xóa tất cả dữ liệu liên quan đến authentication
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('userType');
        
        // Xóa thêm các key khác nếu có
        localStorage.removeItem('rememberedUsername');
        sessionStorage.removeItem(LAST_ADMIN_MODULE_KEY);
        
        // Log để debug
        console.log('🚪 Đăng xuất thành công. Đã xóa JWT và thông tin user.');
        
        // Chuyển hướng về trang đăng nhập
        window.location.href = '../Auth/Login.html';
    }
}

// ========== UTILITY FUNCTIONS ==========
function getCurrentModule() {
    return currentModule;
}

// Allow loading modules from other scripts
window.AdminDashboard = {
    loadModule: loadModule,
    getCurrentModule: getCurrentModule,
    MODULES: MODULES
};
