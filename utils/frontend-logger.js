(function () {
    if (typeof window === 'undefined' || window.__frontendFunctionLoggerInstalled) return;

    window.__frontendFunctionLoggerInstalled = true;

    const LOG_PREFIX = '[FE Function Log]';
    const originalAddEventListener = EventTarget.prototype.addEventListener;
    const originalRemoveEventListener = EventTarget.prototype.removeEventListener;
    const listenerMap = new WeakMap();

    function getElementLabel(target) {
        if (!target || target === window) return 'window';
        if (target === document) return 'document';
        if (!(target instanceof Element)) return String(target);

        const tag = target.tagName.toLowerCase();
        const id = target.id ? `#${target.id}` : '';
        const classes = target.className && typeof target.className === 'string'
            ? `.${target.className.trim().split(/\s+/).filter(Boolean).join('.')}`
            : '';
        const text = (target.innerText || target.value || target.getAttribute('aria-label') || target.title || '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 80);

        return `${tag}${id}${classes}${text ? ` "${text}"` : ''}`;
    }

    function getFunctionName(listener) {
        if (typeof listener === 'function') return listener.name || '(anonymous callback)';
        if (listener && typeof listener.handleEvent === 'function') return listener.handleEvent.name || 'handleEvent';
        return '(unknown listener)';
    }

    function logFunctionCall(type, listener, event) {
        const target = event?.currentTarget || event?.target;
        console.log(`${LOG_PREFIX} ${type} -> ${getFunctionName(listener)}`, {
            event: event?.type,
            element: getElementLabel(target),
            page: window.location.pathname,
            listener,
        });
    }

    EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (!listener || listener.__feLoggerWrapped) {
            return originalAddEventListener.call(this, type, listener, options);
        }

        let wrapped;
        if (typeof listener === 'function') {
            wrapped = function (...args) {
                logFunctionCall(type, listener, args[0]);
                return listener.apply(this, args);
            };
        } else if (listener && typeof listener.handleEvent === 'function') {
            wrapped = {
                handleEvent(event) {
                    logFunctionCall(type, listener, event);
                    return listener.handleEvent.call(listener, event);
                },
            };
        } else {
            return originalAddEventListener.call(this, type, listener, options);
        }

        wrapped.__feLoggerWrapped = true;
        let targetListeners = listenerMap.get(this);
        if (!targetListeners) {
            targetListeners = new WeakMap();
            listenerMap.set(this, targetListeners);
        }
        targetListeners.set(listener, wrapped);

        return originalAddEventListener.call(this, type, wrapped, options);
    };

    EventTarget.prototype.removeEventListener = function (type, listener, options) {
        const wrapped = listenerMap.get(this)?.get(listener) || listener;
        return originalRemoveEventListener.call(this, type, wrapped, options);
    };

    document.addEventListener('click', function (event) {
        const clickable = event.target?.closest?.('button, a, input, select, textarea, [onclick], [role="button"], .btn, .icon-btn, .action-btn');
        if (!clickable) return;

        const inlineHandler = clickable.getAttribute?.('onclick');
        console.log(`${LOG_PREFIX} click`, {
            element: getElementLabel(clickable),
            inlineOnclick: inlineHandler || null,
            page: window.location.pathname,
        });
    }, true);

    console.log(`${LOG_PREFIX} installed`, window.location.pathname);
})();

