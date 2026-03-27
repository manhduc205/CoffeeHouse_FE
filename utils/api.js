import { BASE_URL } from './config.js';

/**
 * Hàm gọi API không đính kèm JWT (Dùng cho Public endpoints: Login, Đăng ký, etc.)
 * @param {string} endpoint - API endpoint (ví dụ: '/auth/login')
 * @param {object} options - Cấu hình fetch bổ sung (method, body, headers...)
 */
export async function fetchWithoutAuth(endpoint, options = {}) {
    try {
        const url = `${BASE_URL}${endpoint}`;

        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || `HTTP error! status: ${response.status}`);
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
        const token = localStorage.getItem('authToken');
        const url = `${BASE_URL}${endpoint}`;

        const defaultHeaders = {
            'Content-Type': 'application/json',
        };

        if (token) {
            defaultHeaders['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...options.headers,
            },
        });

        if (response.status === 401) {
            console.error('Unauthorized - Token expired or invalid');
            localStorage.removeItem('authToken');
            localStorage.removeItem('user');
            window.location.href = '/models/Auth/Login.html';
            throw new Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || `HTTP error! status: ${response.status}`);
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
