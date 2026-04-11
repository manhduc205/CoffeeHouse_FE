import { BASE_URL } from './config.js';

function createApiError(response, data) {
    const status = response?.status;
    const message = data?.message || `HTTP error! status: ${status}`;
    const error = new Error(message);
    error.status = status;
    error.data = data;
    return error;
}

/**
 * Hàm gọi API không đính kèm JWT (Dùng cho Public endpoints: Login, Đăng ký, etc.)
 * @param {string} endpoint - API endpoint (ví dụ: '/auth/login')
 * @param {object} options - Cấu hình fetch bổ sung (method, body, headers...)
 */
export async function fetchWithoutAuth(endpoint, options = {}) {
    try {
        const url = `${BASE_URL}${endpoint}`;
        console.log(`[API Request - No Auth] ${options.method || 'GET'} ${url}`, options.body ? JSON.parse(options.body) : '');

        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        });

        const data = await response.json();
        console.log(`[API Response] ${options.method || 'GET'} ${url}`, data);

        if (!response.ok) {
            throw createApiError(response, data);
        }

        return data;
    } catch (error) {
        console.error(`Error calling ${endpoint}:`, error);
        throw error;
    }
}

/**
 * Hàm gọi API có đính kèm JWT (Dùng cho Protected endpoints)
 * @param {string} endpoint - API endpoint (ví dụ: '/cart-items/myCart')
 * @param {object} options - Cấu hình fetch bổ sung (method, body, headers...)
 */
export async function fetchWithAuth(endpoint, options = {}) {
    try {
        const token = sessionStorage.getItem('authToken')
            || sessionStorage.getItem('token')
            || localStorage.getItem('authToken')
            || localStorage.getItem('token');
        const url = `${BASE_URL}${endpoint}`;

        const defaultHeaders = {
            'Content-Type': 'application/json',
        };

        if (token) {
            defaultHeaders['Authorization'] = `Bearer ${token}`;
        }
        
        console.log(`[API Request - Auth] ${options.method || 'GET'} ${url}`, options.body ? JSON.parse(options.body) : '');

        const response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...options.headers,
            },
        });


        if (response.status === 401) {
            console.error('Unauthorized - Token expired or invalid');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('token');
            localStorage.removeItem('authToken');
            localStorage.removeItem('token');
            sessionStorage.removeItem('user');
            window.location.href = '/models/Auth/Login.html';
            const unauthorizedError = new Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
            unauthorizedError.status = 401;
            throw unauthorizedError;
        }

        const data = await response.json();
        console.log(`[API Response] ${options.method || 'GET'} ${url}`, data);

        if (!response.ok) {
            throw createApiError(response, data);
        }

        return data;
    } catch (error) {
        console.error(`Error calling ${endpoint} (Auth):`, error);
        throw error;
    }
}

export async function loginApi(credentials) {
    return fetchWithoutAuth('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
    });
}

/**
 * API riêng cho Product multipart/form-data.
 * Không dùng JSON.parse(body) và không ép Content-Type để browser tự gắn boundary.
 */
export async function fetchProductWithAuthFormData(endpoint, formData, options = {}) {
    try {
        const token = sessionStorage.getItem('authToken')
            || sessionStorage.getItem('token')
            || localStorage.getItem('authToken')
            || localStorage.getItem('token');
        const url = `${BASE_URL}${endpoint}`;

        const headers = {
            ...options.headers,
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        console.log(`[API Request - Product FormData] ${options.method || 'POST'} ${url}`, '[FormData]');

        const response = await fetch(url, {
            ...options,
            body: formData,
            headers,
        });

        if (response.status === 401) {
            console.error('Unauthorized - Token expired or invalid');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('token');
            localStorage.removeItem('authToken');
            localStorage.removeItem('token');
            sessionStorage.removeItem('user');
            window.location.href = '/models/Auth/Login.html';
            const unauthorizedError = new Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
            unauthorizedError.status = 401;
            throw unauthorizedError;
        }

        const data = await response.json();
        console.log(`[API Response] ${options.method || 'POST'} ${url}`, data);

        if (!response.ok) {
            throw createApiError(response, data);
        }

        return data;
    } catch (error) {
        console.error(`Error calling ${endpoint} (Product FormData):`, error);
        throw error;
    }
}

if (typeof window !== 'undefined') {
    window.fetchWithAuth = fetchWithAuth;
    window.fetchWithoutAuth = fetchWithoutAuth;
    window.fetchProductWithAuthFormData = fetchProductWithAuthFormData;
}
