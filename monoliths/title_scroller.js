import { MONOLITH_CATALOG } from './monolith_registry.js';

/**
 * Mounts a compact, zero-clutter 8-Bit Monoliths Dropdown Options Scroller
 * inside the existing Dark Forest Title Card (.monolith-actions-row) without
 * altering the Title Card layout or artwork.
 */
export function mountMonolithDropdown({ containerSelector, exportsBasePath }) {
    const row = document.querySelector(containerSelector);
    const activeCatalog = Array.isArray(MONOLITH_CATALOG)
        ? MONOLITH_CATALOG.filter(item => !item.rosterHidden && !item.sunset && item.status !== 'SUNSET')
        : [];
    const sunsetCount = Array.isArray(MONOLITH_CATALOG)
        ? MONOLITH_CATALOG.filter(item => item.sunset || item.status === 'SUNSET').length
        : 0;
    if (!row) return;

    if (activeCatalog.length === 0) {
        const lockedBtn = document.createElement('button');
        lockedBtn.id = 'btn-monolith-scroller';
        lockedBtn.type = 'button';
        lockedBtn.disabled = true;
        lockedBtn.className = 'monolith-stone-btn secondary';
        lockedBtn.style.opacity = '0.52';
        lockedBtn.style.cursor = 'not-allowed';
        lockedBtn.title = 'All non-Beta standalone games are sunset during the July Beta Push.';
        lockedBtn.textContent = `🔒 LEGACY GAMES SUNSET (${sunsetCount} LOCKED)`;
        row.appendChild(lockedBtn);
        return;
    }

    const rosterCatalog = activeCatalog;

    if (!document.getElementById('df-monolith-dropdown-styles')) {
        const style = document.createElement('style');
        style.id = 'df-monolith-dropdown-styles';
        style.textContent = `
            .monolith-picker-wrap {
                position: relative;
                display: inline-flex;
                flex-direction: column;
                align-items: stretch;
            }
            .monolith-scroller-panel {
                position: absolute;
                bottom: calc(100% + 8px);
                left: 50%;
                transform: translateX(-50%);
                width: min(88vw, 310px);
                max-height: 185px;
                overflow-y: auto;
                background: rgba(6, 12, 16, 0.96);
                border: 2px solid #22d3ee;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.95), 0 0 18px rgba(34, 211, 238, 0.35);
                z-index: 40;
                padding: 4px;
                text-align: left;
                scrollbar-width: thin;
                scrollbar-color: #22d3ee #0a141a;
            }
            .monolith-scroller-header {
                font-family: 'Share Tech Mono', monospace;
                font-size: 10px;
                letter-spacing: 0.12em;
                color: #67e8f9;
                padding: 4px 8px 6px;
                border-bottom: 1px solid rgba(34, 211, 238, 0.3);
                text-transform: uppercase;
            }
            .monolith-scroller-option {
                display: block;
                width: 100%;
                padding: 8px 10px;
                margin-top: 4px;
                background: rgba(15, 29, 36, 0.85);
                border: 1px solid rgba(100, 116, 139, 0.55);
                color: #ecfeff;
                text-decoration: none;
                cursor: pointer;
                transition: background 0.14s, border-color 0.14s;
            }
            .monolith-scroller-option:hover,
            .monolith-scroller-option:focus {
                background: rgba(14, 116, 144, 0.72);
                border-color: #fbbf24;
                outline: none;
            }
            .monolith-scroller-title {
                display: block;
                font-family: 'Cinzel', Georgia, serif;
                font-size: 11.5px;
                font-weight: 700;
                color: #fde68a;
                letter-spacing: 0.06em;
            }
            .monolith-scroller-meta {
                display: block;
                font-family: 'Share Tech Mono', monospace;
                font-size: 10px;
                color: #94a3b8;
                margin-top: 2px;
            }
        `;
        document.head.appendChild(style);
    }

    const wrap = document.createElement('div');
    wrap.className = 'monolith-picker-wrap';

    const btn = document.createElement('button');
    btn.id = 'btn-monolith-scroller';
    btn.type = 'button';
    btn.className = 'monolith-stone-btn secondary';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = `🕹️ 8-BIT MONOLITHS (${rosterCatalog.length}) ▾`;

    const panel = document.createElement('div');
    panel.id = 'monolith-scroller-panel';
    panel.className = 'monolith-scroller-panel hidden';
    panel.setAttribute('role', 'listbox');

    const hdr = document.createElement('div');
    hdr.className = 'monolith-scroller-header';
    hdr.textContent = `Select 8-Bit Standalone (${rosterCatalog.length})`;
    panel.appendChild(hdr);

    const base = exportsBasePath.replace(/\/+$/, '');
    for (const item of rosterCatalog) {
        const opt = document.createElement('a');
        opt.className = 'monolith-scroller-option';
        opt.setAttribute('role', 'option');
        opt.href = `${base}/${item.exportFile}`;
        opt.innerHTML = `
            <span class="monolith-scroller-title">▶ ${item.shortTitle}</span>
            <span class="monolith-scroller-meta">${item.genre} · v${item.version}</span>
        `;
        panel.appendChild(opt);
    }

    const setOpen = (open) => {
        panel.classList.toggle('hidden', !open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setOpen(panel.classList.contains('hidden'));
    });

    document.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setOpen(false);
    });

    wrap.appendChild(panel);
    wrap.appendChild(btn);
    row.appendChild(wrap);
}
