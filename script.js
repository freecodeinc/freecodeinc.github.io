const root = document.documentElement;
const themeKey = 'freecode-theme';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Reserve the correct navigation layout before the first mobile paint.
root.classList.add('js');
if (!reducedMotion.matches) root.classList.add('preparing-headings');

// Restore the preference before the first paint. Storage can be blocked in private browsing.
try {
    if (localStorage.getItem(themeKey) === 'dark') root.dataset.theme = 'dark';
} catch {
    // Keep the light default.
}

document.addEventListener('DOMContentLoaded', () => {
    const theme = document.querySelector('.theme-toggle');
    const menu = document.querySelector('.menu-toggle');
    const navigation = document.getElementById('navigation');
    const desktop = window.matchMedia('(min-width: 48rem)');

    function syncTheme() {
        const dark = root.dataset.theme === 'dark';
        theme.setAttribute('aria-pressed', String(dark));
        theme.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }

    syncTheme();
    theme.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        syncTheme();
        try {
            localStorage.setItem(themeKey, root.dataset.theme);
        } catch {
            // The toggle still works on this page.
        }
    });

    const isOpen = () => menu.getAttribute('aria-expanded') === 'true';

    function closeMenu() {
        if (navigation.contains(document.activeElement)) menu.focus();
        menu.setAttribute('aria-expanded', 'false');
    }

    menu.addEventListener('click', () => {
        menu.setAttribute('aria-expanded', String(!isOpen()));
    });

    document.addEventListener('keydown', event => {
        if (isOpen() && event.key === 'Escape') {
            closeMenu();
            menu.focus();
        }
    });

    function dismissOutside(event) {
        if (isOpen() && !menu.contains(event.target) && !navigation.contains(event.target)) {
            closeMenu();
        }
    }

    document.addEventListener('click', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    navigation.addEventListener('click', event => {
        if (!event.defaultPrevented && isOpen() && event.target.closest('a')) closeMenu();
    });
    desktop.addEventListener('change', closeMenu);

    root.classList.remove('preparing-headings');
    initHeadings();
    initClassTooltip();
    initNavIndicator(closeMenu);
});

function initHeadings() {
    if (reducedMotion.matches) return;

    const headings = document.querySelectorAll('main h1, .story h2, .highlight-grid h2');
    const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
                observer.unobserve(entry.target);
                type(entry.target);
            }
        }
    }, { threshold: 0.3 });

    function type(heading) {
        if (reducedMotion.matches) return;
        const text = heading.innerText;
        const copy = document.createElement('span');
        copy.className = 'type-copy';
        copy.setAttribute('aria-hidden', 'true');
        const prefix = document.createElement('span');
        copy.append(prefix);
        heading.append(copy);

        let length = 0;
        function step() {
            if (reducedMotion.matches || length === text.length) {
                finish(heading);
                return;
            }
            length++;
            prefix.textContent = text.slice(0, length);
            copy.dataset.remaining = text.slice(length);

            // Move the caret with a transform, without advancing any layout boxes.
            const origin = copy.getBoundingClientRect();
            const line = Array.from(prefix.getClientRects()).at(-1);
            if (line) {
                const x = line.right - origin.left;
                const y = line.top + line.height / 2 - origin.top;
                copy.style.setProperty('--caret', `translate(${x}px, ${y}px)`);
            }
            setTimeout(step, length === text.length ? 200 : 38);
        }
        step();
    }

    function finish(heading) {
        const source = heading.querySelector('.type-source');
        if (source) heading.replaceChildren(...source.childNodes);
        heading.classList.remove('typing');
    }

    for (const heading of headings) {
        // Keep the full, accessible heading in flow even before it enters the viewport.
        const source = document.createElement('span');
        source.className = 'type-source';
        source.append(...heading.childNodes);
        heading.append(source);
        heading.classList.add('typing');
        if (heading.matches('h1') || !observer) type(heading);
        else observer.observe(heading);
    }

    reducedMotion.addEventListener('change', () => {
        if (observer) observer.disconnect();
        headings.forEach(finish);
    }, { once: true });
}

function initClassTooltip() {
    const button = document.querySelector('.join-class');
    if (!button) return;
    const tooltip = document.getElementById(button.getAttribute('aria-describedby'));
    const header = document.querySelector('.site-header');
    tooltip.dataset.managed = '';

    function place() {
        const rect = button.getBoundingClientRect();
        const padding = 12;
        const above = rect.top - tooltip.offsetHeight - padding;
        const below = rect.bottom + padding;
        const minY = header.getBoundingClientRect().bottom + padding;
        const maxX = root.clientWidth - tooltip.offsetWidth - padding;
        const maxY = root.clientHeight - tooltip.offsetHeight - padding;
        const stacked = button.parentElement.offsetHeight > button.offsetHeight;
        const useAbove = (stacked || below > maxY) && above >= minY;
        tooltip.style.left = Math.max(padding, Math.min(rect.left, maxX)) + 'px';
        tooltip.style.top = Math.max(minY, Math.min(useAbove ? above : below, maxY)) + 'px';
    }

    function show() {
        place();
        tooltip.classList.add('is-visible');
    }

    function hide() {
        tooltip.classList.remove('is-visible');
    }

    function contains(node) {
        return button.contains(node) || tooltip.contains(node);
    }

    button.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') show();
    });
    button.addEventListener('focus', () => {
        if (button.matches(':focus-visible')) show();
    });
    button.addEventListener('click', show);
    button.addEventListener('blur', hide);
    for (const element of [button, tooltip]) {
        element.addEventListener('pointerleave', event => {
            if (event.pointerType !== 'touch' && !contains(event.relatedTarget)
                && !button.matches(':focus-visible')) hide();
        });
    }
    document.addEventListener('pointerdown', event => {
        if (!contains(event.target)) hide();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide();
    });
    function reposition() {
        if (!tooltip.classList.contains('is-visible')) return;
        const rect = button.getBoundingClientRect();
        if (rect.bottom <= header.offsetHeight || rect.top >= root.clientHeight) hide();
        else place();
    }
    window.addEventListener('scroll', reposition, { passive: true });
    window.addEventListener('resize', reposition);
}

function initNavIndicator(closeMenu) {
    const links = document.querySelector('.nav-links');
    const current = links.querySelector('[aria-current="page"]');
    const indicator = document.createElement('span');
    indicator.className = 'nav-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    links.append(indicator);
    links.classList.add('has-indicator');
    let target = current;
    let slide;

    function position() {
        const parent = links.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        indicator.style.transform = `translate(${rect.left - parent.left}px, ${rect.top - parent.top}px)`;
        indicator.style.width = rect.width + 'px';
        indicator.style.height = rect.height + 'px';
    }

    position();
    const observer = new ResizeObserver(position);
    observer.observe(links);
    links.querySelectorAll('a').forEach(link => observer.observe(link));

    links.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
            event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches ||
            !indicator.animate || !indicator.offsetWidth) return;

        // Animate on the outgoing page so both the desktop bar and open drawer can slide.
        const style = getComputedStyle(indicator);
        const from = { transform: style.transform, width: style.width };
        slide?.cancel();
        if (link === current) return;
        event.preventDefault();
        target = link;
        position();
        slide = indicator.animate([from, {
            transform: indicator.style.transform,
            width: indicator.style.width
        }], { duration: 270, easing: 'ease-in-out' });
        slide.onfinish = () => window.location.assign(link.href);
    });

    // History navigation may restore the outgoing document with its last visual state.
    window.addEventListener('pageshow', event => {
        if (!event.persisted) return;
        closeMenu();
        target = current;
        position();
    });
}
