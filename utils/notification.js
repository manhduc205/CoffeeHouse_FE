let toastContainer = null;

function getToastContainer() {
    if (toastContainer && document.body.contains(toastContainer)) {
        return toastContainer;
    }

    toastContainer = document.createElement('div');
    toastContainer.id = 'global-toast-container';
    toastContainer.style.position = 'fixed';
    toastContainer.style.top = '20px';
    toastContainer.style.right = '20px';
    toastContainer.style.display = 'flex';
    toastContainer.style.flexDirection = 'column';
    toastContainer.style.gap = '10px';
    toastContainer.style.zIndex = '99999';
    toastContainer.style.maxWidth = '360px';
    toastContainer.style.width = 'calc(100% - 24px)';
    toastContainer.style.pointerEvents = 'none';

    document.body.appendChild(toastContainer);
    return toastContainer;
}

function resolveMessage(payload, fallbackMessage = 'Có lỗi xảy ra. Vui lòng thử lại!') {
    if (!payload) return fallbackMessage;

    if (typeof payload === 'string') return payload;
    if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;
    if (payload.data && typeof payload.data.message === 'string' && payload.data.message.trim()) {
        return payload.data.message;
    }
    if (payload.error && typeof payload.error.message === 'string' && payload.error.message.trim()) {
        return payload.error.message;
    }

    return fallbackMessage;
}

function resolveStatus(payload, fallbackStatus = 500) {
    if (!payload) return fallbackStatus;

    const rawStatus = payload.status ?? payload.statusCode ?? payload.code ?? payload.data?.status ?? payload.data?.code;
    const parsedStatus = Number(rawStatus);

    if (Number.isInteger(parsedStatus) && parsedStatus > 0) {
        return parsedStatus;
    }

    return fallbackStatus;
}

function getToastTheme(status) {
    const statusGroup = Math.floor(status / 100);

    if (statusGroup === 2) {
        return {
            background: '#e8f8ee',
            border: '#1f8f4a',
            color: '#145c31'
        };
    }

    if (statusGroup === 4 || statusGroup === 5) {
        return {
            background: '#ffeceb',
            border: '#d93025',
            color: '#8f1912'
        };
    }

    return {
        background: '#f2f4f7',
        border: '#667085',
        color: '#344054'
    };
}

function showToast({ message, status = 500, duration = 3000 }) {
    const container = getToastContainer();
    const theme = getToastTheme(status);

    const toast = document.createElement('div');
    toast.style.pointerEvents = 'auto';
    toast.style.padding = '12px 14px';
    toast.style.borderRadius = '10px';
    toast.style.borderLeft = `4px solid ${theme.border}`;
    toast.style.background = theme.background;
    toast.style.color = theme.color;
    toast.style.boxShadow = '0 10px 24px rgba(16, 24, 40, 0.16)';
    toast.style.fontSize = '14px';
    toast.style.lineHeight = '1.45';
    toast.style.fontWeight = '600';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    toast.textContent = message;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';

        setTimeout(() => {
            if (toast.parentElement) {
                toast.parentElement.removeChild(toast);
            }
        }, 200);
    }, duration);
}

export function notifyFromApi(payload, fallbackMessage, options = {}) {
    const status = resolveStatus(payload, options.fallbackStatus ?? 500);
    const message = resolveMessage(payload, fallbackMessage);
    showToast({ message, status, duration: options.duration ?? 3000 });
}

export function notifyMessage(message, status = 500, options = {}) {
    showToast({ message, status, duration: options.duration ?? 3000 });
}

export function showNotification(payload, hint = 200, fallbackMessage = 'Có lỗi xảy ra. Vui lòng thử lại!') {
    const status = resolveStatus(payload, typeof hint === 'number' ? hint : 200);
    const normalizedHint = typeof hint === 'string' ? hint.toLowerCase() : '';
    const finalStatus = normalizedHint === 'error' ? 500 : normalizedHint === 'success' || normalizedHint === 'info' ? 200 : status;
    const message = resolveMessage(payload, fallbackMessage);
    showToast({ message, status: finalStatus, duration: 3000 });
}

if (typeof window !== 'undefined') {
    window.showNotification = showNotification;
}
