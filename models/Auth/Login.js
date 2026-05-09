import { loginApi, fetchWithAuth } from '../../utils/api.js';

const ROUTES = {
    customer: '../UserDashBoard/index.html',
    employee: '../EmployeeDashBoard/MasterLayout.html?page=staff_order',
    barista: '../BaristaDashBoard/BaristaDashLayout.html',
    shipper: '../ShipperDashBoard/ShipperLayout.html',
    admin: '../AdminDashBoard/AdminLayout.html'
};

const ROLE_MAP = {
    ADMIN: 'admin',
    STAFF: 'employee',
    BARISTA: 'barista',
    SHIPPER: 'shipper',
    USER: 'customer'
};

const elements = {
    form: document.getElementById('loginForm'),
    username: document.getElementById('username'),
    password: document.getElementById('password'),
    togglePassword: document.getElementById('togglePassword'),
    loginBtn: document.getElementById('loginBtn'),
    registerBtn: document.getElementById('registerBtn')
};

document.addEventListener('DOMContentLoaded', initLoginPage);

function initLoginPage() {
    bindEvents();
    redirectIfAuthenticated();
}

function bindEvents() {
    elements.togglePassword?.addEventListener('click', togglePasswordVisibility);
    elements.loginBtn?.addEventListener('click', handleLogin);
    elements.registerBtn?.addEventListener('click', goToSignup);
    elements.form?.addEventListener('submit', submitLoginForm);
    elements.form?.addEventListener('keypress', submitLoginOnEnter);
}

function submitLoginForm(event) {
    event.preventDefault();
    handleLogin();
}

function submitLoginOnEnter(event) {
    if (event.key !== 'Enter') return;

    event.preventDefault();
    handleLogin();
}

function togglePasswordVisibility() {
    const isHidden = elements.password.type === 'password';
    elements.password.type = isHidden ? 'text' : 'password';

    const icon = elements.togglePassword.querySelector('i');
    icon?.classList.toggle('fa-eye', !isHidden);
    icon?.classList.toggle('fa-eye-slash', isHidden);
}

async function handleLogin() {
    if (!isValidLoginForm()) return;

    setLoginLoading(true);

    try {
        const token = await authenticate();
        const decodedToken = decodeJwt(token);
        const userType = getUserType(decodedToken.authorities);
        const user = await buildUserSession(decodedToken, userType, token);

        saveSession(token, user, userType);
        showAlert('Đăng nhập thành công! Đang chuyển hướng...', 'success');
        redirectAfterDelay(userType);
    } catch (error) {
        console.error('Login error:', error);
        showAlert(error.message || 'Đăng nhập thất bại. Vui lòng thử lại.', 'error');
        setLoginLoading(false);
    }
}

function isValidLoginForm() {
    if (!elements.username.value.trim()) {
        showAlert('Vui lòng nhập tên đăng nhập', 'error');
        elements.username.focus();
        return false;
    }

    if (!elements.password.value) {
        showAlert('Vui lòng nhập mật khẩu', 'error');
        elements.password.focus();
        return false;
    }

    return true;
}

async function authenticate() {
    const response = await loginApi({
        username: elements.username.value.trim(),
        password: elements.password.value
    });

    if (!response?.success || !response.data) {
        throw new Error(response?.message || 'Đăng nhập thất bại.');
    }

    return response.data;
}

function decodeJwt(token) {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
        atob(payload)
            .split('')
            .map(char => `%${(`00${char.charCodeAt(0).toString(16)}`).slice(-2)}`)
            .join('')
    );

    return JSON.parse(json);
}

function getUserType(authorities = []) {
    const role = authorities.find(authority => ROLE_MAP[authority]);
    return ROLE_MAP[role] || 'customer';
}

async function buildUserSession(decodedToken, userType, token) {
    const fallbackUser = {
        id: decodedToken.id,
        username: decodedToken.sub,
        role: userType
    };

    try {
        const response = await fetchWithAuth('/users/me', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });
        const profile = response?.success ? response.data : response?.data || response;
        return profile && typeof profile === 'object'
            ? { ...fallbackUser, ...profile, role: userType }
            : fallbackUser;
    } catch (error) {
        console.warn('Không thể lấy thông tin /users/me, dùng dữ liệu từ token.', error);
        return fallbackUser;
    }
}

function saveSession(token, user, userType) {
    sessionStorage.setItem('authToken', token);
    sessionStorage.setItem('user', JSON.stringify(user));
    sessionStorage.setItem('userType', userType);
}

function setLoginLoading(isLoading) {
    document.querySelectorAll('.btn-login').forEach(button => {
        button.disabled = isLoading;
        button.classList.toggle('loading', isLoading);
    });
}

function redirectIfAuthenticated() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');

    if (token && userType) {
        redirectAfterDelay(userType);
    }
}

function redirectAfterDelay(userType) {
    setTimeout(() => redirectToUserPage(userType), 500);
}

function redirectToUserPage(userType) {
    window.location.href = ROUTES[userType] || ROUTES.customer;
}

function goToSignup(event) {
    event.preventDefault();
    window.location.href = './Signup.html';
}

function showAlert(message, type = 'info') {
    document.querySelectorAll('.alert').forEach(alert => alert.remove());

    const alert = document.createElement('div');
    alert.className = `alert alert-${type} show`;
    alert.setAttribute('role', 'alert');
    alert.textContent = message;

    elements.form?.parentNode.insertBefore(alert, elements.form);

    if (type === 'success') {
        setTimeout(() => alert.remove(), 3000);
    }
}

function logout() {
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('userType');
    window.location.href = './Login.html';
}

window.logout = logout;
