/* ============================================================
   CALCVERSE – Premium Calculator & Conversion Suite
   script.js
   Complete Application Logic
   ============================================================ */

(function() {
    'use strict';

    // ============================================================
    // 1. STATE & CONFIGURATION
    // ============================================================
    const STATE = {
        theme: localStorage.getItem('calcverse-theme') || 'dark',
        history: JSON.parse(localStorage.getItem('calcverse-history') || '[]'),
        favorites: JSON.parse(localStorage.getItem('calcverse-favorites') || '[]'),
        notes: localStorage.getItem('calcverse-notes') || '',
        currentTool: null,
        activeModal: false
    };

    // ============================================================
    // 2. DOM REFERENCES (cached)
    // ============================================================
    const DOM = {};

    function cacheDOM() {
        DOM.navbar = document.getElementById('navbar');
        DOM.navToggle = document.getElementById('navToggle');
        DOM.navMenu = document.getElementById('navMenu');
        DOM.themeToggle = document.getElementById('themeToggle');
        DOM.searchToggle = document.getElementById('searchToggle');
        DOM.searchPanel = document.getElementById('searchPanel');
        DOM.searchInput = document.getElementById('globalSearchInput');
        DOM.searchClose = document.getElementById('searchClose');
        DOM.searchResults = document.getElementById('searchResults');
        DOM.modalOverlay = document.getElementById('modalOverlay');
        DOM.modalContainer = document.getElementById('modalContainer');
        DOM.modalTitle = document.getElementById('modalTitle');
        DOM.modalBody = document.getElementById('modalBody');
        DOM.modalClose = document.getElementById('modalClose');
        DOM.favBtn = document.getElementById('favBtn');
        DOM.calculatorsGrid = document.getElementById('calculatorsGrid');
        DOM.convertersGrid = document.getElementById('convertersGrid');
        DOM.formulaGrid = document.getElementById('formulaGrid');
        DOM.formulaSearch = document.getElementById('formulaSearch');
        DOM.formulaFilters = document.getElementById('formulaFilters');
        DOM.historyList = document.getElementById('historyList');
        DOM.favoritesList = document.getElementById('favoritesList');
        DOM.clearHistoryBtn = document.getElementById('clearHistoryBtn');
        DOM.exportHistoryBtn = document.getElementById('exportHistoryBtn');
        DOM.notesTextarea = document.getElementById('notesTextarea');
        DOM.exportNotesBtn = document.getElementById('exportNotesBtn');
        DOM.notesWordCount = document.getElementById('notesWordCount');
        DOM.toastContainer = document.getElementById('toastContainer');
    }

    // ============================================================
    // 3. UTILITY FUNCTIONS
    // ============================================================
    function $(sel, ctx) { return (ctx || document).querySelector(sel); }
    function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

    function debounce(fn, ms) {
        let timer;
        return function(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), ms);
        };
    }

    function formatNumber(n, decimals) {
        if (n === undefined || n === null || isNaN(n)) return '0';
        return Number(n).toLocaleString('en-US', {
            minimumFractionDigits: decimals || 0,
            maximumFractionDigits: decimals || 10
        });
    }

    function generateId() { return Date.now().toString(36) + Math.random().toString(36).substr(2, 5); }

    function getTimestamp() {
        const d = new Date();
        return d.toLocaleString();
    }

    function clamp(v, min, max) { return Math.min(Math.max(v, min), max); }

    // ============================================================
    // 4. TOAST NOTIFICATIONS
    // ============================================================
    function showToast(message, type) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
        toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> ${message}`;
        DOM.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ============================================================
    // 5. THEME MANAGEMENT
    // ============================================================
    function setTheme(theme) {
        STATE.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('calcverse-theme', theme);
    }

    function toggleTheme() {
        const next = STATE.theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        showToast(`Switched to ${next.charAt(0).toUpperCase() + next.slice(1)} Mode`, 'info');
    }

    // ============================================================
    // 6. NAVIGATION
    // ============================================================
    function initNavigation() {
        // Mobile toggle
        DOM.navToggle.addEventListener('click', () => {
            const expanded = DOM.navToggle.getAttribute('aria-expanded') === 'true' ? false : true;
            DOM.navToggle.setAttribute('aria-expanded', expanded);
            DOM.navMenu.classList.toggle('active');
        });

        // Close nav on link click (mobile)
        $$('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                DOM.navMenu.classList.remove('active');
                DOM.navToggle.setAttribute('aria-expanded', 'false');
            });
        });

        // Scroll effect
        window.addEventListener('scroll', () => {
            DOM.navbar.classList.toggle('scrolled', window.scrollY > 20);
        });

        // Active link tracking
        const sections = $$('section[id]');
        window.addEventListener('scroll', () => {
            let current = 'home';
            sections.forEach(sec => {
                const top = sec.offsetTop - 120;
                const bottom = top + sec.offsetHeight;
                if (window.scrollY >= top && window.scrollY < bottom) {
                    current = sec.id;
                }
            });
            $$('.nav-link').forEach(l => {
                l.classList.toggle('active', l.getAttribute('href') === '#' + current);
            });
        });
    }

    // ============================================================
    // 7. SEARCH
    // ============================================================
    let searchData = [];

    function buildSearchIndex() {
        searchData = [];
        // Calculators
        const calculators = getCalculatorList();
        calculators.forEach(t => {
            searchData.push({ ...t, type: 'calculator', icon: t.icon });
        });
        // Converters
        const converters = getConverterList();
        converters.forEach(t => {
            searchData.push({ ...t, type: 'converter', icon: t.icon });
        });
        // Formulas
        const formulas = getFormulaList();
        formulas.forEach(f => {
            searchData.push({
                name: f.name,
                description: f.description,
                category: f.category,
                type: 'formula',
                icon: '📐',
                id: 'formula-' + f.id
            });
        });
    }

    function performSearch(query) {
        if (!query || query.length < 1) {
            DOM.searchResults.classList.remove('active');
            return;
        }
        const q = query.toLowerCase();
        const results = searchData.filter(item =>
            item.name.toLowerCase().includes(q) ||
            (item.description && item.description.toLowerCase().includes(q)) ||
            (item.category && item.category.toLowerCase().includes(q))
        ).slice(0, 12);

        if (results.length === 0) {
            DOM.searchResults.innerHTML = '<p style="text-align:center;padding:20px;color:var(--muted)">No results found</p>';
            DOM.searchResults.classList.add('active');
            return;
        }

        DOM.searchResults.innerHTML = results.map(r => `
            <div class="search-result-item" data-tool="${r.id}" data-type="${r.type}">
                <span class="result-icon">${r.icon}</span>
                <div>
                    <div class="result-name">${r.name}</div>
                    <div class="result-category">${r.category || r.type}</div>
                </div>
            </div>
        `).join('');

        DOM.searchResults.classList.add('active');

        // Click handlers
        $$('.search-result-item', DOM.searchResults).forEach(el => {
            el.addEventListener('click', () => {
                const id = el.dataset.tool;
                const type = el.dataset.type;
                if (type === 'calculator' || type === 'converter') {
                    openTool(id);
                } else if (type === 'formula') {
                    const formulaId = id.replace('formula-', '');
                    scrollToFormula(formulaId);
                }
                closeSearch();
            });
        });
    }

    let scrollToFormula;

    function initSearch() {
        buildSearchIndex();
        const debouncedSearch = debounce(performSearch, 200);

        DOM.searchToggle.addEventListener('click', () => {
            DOM.searchPanel.classList.toggle('active');
            if (DOM.searchPanel.classList.contains('active')) {
                DOM.searchInput.focus();
            } else {
                closeSearch();
            }
        });

        DOM.searchClose.addEventListener('click', closeSearch);

        DOM.searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));
        DOM.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeSearch();
            if (e.key === 'Enter') {
                const first = $('.search-result-item', DOM.searchResults);
                if (first) first.click();
            }
        });

        // Close search on outside click
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-panel') && !e.target.closest('.search-toggle-btn')) {
                closeSearch();
            }
        });
    }

    function closeSearch() {
        DOM.searchPanel.classList.remove('active');
        DOM.searchResults.classList.remove('active');
        DOM.searchInput.value = '';
    }

    scrollToFormula = function(id) {
        const card = document.querySelector(`.formula-card[data-id="${id}"]`);
        if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.borderColor = 'var(--primary)';
            setTimeout(() => { card.style.borderColor = ''; }, 2000);
        }
    };

    // ============================================================
    // 8. ANIMATED COUNTERS
    // ============================================================
    function initCounters() {
        const counters = $$('.stat-number');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !entry.target.dataset.counted) {
                    entry.target.dataset.counted = 'true';
                    const target = parseInt(entry.target.dataset.target);
                    animateCounter(entry.target, target);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach(c => observer.observe(c));
    }

    function animateCounter(el, target) {
        const duration = 2000;
        const start = performance.now();
        const isPercent = el.closest('.stat-card').querySelector('.stat-label').textContent.includes('%');

        function update(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = Math.floor(eased * target);
            el.textContent = current + (isPercent ? '%' : '+');
            if (progress < 1) requestAnimationFrame(update);
            else el.textContent = target + (isPercent ? '%' : '+');
        }
        requestAnimationFrame(update);
    }

    // ============================================================
    // 9. FADE-IN ANIMATIONS (Intersection Observer)
    // ============================================================
    function initFadeIn() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.1 });

        $$('.tool-card, .formula-card, .stat-card, .about-feature, .converter-card').forEach(el => {
            el.classList.add('fade-in');
            observer.observe(el);
        });
    }

    // ============================================================
    // 10. TOOL DEFINITIONS
    // ============================================================
    function getCalculatorList() {
        return [
            { id: 'standard', icon: '🧮', name: 'Standard Calculator', description: 'Basic arithmetic with percentage and decimal support', category: 'Basic' },
            { id: 'scientific', icon: '🔬', name: 'Scientific Calculator', description: 'Trigonometry, logarithms, powers, and more', category: 'Advanced' },
            { id: 'age', icon: '🎂', name: 'Age Calculator', description: 'Calculate exact age in years, months, and days', category: 'Utility' },
            { id: 'bmi', icon: '⚖️', name: 'BMI Calculator', description: 'Body Mass Index with category indicators', category: 'Health' },
            { id: 'percentage', icon: '💯', name: 'Percentage Calculator', description: 'Percentage of, increase, and decrease', category: 'Math' },
            { id: 'emi', icon: '🏦', name: 'EMI Calculator', description: 'Loan EMI, total payment, and interest chart', category: 'Finance' },
            { id: 'gpa', icon: '🎓', name: 'GPA Calculator', description: 'Calculate GPA with dynamic subject rows', category: 'Education' },
            { id: 'datediff', icon: '📅', name: 'Date Difference', description: 'Days, weeks, and months between dates', category: 'Utility' }
        ];
    }

    function getConverterList() {
        return [
            { id: 'unit', icon: '📏', name: 'Unit Converter', description: 'Length, weight, temperature, area, volume', category: 'Conversion' },
            { id: 'currency', icon: '💱', name: 'Currency Converter', description: 'Convert between major world currencies', category: 'Finance' }
        ];
    }

    function getFormulaList() {
        return [
            // Mathematics
            { id: 'quadratic', name: 'Quadratic Formula', description: 'Solve quadratic equations ax² + bx + c = 0', equation: 'x = (-b ± √(b² - 4ac)) / 2a', category: 'mathematics' },
            { id: 'circle-area', name: 'Area of a Circle', description: 'Area of a circle given radius r', equation: 'A = πr²', category: 'mathematics' },
            { id: 'rectangle-area', name: 'Area of a Rectangle', description: 'Area of a rectangle with length l and width w', equation: 'A = l × w', category: 'mathematics' },
            { id: 'triangle-area', name: 'Area of a Triangle', description: 'Area of a triangle with base b and height h', equation: 'A = ½ × b × h', category: 'mathematics' },
            { id: 'sphere-volume', name: 'Volume of a Sphere', description: 'Volume of a sphere with radius r', equation: 'V = ¾πr³', category: 'mathematics' },
            { id: 'cylinder-volume', name: 'Volume of a Cylinder', description: 'Volume of a cylinder with radius r and height h', equation: 'V = πr²h', category: 'mathematics' },
            { id: 'percentage-f', name: 'Percentage Formula', description: 'Calculate percentage of a value', equation: '% = (Part / Whole) × 100', category: 'mathematics' },
            { id: 'pythagorean', name: 'Pythagorean Theorem', description: 'For a right triangle with legs a, b and hypotenuse c', equation: 'a² + b² = c²', category: 'mathematics' },
            // Physics
            { id: 'force', name: "Newton's Second Law", description: 'Force equals mass times acceleration', equation: 'F = ma', category: 'physics' },
            { id: 'velocity', name: 'Velocity Formula', description: 'Velocity equals displacement over time', equation: 'v = Δx / Δt', category: 'physics' },
            { id: 'density', name: 'Density Formula', description: 'Density equals mass over volume', equation: 'ρ = m / V', category: 'physics' },
            { id: 'ohms-law', name: "Ohm's Law", description: 'Voltage equals current times resistance', equation: 'V = IR', category: 'physics' },
            { id: 'kinetic-energy', name: 'Kinetic Energy', description: 'Energy of motion', equation: 'KE = ½mv²', category: 'physics' },
            // Finance
            { id: 'compound-interest', name: 'Compound Interest', description: 'Interest calculated on initial principal and accumulated interest', equation: 'A = P(1 + r/n)^(nt)', category: 'finance' },
            { id: 'emi-f', name: 'EMI Formula', description: 'Equated Monthly Installment for loans', equation: 'EMI = P × r × (1+r)^n / ((1+r)^n - 1)', category: 'finance' },
            { id: 'simple-interest', name: 'Simple Interest', description: 'Interest calculated on the principal amount only', equation: 'SI = P × r × t', category: 'finance' }
        ];
    }

    // ============================================================
    // 11. RENDER DASHBOARD CARDS
    // ============================================================
    function renderCalculatorCards() {
        const tools = getCalculatorList();
        DOM.calculatorsGrid.innerHTML = tools.map(t => `
            <div class="tool-card" data-tool="${t.id}" tabindex="0" role="button" aria-label="Open ${t.name}">
                <span class="tool-card-icon">${t.icon}</span>
                <h3 class="tool-card-title">${t.name}</h3>
                <p class="tool-card-desc">${t.description}</p>
                <span class="tool-card-badge">${t.category}</span>
            </div>
        `).join('');

        $$('.tool-card', DOM.calculatorsGrid).forEach(card => {
            card.addEventListener('click', () => openTool(card.dataset.tool));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTool(card.dataset.tool); }
            });
        });
    }

    function renderConverterCards() {
        const tools = getConverterList();
        DOM.convertersGrid.innerHTML = tools.map(t => `
            <div class="tool-card converter-card" data-tool="${t.id}" tabindex="0" role="button" aria-label="Open ${t.name}">
                <span class="tool-card-icon">${t.icon}</span>
                <h3 class="tool-card-title">${t.name}</h3>
                <p class="tool-card-desc">${t.description}</p>
                <span class="tool-card-badge">${t.category}</span>
            </div>
        `).join('');

        $$('.converter-card', DOM.convertersGrid).forEach(card => {
            card.addEventListener('click', () => openTool(card.dataset.tool));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTool(card.dataset.tool); }
            });
        });
    }

    // ============================================================
    // 12. FORMULA LIBRARY
    // ============================================================
    let currentFormulaFilter = 'all';
    let currentFormulaSearch = '';

    function renderFormulas() {
        const formulas = getFormulaList();
        const filtered = formulas.filter(f => {
            const catMatch = currentFormulaFilter === 'all' || f.category === currentFormulaFilter;
            const searchMatch = !currentFormulaSearch ||
                f.name.toLowerCase().includes(currentFormulaSearch) ||
                f.description.toLowerCase().includes(currentFormulaSearch);
            return catMatch && searchMatch;
        });

        if (filtered.length === 0) {
            DOM.formulaGrid.innerHTML = '<p style="text-align:center;padding:40px;color:var(--muted);grid-column:1/-1">No formulas found</p>';
            return;
        }

        DOM.formulaGrid.innerHTML = filtered.map(f => `
            <div class="formula-card fade-in" data-id="${f.id}" data-category="${f.category}">
                <div class="formula-category">${f.category}</div>
                <div class="formula-name">${f.name}</div>
                <div class="formula-desc">${f.description}</div>
                <div class="formula-equation">${f.equation}</div>
            </div>
        `).join('');

        // Trigger fade-in
        setTimeout(() => {
            $$('.formula-card.fade-in').forEach(el => el.classList.add('visible'));
        }, 50);
    }

    function initFormulaLibrary() {
        renderFormulas();

        DOM.formulaSearch.addEventListener('input', (e) => {
            currentFormulaSearch = e.target.value.toLowerCase();
            renderFormulas();
        });

        DOM.formulaFilters.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-btn');
            if (!btn) return;
            $$('.filter-btn', DOM.formulaFilters).forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFormulaFilter = btn.dataset.category;
            renderFormulas();
        });
    }

    // ============================================================
    // 13. MODAL MANAGEMENT
    // ============================================================
    let currentToolId = null;

    function openTool(toolId) {
        currentToolId = toolId;
        STATE.currentTool = toolId;
        const allTools = [...getCalculatorList(), ...getConverterList()];
        const tool = allTools.find(t => t.id === toolId);
        if (!tool) return;

        DOM.modalTitle.textContent = `${tool.icon} ${tool.name}`;
        DOM.modalOverlay.classList.add('active');
        DOM.modalOverlay.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        // Update favorite button
        updateFavBtn(toolId);

        // Render tool content
        renderToolContent(toolId);

        // Focus trap
        setTimeout(() => DOM.modalClose.focus(), 100);
    }

    function closeModal() {
        DOM.modalOverlay.classList.remove('active');
        DOM.modalOverlay.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        currentToolId = null;
    }

    function initModal() {
        DOM.modalClose.addEventListener('click', closeModal);
        DOM.favBtn.addEventListener('click', toggleFavorite);
        DOM.modalOverlay.addEventListener('click', (e) => {
            if (e.target === DOM.modalOverlay) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && DOM.modalOverlay.classList.contains('active')) closeModal();
        });
    }

    // ============================================================
    // 14. FAVORITES SYSTEM
    // ============================================================
    function toggleFavorite() {
        if (!currentToolId) return;
        const idx = STATE.favorites.indexOf(currentToolId);
        if (idx > -1) {
            STATE.favorites.splice(idx, 1);
            showToast('Removed from favorites', 'info');
        } else {
            STATE.favorites.push(currentToolId);
            showToast('Added to favorites', 'success');
        }
        localStorage.setItem('calcverse-favorites', JSON.stringify(STATE.favorites));
        updateFavBtn(currentToolId);
        renderFavorites();
    }

    function updateFavBtn(toolId) {
        DOM.favBtn.textContent = STATE.favorites.includes(toolId) ? '★' : '☆';
        DOM.favBtn.setAttribute('aria-label', STATE.favorites.includes(toolId) ? 'Remove from favorites' : 'Add to favorites');
    }

    function renderFavorites() {
        const allTools = [...getCalculatorList(), ...getConverterList()];
        const favs = STATE.favorites.map(id => allTools.find(t => t.id === id)).filter(Boolean);

        if (favs.length === 0) {
            DOM.favoritesList.innerHTML = '<p class="empty-state">No favorites yet. Click the ★ icon to save calculations.</p>';
            return;
        }

        DOM.favoritesList.innerHTML = favs.map(t => `
            <div class="fav-item">
                <span style="font-size:1.5rem">${t.icon}</span>
                <div class="fav-info">
                    <div class="history-expression">${t.name}</div>
                    <div class="history-timestamp">${t.category || t.type}</div>
                </div>
                <div class="fav-actions-item">
                    <button class="btn-icon" data-open="${t.id}" aria-label="Open ${t.name}">🔗</button>
                    <button class="btn-icon" data-remove="${t.id}" aria-label="Remove from favorites">✕</button>
                </div>
            </div>
        `).join('');

        // Event handlers
        DOM.favoritesList.addEventListener('click', (e) => {
            const openBtn = e.target.closest('[data-open]');
            const removeBtn = e.target.closest('[data-remove]');
            if (openBtn) { openTool(openBtn.dataset.open); }
            if (removeBtn) {
                const id = removeBtn.dataset.remove;
                STATE.favorites = STATE.favorites.filter(f => f !== id);
                localStorage.setItem('calcverse-favorites', JSON.stringify(STATE.favorites));
                renderFavorites();
                showToast('Removed from favorites', 'info');
            }
        });
    }

    // ============================================================
    // 15. HISTORY SYSTEM
    // ============================================================
    function addHistory(toolName, expression, result) {
        STATE.history.unshift({
            id: generateId(),
            tool: toolName,
            expression: expression,
            result: result,
            timestamp: getTimestamp(),
            date: new Date().toISOString()
        });
        if (STATE.history.length > 100) STATE.history.pop();
        localStorage.setItem('calcverse-history', JSON.stringify(STATE.history));
        renderHistory();
    }

    function renderHistory() {
        if (STATE.history.length === 0) {
            DOM.historyList.innerHTML = '<p class="empty-state">No calculations yet. Start using the tools!</p>';
            return;
        }
        DOM.historyList.innerHTML = STATE.history.map(h => `
            <div class="history-item">
                <div class="history-info">
                    <div class="history-expression">${h.tool}: ${h.expression}</div>
                    <div class="history-result">= ${h.result}</div>
                    <div class="history-timestamp">${h.timestamp}</div>
                </div>
                <div class="history-actions-item">
                    <button class="btn-icon" data-delete="${h.id}" aria-label="Delete history entry">🗑️</button>
                </div>
            </div>
        `).join('');

        DOM.historyList.addEventListener('click', (e) => {
            const delBtn = e.target.closest('[data-delete]');
            if (delBtn) {
                const id = delBtn.dataset.delete;
                STATE.history = STATE.history.filter(h => h.id !== id);
                localStorage.setItem('calcverse-history', JSON.stringify(STATE.history));
                renderHistory();
                showToast('Entry deleted', 'info');
            }
        });
    }

    function clearAllHistory() {
        if (STATE.history.length === 0) return;
        STATE.history = [];
        localStorage.setItem('calcverse-history', JSON.stringify(STATE.history));
        renderHistory();
        showToast('All history cleared', 'info');
    }

    // ============================================================
    // 16. NOTES WORKSPACE
    // ============================================================
    function initNotes() {
        DOM.notesTextarea.value = STATE.notes;
        updateWordCount();

        const saveNotes = debounce(() => {
            STATE.notes = DOM.notesTextarea.value;
            localStorage.setItem('calcverse-notes', STATE.notes);
            updateWordCount();
            document.getElementById('notesSaveStatus').textContent = 'Auto-saved ✓';
            setTimeout(() => {
                document.getElementById('notesSaveStatus').textContent = 'Auto-save enabled';
            }, 2000);
        }, 300);

        DOM.notesTextarea.addEventListener('input', saveNotes);
    }

    function updateWordCount() {
        const text = DOM.notesTextarea.value.trim();
        const count = text ? text.split(/\s+/).length : 0;
        DOM.notesWordCount.textContent = count + ' word' + (count !== 1 ? 's' : '');
    }

    // ============================================================
    // 17. EXPORT FUNCTIONS
    // ============================================================
    function exportAsTxt(filename, content) {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function exportHistory() {
        if (STATE.history.length === 0) {
            showToast('No history to export', 'warning');
            return;
        }
        const content = STATE.history.map(h =>
            `[${h.timestamp}] ${h.tool}: ${h.expression} = ${h.result}`
        ).join('\n');
        exportAsTxt(`CalcVerse_History_${new Date().toISOString().split('T')[0]}.txt`, content);
        showToast('History exported successfully', 'success');
    }

    function exportNotes() {
        if (!STATE.notes.trim()) {
            showToast('No notes to export', 'warning');
            return;
        }
        exportAsTxt(`CalcVerse_Notes_${new Date().toISOString().split('T')[0]}.txt`, STATE.notes);
        showToast('Notes exported successfully', 'success');
    }

    // ============================================================
    // 18. TOOL CONTENT RENDERERS
    // ============================================================
    function renderToolContent(toolId) {
        switch (toolId) {
            case 'standard': renderStandardCalc(); break;
            case 'scientific': renderScientificCalc(); break;
            case 'age': renderAgeCalc(); break;
            case 'bmi': renderBMICalc(); break;
            case 'percentage': renderPercentageCalc(); break;
            case 'emi': renderEMICalc(); break;
            case 'unit': renderUnitConverter(); break;
            case 'currency': renderCurrencyConverter(); break;
            case 'gpa': renderGPACalc(); break;
            case 'datediff': renderDateDiffCalc(); break;
            default: DOM.modalBody.innerHTML = '<p>Tool coming soon!</p>';
        }
    }

    // ---------- 18a. Standard Calculator ----------
    function renderStandardCalc() {
        DOM.modalBody.innerHTML = `
            <div class="calc-display">
                <div class="calc-expression" id="stdExpr"></div>
                <div class="calc-result" id="stdResult">0</div>
            </div>
            <div class="calc-buttons grid-4">
                <button class="calc-btn clear" data-action="clear">AC</button>
                <button class="calc-btn clear" data-action="del">⌫</button>
                <button class="calc-btn operator" data-action="%">%</button>
                <button class="calc-btn operator" data-action="/">÷</button>
                <button class="calc-btn" data-action="7">7</button>
                <button class="calc-btn" data-action="8">8</button>
                <button class="calc-btn" data-action="9">9</button>
                <button class="calc-btn operator" data-action="*">×</button>
                <button class="calc-btn" data-action="4">4</button>
                <button class="calc-btn" data-action="5">5</button>
                <button class="calc-btn" data-action="6">6</button>
                <button class="calc-btn operator" data-action="-">−</button>
                <button class="calc-btn" data-action="1">1</button>
                <button class="calc-btn" data-action="2">2</button>
                <button class="calc-btn" data-action="3">3</button>
                <button class="calc-btn operator" data-action="+">+</button>
                <button class="calc-btn" data-action="0">0</button>
                <button class="calc-btn" data-action=".">.</button>
                <button class="calc-btn equals span-2" data-action="=">=</button>
            </div>
        `;

        let expression = '';
        let result = '0';
        const exprEl = document.getElementById('stdExpr');
        const resEl = document.getElementById('stdResult');

        function updateDisplay() {
            exprEl.textContent = expression;
            resEl.textContent = result;
        }

        function calculate(expr) {
            try {
                // Replace display symbols for eval
                let sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
                // Only allow safe characters
                if (!/^[\d+\-*/.%() ]+$/.test(sanitized)) return 'Error';
                // eslint-disable-next-line no-eval
                const res = Function('"use strict"; return (' + sanitized + ')')();
                return isFinite(res) ? String(parseFloat(res.toFixed(10))) : 'Error';
            } catch {
                return 'Error';
            }
        }

        DOM.modalBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.calc-btn');
            if (!btn) return;
            const action = btn.dataset.action;

            if (action === 'clear') {
                expression = '';
                result = '0';
                updateDisplay();
                return;
            }
            if (action === 'del') {
                expression = expression.slice(0, -1);
                result = expression ? calculate(expression) : '0';
                updateDisplay();
                return;
            }
            if (action === '=') {
                if (!expression) return;
                result = calculate(expression);
                if (result !== 'Error') {
                    addHistory('Standard Calculator', expression, result);
                }
                expression = result !== 'Error' ? result : expression;
                updateDisplay();
                return;
            }

            // Append value
            const val = btn.textContent;
            if (action === '.' && expression.slice(-1) === '.') return;
            expression += val;
            result = calculate(expression);
            updateDisplay();
        });

        // Keyboard support
        const keyHandler = (e) => {
            const key = e.key;
            if (key >= '0' && key <= '9') {
                document.querySelector(`[data-action="${key}"]`)?.click();
            } else if (['+', '-', '*', '/', '%'].includes(key)) {
                const map = { '+': '+', '-': '-', '*': '*', '/': '/', '%': '%' };
                const btn = document.querySelector(`[data-action="${map[key]}"]`);
                if (btn) btn.click();
            } else if (key === 'Enter' || key === '=') {
                document.querySelector('[data-action="="]')?.click();
            } else if (key === 'Backspace') {
                document.querySelector('[data-action="del"]')?.click();
            } else if (key === 'Escape') {
                document.querySelector('[data-action="clear"]')?.click();
            } else if (key === '.') {
                document.querySelector('[data-action="."]')?.click();
            }
        };
        document.addEventListener('keydown', keyHandler);
        // Cleanup on modal close
        const cleanup = () => {
            document.removeEventListener('keydown', keyHandler);
            DOM.modalOverlay.removeEventListener('transitionend', cleanup);
        };
        DOM.modalOverlay.addEventListener('transitionend', cleanup);
        // Also store and cleanup
        window.__calcCleanup = cleanup;
    }

    // ---------- 18b. Scientific Calculator ----------
    function renderScientificCalc() {
        DOM.modalBody.innerHTML = `
            <div class="calc-display">
                <div class="calc-expression" id="sciExpr"></div>
                <div class="calc-result" id="sciResult">0</div>
            </div>
            <div class="calc-buttons grid-5" style="margin-bottom:8px">
                <button class="calc-btn fn" data-action="sin">sin</button>
                <button class="calc-btn fn" data-action="cos">cos</button>
                <button class="calc-btn fn" data-action="tan">tan</button>
                <button class="calc-btn fn" data-action="sqrt">√</button>
                <button class="calc-btn fn" data-action="fact">x!</button>
                <button class="calc-btn fn" data-action="log">log</button>
                <button class="calc-btn fn" data-action="ln">ln</button>
                <button class="calc-btn fn" data-action="pow">x^y</button>
                <button class="calc-btn fn" data-action="pi">π</button>
                <button class="calc-btn fn" data-action="e">e</button>
            </div>
            <div class="calc-buttons grid-4">
                <button class="calc-btn clear" data-action="clear">AC</button>
                <button class="calc-btn clear" data-action="del">⌫</button>
                <button class="calc-btn operator" data-action="(">(</button>
                <button class="calc-btn operator" data-action=")">)</button>
                <button class="calc-btn" data-action="7">7</button>
                <button class="calc-btn" data-action="8">8</button>
                <button class="calc-btn" data-action="9">9</button>
                <button class="calc-btn operator" data-action="/">÷</button>
                <button class="calc-btn" data-action="4">4</button>
                <button class="calc-btn" data-action="5">5</button>
                <button class="calc-btn" data-action="6">6</button>
                <button class="calc-btn operator" data-action="*">×</button>
                <button class="calc-btn" data-action="1">1</button>
                <button class="calc-btn" data-action="2">2</button>
                <button class="calc-btn" data-action="3">3</button>
                <button class="calc-btn operator" data-action="-">−</button>
                <button class="calc-btn" data-action="0">0</button>
                <button class="calc-btn" data-action=".">.</button>
                <button class="calc-btn equals span-2" data-action="=">=</button>
            </div>
        `;

        let expression = '';
        let result = '0';
        const exprEl = document.getElementById('sciExpr');
        const resEl = document.getElementById('sciResult');

        function updateDisplay() {
            exprEl.textContent = expression;
            resEl.textContent = result;
        }

        function factorial(n) {
            if (n < 0) return NaN;
            if (n === 0 || n === 1) return 1;
            let r = 1;
            for (let i = 2; i <= n; i++) r *= i;
            return r;
        }

        function calculateSci(expr) {
            try {
                let s = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
                // Replace functions
                s = s.replace(/sin\(/g, 'Math.sin(');
                s = s.replace(/cos\(/g, 'Math.cos(');
                s = s.replace(/tan\(/g, 'Math.tan(');
                s = s.replace(/√\(/g, 'Math.sqrt(');
                s = s.replace(/log\(/g, 'Math.log10(');
                s = s.replace(/ln\(/g, 'Math.log(');
                s = s.replace(/π/g, 'Math.PI');
                s = s.replace(/\be\b(?!xp)/g, 'Math.E');
                // Handle power
                s = s.replace(/\^/g, '**');
                // Handle factorial notation
                const facMatch = s.match(/(\d+)!/g);
                if (facMatch) {
                    facMatch.forEach(m => {
                        const num = parseInt(m);
                        s = s.replace(m, factorial(num));
                    });
                }
                const res = Function('"use strict"; return (' + s + ')')();
                return isFinite(res) ? String(parseFloat(res.toFixed(10))) : 'Error';
            } catch { return 'Error'; }
        }

        DOM.modalBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.calc-btn');
            if (!btn) return;
            const action = btn.dataset.action;

            if (action === 'clear') { expression = ''; result = '0'; updateDisplay(); return; }
            if (action === 'del') { expression = expression.slice(0, -1); updateDisplay(); return; }
            if (action === '=') {
                if (!expression) return;
                result = calculateSci(expression);
                if (result !== 'Error') addHistory('Scientific Calculator', expression, result);
                expression = result;
                updateDisplay();
                return;
            }

            // Function buttons
            const fnMap = {
                'sin': 'sin(', 'cos': 'cos(', 'tan': 'tan(',
                'sqrt': '√(', 'log': 'log(', 'ln': 'ln(',
                'pi': 'π', 'e': 'e', 'pow': '^'
            };
            if (fnMap[action]) {
                expression += fnMap[action];
            } else {
                expression += btn.textContent;
            }
            updateDisplay();
        });
    }

    // ---------- 18c. Age Calculator ----------
    function renderAgeCalc() {
        DOM.modalBody.innerHTML = `
            <div class="age-inputs">
                <div class="form-group">
                    <label class="form-label" for="ageDob">Date of Birth</label>
                    <input type="date" class="form-input" id="ageDob">
                </div>
                <button class="btn btn-primary" id="ageCalcBtn">Calculate Age</button>
            </div>
            <div class="age-result-card" id="ageResultCard" style="display:none">
                <div class="age-result-grid">
                    <div class="age-result-item">
                        <span class="age-result-value" id="ageYears">0</span>
                        <span class="age-result-label">Years</span>
                    </div>
                    <div class="age-result-item">
                        <span class="age-result-value" id="ageMonths">0</span>
                        <span class="age-result-label">Months</span>
                    </div>
                    <div class="age-result-item">
                        <span class="age-result-value" id="ageDays">0</span>
                        <span class="age-result-label">Days</span>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('ageCalcBtn').addEventListener('click', () => {
            const dob = document.getElementById('ageDob').value;
            if (!dob) { showToast('Please select a date of birth', 'warning'); return; }
            const birth = new Date(dob);
            const today = new Date();
            let years = today.getFullYear() - birth.getFullYear();
            let months = today.getMonth() - birth.getMonth();
            let days = today.getDate() - birth.getDate();
            if (days < 0) { months--; days += new Date(today.getFullYear(), today.getMonth(), 0).getDate(); }
            if (months < 0) { years--; months += 12; }
            document.getElementById('ageYears').textContent = years;
            document.getElementById('ageMonths').textContent = months;
            document.getElementById('ageDays').textContent = days;
            document.getElementById('ageResultCard').style.display = 'block';
            addHistory('Age Calculator', `${dob}`, `${years}y ${months}m ${days}d`);
        });
    }

    // ---------- 18d. BMI Calculator ----------
    function renderBMICalc() {
        DOM.modalBody.innerHTML = `
            <div class="bmi-inputs">
                <div class="form-group">
                    <label class="form-label" for="bmiWeight">Weight (kg)</label>
                    <input type="number" class="form-input" id="bmiWeight" placeholder="e.g. 70" min="1" max="500" step="0.1">
                </div>
                <div class="form-group">
                    <label class="form-label" for="bmiHeight">Height (cm)</label>
                    <input type="number" class="form-input" id="bmiHeight" placeholder="e.g. 175" min="1" max="300" step="0.1">
                </div>
                <button class="btn btn-primary" id="bmiCalcBtn">Calculate BMI</button>
            </div>
            <div class="bmi-result-card" id="bmiResultCard" style="display:none">
                <div class="bmi-value" id="bmiValue">0</div>
                <div class="bmi-category" id="bmiCategory">-</div>
                <div class="bmi-bar">
                    <div class="bmi-bar-fill" id="bmiBarFill" style="width:0%"></div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--muted);margin-top:4px">
                    <span>Underweight</span><span>Normal</span><span>Overweight</span><span>Obese</span>
                </div>
            </div>
        `;

        document.getElementById('bmiCalcBtn').addEventListener('click', () => {
            const w = parseFloat(document.getElementById('bmiWeight').value);
            const h = parseFloat(document.getElementById('bmiHeight').value);
            if (!w || !h || w <= 0 || h <= 0) { showToast('Please enter valid weight and height', 'warning'); return; }
            const bmi = w / ((h / 100) * (h / 100));
            const bmiRounded = Math.round(bmi * 10) / 10;
            let category, color;
            if (bmi < 18.5) { category = 'Underweight'; color = '#F59E0B'; }
            else if (bmi < 25) { category = 'Normal'; color = '#10B981'; }
            else if (bmi < 30) { category = 'Overweight'; color = '#F97316'; }
            else { category = 'Obese'; color = '#EF4444'; }

            document.getElementById('bmiValue').textContent = bmiRounded;
            document.getElementById('bmiValue').style.color = color;
            document.getElementById('bmiCategory').textContent = category;
            document.getElementById('bmiCategory').style.color = color;
            const pct = clamp((bmi / 40) * 100, 0, 100);
            document.getElementById('bmiBarFill').style.width = pct + '%';
            document.getElementById('bmiBarFill').style.background = color;
            document.getElementById('bmiResultCard').style.display = 'block';
            addHistory('BMI Calculator', `W:${w}kg H:${h}cm`, `BMI ${bmiRounded} (${category})`);
        });
    }

    // ---------- 18e. Percentage Calculator ----------
    function renderPercentageCalc() {
        DOM.modalBody.innerHTML = `
            <div class="pct-tabs">
                <button class="pct-tab active" data-mode="of">X% of Y</button>
                <button class="pct-tab" data-mode="increase">% Increase</button>
                <button class="pct-tab" data-mode="decrease">% Decrease</button>
            </div>
            <div class="pct-inputs" id="pctInputs">
                <div class="form-group">
                    <label class="form-label" id="pctLabel1">X (%)</label>
                    <input type="number" class="form-input" id="pctInput1" placeholder="Enter value" step="any">
                </div>
                <div class="form-group">
                    <label class="form-label" id="pctLabel2">Y</label>
                    <input type="number" class="form-input" id="pctInput2" placeholder="Enter value" step="any">
                </div>
                <button class="btn btn-primary" id="pctCalcBtn">Calculate</button>
            </div>
            <div class="pct-result" id="pctResult" style="display:none"></div>
        `;

        let mode = 'of';

        DOM.modalBody.addEventListener('click', (e) => {
            const tab = e.target.closest('.pct-tab');
            if (tab) {
                $$('.pct-tab', DOM.modalBody).forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                mode = tab.dataset.mode;
                const l1 = document.getElementById('pctLabel1');
                const l2 = document.getElementById('pctLabel2');
                if (mode === 'of') { l1.textContent = 'X (%)'; l2.textContent = 'Y'; }
                else if (mode === 'increase') { l1.textContent = 'Original Value'; l2.textContent = 'New Value'; }
                else { l1.textContent = 'Original Value'; l2.textContent = 'New Value'; }
                document.getElementById('pctResult').style.display = 'none';
            }
        });

        document.getElementById('pctCalcBtn').addEventListener('click', () => {
            const v1 = parseFloat(document.getElementById('pctInput1').value);
            const v2 = parseFloat(document.getElementById('pctInput2').value);
            if (isNaN(v1) || isNaN(v2)) { showToast('Please enter valid numbers', 'warning'); return; }

            let result, label;
            if (mode === 'of') { result = (v1 / 100) * v2; label = `${v1}% of ${v2}`; }
            else if (mode === 'increase') { result = ((v2 - v1) / v1) * 100; label = `Increase from ${v1} to ${v2}`; }
            else { result = ((v1 - v2) / v1) * 100; label = `Decrease from ${v1} to ${v2}`; }

            const display = mode === 'of' ? result : `${result.toFixed(2)}%`;
            const el = document.getElementById('pctResult');
            el.textContent = `Result: ${formatNumber(result, 2)}${mode === 'of' ? '' : '%'}`;
            el.style.display = 'block';
            addHistory('Percentage Calculator', label, display);
        });
    }

    // ---------- 18f. EMI Calculator ----------
    function renderEMICalc() {
        DOM.modalBody.innerHTML = `
            <div class="emi-inputs">
                <div class="form-group">
                    <label class="form-label" for="emiAmount">Loan Amount (₹)</label>
                    <input type="number" class="form-input" id="emiAmount" placeholder="e.g. 500000" min="1">
                </div>
                <div class="form-group">
                    <label class="form-label" for="emiRate">Annual Interest Rate (%)</label>
                    <input type="number" class="form-input" id="emiRate" placeholder="e.g. 8.5" min="0" step="0.1">
                </div>
                <div class="form-group">
                    <label class="form-label" for="emiDuration">Loan Duration (Years)</label>
                    <input type="number" class="form-input" id="emiDuration" placeholder="e.g. 5" min="1" max="40">
                </div>
                <button class="btn btn-primary" id="emiCalcBtn">Calculate EMI</button>
            </div>
            <div class="emi-result-grid" id="emiResultGrid" style="display:none">
                <div class="emi-result-item">
                    <span class="emi-result-value" id="emiMonthly">₹0</span>
                    <span class="emi-result-label">Monthly EMI</span>
                </div>
                <div class="emi-result-item">
                    <span class="emi-result-value" id="emiTotal">₹0</span>
                    <span class="emi-result-label">Total Payment</span>
                </div>
                <div class="emi-result-item">
                    <span class="emi-result-value" id="emiInterest">₹0</span>
                    <span class="emi-result-label">Total Interest</span>
                </div>
            </div>
            <div class="emi-chart-container" id="emiChartContainer" style="display:none">
                <canvas id="emiChart" width="280" height="280"></canvas>
            </div>
        `;

        document.getElementById('emiCalcBtn').addEventListener('click', () => {
            const P = parseFloat(document.getElementById('emiAmount').value);
            const annualRate = parseFloat(document.getElementById('emiRate').value);
            const years = parseFloat(document.getElementById('emiDuration').value);
            if (!P || !annualRate || !years || P <= 0 || annualRate <= 0 || years <= 0) {
                showToast('Please enter valid values', 'warning'); return;
            }
            const r = annualRate / 12 / 100;
            const n = years * 12;
            const emi = P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
            const totalPayment = emi * n;
            const totalInterest = totalPayment - P;

            document.getElementById('emiMonthly').textContent = '₹' + formatNumber(Math.round(emi));
            document.getElementById('emiTotal').textContent = '₹' + formatNumber(Math.round(totalPayment));
            document.getElementById('emiInterest').textContent = '₹' + formatNumber(Math.round(totalInterest));
            document.getElementById('emiResultGrid').style.display = 'grid';
            document.getElementById('emiChartContainer').style.display = 'block';

            // Draw chart
            drawEMIChart(P, totalInterest);
            addHistory('EMI Calculator', `₹${P} @ ${annualRate}% for ${years}y`, `EMI: ₹${Math.round(emi)}`);
        });
    }

    function drawEMIChart(principal, interest) {
        const canvas = document.getElementById('emiChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        const cx = w / 2, cy = h / 2;
        const radius = Math.min(cx, cy) - 20;

        ctx.clearRect(0, 0, w, h);

        const total = principal + interest;
        const pAngle = (principal / total) * 2 * Math.PI;
        const iAngle = (interest / total) * 2 * Math.PI;

        // Draw principal slice
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + pAngle);
        ctx.closePath();
        ctx.fillStyle = '#6366F1';
        ctx.fill();

        // Draw interest slice
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, -Math.PI / 2 + pAngle, -Math.PI / 2 + pAngle + iAngle);
        ctx.closePath();
        ctx.fillStyle = '#F59E0B';
        ctx.fill();

        // Border
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = 'var(--border)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Labels
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        // Principal label
        const pMid = -Math.PI / 2 + pAngle / 2;
        const px = cx + Math.cos(pMid) * radius * 0.6;
        const py = cy + Math.sin(pMid) * radius * 0.6;
        ctx.fillText('Principal', px, py - 6);
        ctx.fillText('₹' + formatNumber(Math.round(principal)), px, py + 8);

        // Interest label
        const iMid = -Math.PI / 2 + pAngle + iAngle / 2;
        const ix = cx + Math.cos(iMid) * radius * 0.6;
        const iy = cy + Math.sin(iMid) * radius * 0.6;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('Interest', ix, iy - 6);
        ctx.fillText('₹' + formatNumber(Math.round(interest)), ix, iy + 8);

        // Center text
        ctx.fillStyle = 'var(--text)';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillText('EMI', cx, cy - 6);
        ctx.font = '12px Inter, sans-serif';
        ctx.fillStyle = 'var(--muted)';
        ctx.fillText('Breakdown', cx, cy + 10);
    }

    // ---------- 18g. Unit Converter ----------
    const unitData = {
        length: { units: ['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd', 'mi'], base: 'm',
            toBase: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 } },
        weight: { units: ['mg', 'g', 'kg', 't', 'oz', 'lb'], base: 'kg',
            toBase: { mg: 0.000001, g: 0.001, kg: 1, t: 1000, oz: 0.0283495, lb: 0.453592 } },
        temperature: { units: ['°C', '°F', 'K'], base: 'K',
            // Custom conversion
            toBase: { '°C': (v) => v + 273.15, '°F': (v) => (v + 459.67) * 5/9, 'K': (v) => v },
            fromBase: { '°C': (v) => v - 273.15, '°F': (v) => v * 9/5 - 459.67, 'K': (v) => v } },
        area: { units: ['mm²', 'cm²', 'm²', 'ha', 'km²', 'in²', 'ft²', 'ac'], base: 'm²',
            toBase: { 'mm²': 0.000001, 'cm²': 0.0001, 'm²': 1, 'ha': 10000, 'km²': 1000000, 'in²': 0.00064516, 'ft²': 0.092903, 'ac': 4046.86 } },
        volume: { units: ['mL', 'L', 'm³', 'gal', 'qt', 'pt', 'cup', 'fl oz'], base: 'L',
            toBase: { 'mL': 0.001, 'L': 1, 'm³': 1000, 'gal': 3.78541, 'qt': 0.946353, 'pt': 0.473176, 'cup': 0.236588, 'fl oz': 0.0295735 } }
    };

    function renderUnitConverter() {
        const cats = Object.keys(unitData);
        DOM.modalBody.innerHTML = `
            <div class="converter-controls">
                <select class="converter-category-select" id="unitCategory">
                    ${cats.map(c => `<option value="${c}">${c.charAt(0).toUpperCase() + c.slice(1)}</option>`).join('')}
                </select>
                <div class="converter-row">
                    <select class="converter-select" id="unitFrom"></select>
                    <button class="converter-swap" id="unitSwap" aria-label="Swap units">⇄</button>
                    <select class="converter-select" id="unitTo"></select>
                </div>
                <div class="converter-row">
                    <input type="number" class="converter-input" id="unitValue" placeholder="Enter value" step="any">
                    <div></div>
                    <input type="number" class="converter-input" id="unitResult" placeholder="Result" readonly>
                </div>
            </div>
        `;

        function populateUnits(category) {
            const data = unitData[category];
            const from = document.getElementById('unitFrom');
            const to = document.getElementById('unitTo');
            from.innerHTML = data.units.map(u => `<option value="${u}">${u}</option>`).join('');
            to.innerHTML = data.units.map(u => `<option value="${u}">${u}</option>`).join('');
            to.value = data.units[1] || data.units[0];
            convert();
        }

        function convert() {
            const cat = document.getElementById('unitCategory').value;
            const data = unitData[cat];
            const fromUnit = document.getElementById('unitFrom').value;
            const toUnit = document.getElementById('unitTo').value;
            const val = parseFloat(document.getElementById('unitValue').value);
            const resultEl = document.getElementById('unitResult');

            if (isNaN(val)) { resultEl.value = ''; return; }

            let baseVal;
            if (cat === 'temperature') {
                baseVal = data.toBase[fromUnit](val);
                const result = data.fromBase[toUnit](baseVal);
                resultEl.value = formatNumber(result, 4);
            } else {
                baseVal = val * data.toBase[fromUnit];
                const result = baseVal / data.toBase[toUnit];
                resultEl.value = formatNumber(result, 6);
            }
        }

        document.getElementById('unitCategory').addEventListener('change', (e) => populateUnits(e.target.value));
        document.getElementById('unitSwap').addEventListener('click', () => {
            const from = document.getElementById('unitFrom');
            const to = document.getElementById('unitTo');
            [from.value, to.value] = [to.value, from.value];
            convert();
        });
        document.getElementById('unitFrom').addEventListener('change', convert);
        document.getElementById('unitTo').addEventListener('change', convert);
        document.getElementById('unitValue').addEventListener('input', convert);

        populateUnits('length');
    }

    // ---------- 18h. Currency Converter ----------
    const mockRates = {
        USD: { USD: 1, EUR: 0.92, GBP: 0.79, PKR: 278.50, INR: 83.12, AED: 3.67 },
        EUR: { USD: 1.09, EUR: 1, GBP: 0.86, PKR: 302.75, INR: 90.35, AED: 4.00 },
        GBP: { USD: 1.27, EUR: 1.16, GBP: 1, PKR: 352.50, INR: 105.20, AED: 4.66 },
        PKR: { USD: 0.0036, EUR: 0.0033, GBP: 0.0028, PKR: 1, INR: 0.30, AED: 0.013 },
        INR: { USD: 0.012, EUR: 0.011, GBP: 0.0095, PKR: 3.33, INR: 1, AED: 0.044 },
        AED: { USD: 0.27, EUR: 0.25, GBP: 0.21, PKR: 75.92, INR: 22.67, AED: 1 }
    };

    const currencies = ['USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED'];
    const currencySymbols = { USD: '$', EUR: '€', GBP: '£', PKR: '₨', INR: '₹', AED: 'د.إ' };

    function renderCurrencyConverter() {
        DOM.modalBody.innerHTML = `
            <div class="currency-inputs">
                <div class="currency-row">
                    <div class="form-group">
                        <label class="form-label">From</label>
                        <select class="converter-select" id="curFrom">${currencies.map(c => `<option value="${c}">${c} - ${currencySymbols[c]}</option>`).join('')}</select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">To</label>
                        <select class="converter-select" id="curTo">${currencies.map(c => `<option value="${c}">${c} - ${currencySymbols[c]}</option>`).join('')}</select>
                    </div>
                </div>
                <div class="currency-row">
                    <div class="form-group">
                        <label class="form-label">Amount</label>
                        <input type="number" class="form-input" id="curAmount" placeholder="Enter amount" step="any" value="1">
                    </div>
                    <div style="display:flex;align-items:flex-end">
                        <button class="btn btn-primary" id="curConvertBtn" style="width:100%">Convert</button>
                    </div>
                </div>
                <div class="currency-rate" id="curRate">1 USD = 0.92 EUR</div>
            </div>
            <div class="converter-result" id="curResult" style="display:none"></div>
            <p style="text-align:center;font-size:0.75rem;color:var(--muted);margin-top:12px">⚡ Uses live mock rates. API-ready structure.</p>
        `;

        function convert() {
            const from = document.getElementById('curFrom').value;
            const to = document.getElementById('curTo').value;
            const amount = parseFloat(document.getElementById('curAmount').value);
            if (isNaN(amount)) return;
            const rate = mockRates[from][to];
            const result = amount * rate;
            document.getElementById('curRate').textContent = `1 ${from} = ${rate} ${to}`;
            const resEl = document.getElementById('curResult');
            resEl.innerHTML = `${currencySymbols[from]}${formatNumber(amount, 2)} = <strong>${currencySymbols[to]}${formatNumber(result, 2)}</strong>`;
            resEl.style.display = 'block';
            addHistory('Currency Converter', `${amount} ${from} to ${to}`, `${currencySymbols[to]}${formatNumber(result, 2)}`);
        }

        document.getElementById('curConvertBtn').addEventListener('click', convert);
        document.getElementById('curFrom').addEventListener('change', () => {
            document.getElementById('curResult').style.display = 'none';
        });
        document.getElementById('curTo').addEventListener('change', () => {
            document.getElementById('curResult').style.display = 'none';
        });
        document.getElementById('curAmount').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') convert();
        });
    }

    // ---------- 18i. GPA Calculator ----------
    function renderGPACalc() {
        DOM.modalBody.innerHTML = `
            <div class="gpa-inputs" id="gpaRows">
                <div class="gpa-row">
                    <input type="text" class="gpa-subject" placeholder="Subject Name" value="Subject 1">
                    <input type="number" class="gpa-credit" placeholder="Credits" value="3" min="1" max="10" step="1">
                    <select class="gpa-grade">
                        <option value="4.0">A+ (4.0)</option>
                        <option value="4.0">A (4.0)</option>
                        <option value="3.7">A- (3.7)</option>
                        <option value="3.3">B+ (3.3)</option>
                        <option value="3.0">B (3.0)</option>
                        <option value="2.7">B- (2.7)</option>
                        <option value="2.3">C+ (2.3)</option>
                        <option value="2.0">C (2.0)</option>
                        <option value="1.7">C- (1.7)</option>
                        <option value="1.0">D (1.0)</option>
                        <option value="0.0">F (0.0)</option>
                    </select>
                    <button class="btn-icon gpa-remove-btn" aria-label="Remove row">✕</button>
                </div>
            </div>
            <button class="gpa-add-btn" id="gpaAddRow">+ Add Subject</button>
            <div class="gpa-result" id="gpaResult" style="display:none">
                <div class="gpa-value" id="gpaValue">0.0</div>
                <div class="gpa-grade" id="gpaGradeLabel">-</div>
            </div>
            <div style="margin-top:12px"><button class="btn btn-primary" id="gpaCalcBtn">Calculate GPA</button></div>
        `;

        function addRow(subject, credit, grade) {
            const row = document.createElement('div');
            row.className = 'gpa-row';
            row.innerHTML = `
                <input type="text" class="gpa-subject" placeholder="Subject Name" value="${subject || ''}">
                <input type="number" class="gpa-credit" placeholder="Credits" value="${credit || 3}" min="1" max="10" step="1">
                <select class="gpa-grade">
                    ${['4.0', '4.0', '3.7', '3.3', '3.0', '2.7', '2.3', '2.0', '1.7', '1.0', '0.0'].map(g =>
                        `<option value="${g}" ${grade === g ? 'selected' : ''}>${g}</option>`
                    ).join('')}
                </select>
                <button class="btn-icon gpa-remove-btn" aria-label="Remove row">✕</button>
            `;
            document.getElementById('gpaRows').appendChild(row);
            row.querySelector('.gpa-remove-btn').addEventListener('click', () => {
                if ($$('.gpa-row', DOM.modalBody).length > 1) {
                    row.remove();
                    calculateGPA();
                }
            });
        }

        document.getElementById('gpaAddRow').addEventListener('click', () => addRow('', 3, '4.0'));

        // Initial remove buttons
        DOM.modalBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.gpa-remove-btn');
            if (btn && $$('.gpa-row', DOM.modalBody).length > 1) {
                btn.closest('.gpa-row').remove();
            }
        });

        function calculateGPA() {
            const rows = $$('.gpa-row', DOM.modalBody);
            let totalCredits = 0, totalPoints = 0;
            rows.forEach(row => {
                const credit = parseFloat(row.querySelector('.gpa-credit').value) || 0;
                const grade = parseFloat(row.querySelector('.gpa-grade').value) || 0;
                totalCredits += credit;
                totalPoints += credit * grade;
            });
            const gpa = totalCredits > 0 ? totalPoints / totalCredits : 0;
            const gpaRounded = Math.round(gpa * 100) / 100;
            document.getElementById('gpaValue').textContent = gpaRounded.toFixed(2);

            let label;
            if (gpa >= 3.7) label = 'Excellent 🎉';
            else if (gpa >= 3.0) label = 'Good 👍';
            else if (gpa >= 2.0) label = 'Fair 📚';
            else if (gpa >= 1.0) label = 'Needs Improvement 📖';
            else label = 'Failing ❌';
            document.getElementById('gpaGradeLabel').textContent = label;

            const res = document.getElementById('gpaResult');
            res.style.display = 'block';
            return gpaRounded;
        }

        document.getElementById('gpaCalcBtn').addEventListener('click', () => {
            const gpa = calculateGPA();
            addHistory('GPA Calculator', `${$$('.gpa-row', DOM.modalBody).length} subjects`, `${gpa.toFixed(2)} GPA`);
        });

        // Auto-calculate on input changes
        DOM.modalBody.addEventListener('input', debounce(() => {
            if (document.getElementById('gpaResult').style.display === 'block') calculateGPA();
        }, 300));
    }

    // ---------- 18j. Date Difference Calculator ----------
    function renderDateDiffCalc() {
        DOM.modalBody.innerHTML = `
            <div class="date-inputs">
                <div class="form-group">
                    <label class="form-label" for="dateStart">Start Date</label>
                    <input type="date" class="form-input" id="dateStart">
                </div>
                <div class="form-group">
                    <label class="form-label" for="dateEnd">End Date</label>
                    <input type="date" class="form-input" id="dateEnd">
                </div>
                <button class="btn btn-primary" id="dateCalcBtn">Calculate Difference</button>
            </div>
            <div class="date-result-grid" id="dateResultGrid" style="display:none">
                <div class="date-result-item">
                    <span class="date-result-value" id="dateDays">0</span>
                    <span class="date-result-label">Days</span>
                </div>
                <div class="date-result-item">
                    <span class="date-result-value" id="dateWeeks">0</span>
                    <span class="date-result-label">Weeks</span>
                </div>
                <div class="date-result-item">
                    <span class="date-result-value" id="dateMonths">0</span>
                    <span class="date-result-label">Months</span>
                </div>
            </div>
        `;

        document.getElementById('dateCalcBtn').addEventListener('click', () => {
            const start = document.getElementById('dateStart').value;
            const end = document.getElementById('dateEnd').value;
            if (!start || !end) { showToast('Please select both dates', 'warning'); return; }
            const d1 = new Date(start);
            const d2 = new Date(end);
            if (d2 < d1) { showToast('End date must be after start date', 'warning'); return; }
            const diffMs = d2 - d1;
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            const diffWeeks = Math.floor(diffDays / 7);
            const diffMonths = (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());

            document.getElementById('dateDays').textContent = diffDays;
            document.getElementById('dateWeeks').textContent = diffWeeks;
            document.getElementById('dateMonths').textContent = diffMonths;
            document.getElementById('dateResultGrid').style.display = 'grid';
            addHistory('Date Difference', `${start} to ${end}`, `${diffDays} days`);
        });
    }

    // ============================================================
    // 19. INITIALIZATION
    // ============================================================
    function init() {
        cacheDOM();
        setTheme(STATE.theme);
        initNavigation();
        initSearch();
        initCounters();
        initFadeIn();
        initModal();
        initFormulaLibrary();
        initNotes();
        renderCalculatorCards();
        renderConverterCards();
        renderHistory();
        renderFavorites();

        // Event listeners
        DOM.themeToggle.addEventListener('click', toggleTheme);
        DOM.clearHistoryBtn.addEventListener('click', clearAllHistory);
        DOM.exportHistoryBtn.addEventListener('click', exportHistory);
        DOM.exportNotesBtn.addEventListener('click', exportNotes);

        // Footer tool links
        document.querySelectorAll('[data-tool]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                openTool(el.dataset.tool);
            });
        });

        // Keyboard shortcut: Ctrl+K for search
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                DOM.searchToggle.click();
            }
        });

        console.log('🚀 CalcVerse initialized successfully!');
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();