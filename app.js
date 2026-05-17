// ===== Ksheera-Sagara App Logic =====

(function () {
    'use strict';

    // ===== Data Store =====
    const STORAGE_KEYS = { income: 'ks_income', expenses: 'ks_expenses' };

    function loadData(key) {
        try { return JSON.parse(localStorage.getItem(key)) || []; }
        catch { return []; }
    }
    function saveData(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

    let incomeEntries = loadData(STORAGE_KEYS.income);
    let expenseEntries = loadData(STORAGE_KEYS.expenses);

    // ===== State =====
    let currentSection = 'dashboard';
    let editingIncomeId = null;
    let editingExpenseId = null;
    let selectedMonth = '';

    // Chart instances
    let dashPieChart = null, dashBarChart = null;
    let analyticsPieChart = null, analyticsBarChart = null, analyticsLineChart = null, analyticsCowChart = null;

    // ===== Init =====
    function init() {
        // Set default month to current
        const now = new Date();
        selectedMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthInput = document.getElementById('global-month');
        monthInput.value = selectedMonth;
        monthInput.addEventListener('change', (e) => {
            selectedMonth = e.target.value;
            refreshAll();
        });

        // Set default dates
        const today = now.toISOString().split('T')[0];
        document.getElementById('income-date').value = today;
        document.getElementById('expense-date').value = today;

        setupNavigation();
        setupIncomeForms();
        setupExpenseForms();
        setupExport();
        setupModal();
        refreshAll();
    }

    // ===== Navigation =====
    function setupNavigation() {
        const allNavLinks = document.querySelectorAll('[data-section]');
        allNavLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navigateTo(link.dataset.section);
            });
        });
    }

    function navigateTo(section) {
        currentSection = section;
        // Update active state for sidebar
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        const sideNav = document.querySelector(`.nav-link[data-section="${section}"]`);
        if (sideNav) sideNav.classList.add('active');

        // Update active state for bottom nav
        document.querySelectorAll('.bottom-nav-link').forEach(l => l.classList.remove('active'));
        const botNav = document.querySelector(`.bottom-nav-link[data-section="${section}"]`);
        if (botNav) botNav.classList.add('active');

        // Show page
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const page = document.getElementById(`section-${section}`);
        if (page) page.classList.add('active');

        // Refresh section data
        refreshSection(section);
    }

    // ===== Filtering =====
    function filterByMonth(entries) {
        if (!selectedMonth) return entries;
        return entries.filter(e => e.date && e.date.startsWith(selectedMonth));
    }

    // ===== Currency =====
    function fmt(n) {
        return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function fmtShort(n) {
        return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
    }

    // ===== UUID =====
    function uuid() {
        return 'xxxx-xxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16));
    }

    // ===== Toast =====
    function showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    // ===== Income CRUD =====
    function setupIncomeForms() {
        const form = document.getElementById('income-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const entry = {
                id: editingIncomeId || uuid(),
                date: document.getElementById('income-date').value,
                cow: document.getElementById('income-cow').value.trim(),
                shift: document.getElementById('income-shift').value,
                liters: parseFloat(document.getElementById('income-liters').value) || 0,
                fat: parseFloat(document.getElementById('income-fat').value) || 0,
                snf: parseFloat(document.getElementById('income-snf').value) || 0,
                rate: parseFloat(document.getElementById('income-rate').value) || 0
            };
            entry.amount = entry.liters * entry.rate;

            if (editingIncomeId) {
                const idx = incomeEntries.findIndex(e => e.id === editingIncomeId);
                if (idx !== -1) incomeEntries[idx] = entry;
                editingIncomeId = null;
                document.getElementById('income-submit-btn').innerHTML = '<span>+ Add Entry</span>';
                document.getElementById('income-cancel-btn').style.display = 'none';
                showToast('Entry updated!');
            } else {
                incomeEntries.push(entry);
                showToast('Milk entry added!');
            }

            saveData(STORAGE_KEYS.income, incomeEntries);
            form.reset();
            document.getElementById('income-date').value = new Date().toISOString().split('T')[0];
            refreshAll();
        });

        document.getElementById('income-cancel-btn').addEventListener('click', () => {
            editingIncomeId = null;
            document.getElementById('income-form').reset();
            document.getElementById('income-date').value = new Date().toISOString().split('T')[0];
            document.getElementById('income-submit-btn').innerHTML = '<span>+ Add Entry</span>';
            document.getElementById('income-cancel-btn').style.display = 'none';
        });
    }

    function renderIncomeTable() {
        const filtered = filterByMonth(incomeEntries).sort((a, b) => b.date.localeCompare(a.date));
        const tbody = document.getElementById('income-tbody');
        const emptyMsg = document.getElementById('income-empty-msg');
        const countEl = document.getElementById('income-count');

        countEl.textContent = `${filtered.length} records`;

        if (filtered.length === 0) {
            tbody.innerHTML = '';
            emptyMsg.classList.remove('hidden');
            return;
        }
        emptyMsg.classList.add('hidden');

        tbody.innerHTML = filtered.map(e => `
            <tr>
                <td>${formatDate(e.date)}</td>
                <td>${e.cow}</td>
                <td>${e.shift}</td>
                <td>${e.liters.toFixed(1)}</td>
                <td>${e.fat.toFixed(1)}</td>
                <td>${e.snf.toFixed(1)}</td>
                <td>${fmt(e.rate)}</td>
                <td class="td-amount">${fmt(e.amount)}</td>
                <td class="td-actions">
                    <button class="btn btn-edit" onclick="window.ksApp.editIncome('${e.id}')">✏️</button>
                    <button class="btn btn-danger" onclick="window.ksApp.deleteIncome('${e.id}')">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    function editIncome(id) {
        const entry = incomeEntries.find(e => e.id === id);
        if (!entry) return;
        editingIncomeId = id;
        document.getElementById('income-date').value = entry.date;
        document.getElementById('income-cow').value = entry.cow;
        document.getElementById('income-shift').value = entry.shift;
        document.getElementById('income-liters').value = entry.liters;
        document.getElementById('income-fat').value = entry.fat;
        document.getElementById('income-snf').value = entry.snf;
        document.getElementById('income-rate').value = entry.rate;
        document.getElementById('income-submit-btn').innerHTML = '<span>💾 Update Entry</span>';
        document.getElementById('income-cancel-btn').style.display = 'inline-flex';
        navigateTo('income');
        document.getElementById('income-form').scrollIntoView({ behavior: 'smooth' });
    }

    function deleteIncome(id) {
        if (!confirm('Delete this income entry?')) return;
        incomeEntries = incomeEntries.filter(e => e.id !== id);
        saveData(STORAGE_KEYS.income, incomeEntries);
        showToast('Entry deleted', 'error');
        refreshAll();
    }

    // ===== Expense CRUD =====
    function setupExpenseForms() {
        const form = document.getElementById('expense-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const entry = {
                id: editingExpenseId || uuid(),
                date: document.getElementById('expense-date').value,
                category: document.getElementById('expense-category').value,
                cow: document.getElementById('expense-cow').value.trim(),
                amount: parseFloat(document.getElementById('expense-amount').value) || 0,
                notes: document.getElementById('expense-notes').value.trim()
            };

            if (editingExpenseId) {
                const idx = expenseEntries.findIndex(e => e.id === editingExpenseId);
                if (idx !== -1) expenseEntries[idx] = entry;
                editingExpenseId = null;
                document.getElementById('expense-submit-btn').innerHTML = '<span>+ Add Expense</span>';
                document.getElementById('expense-cancel-btn').style.display = 'none';
                showToast('Expense updated!');
            } else {
                expenseEntries.push(entry);
                showToast('Expense added!');
            }

            saveData(STORAGE_KEYS.expenses, expenseEntries);
            form.reset();
            document.getElementById('expense-date').value = new Date().toISOString().split('T')[0];
            refreshAll();
        });

        document.getElementById('expense-cancel-btn').addEventListener('click', () => {
            editingExpenseId = null;
            document.getElementById('expense-form').reset();
            document.getElementById('expense-date').value = new Date().toISOString().split('T')[0];
            document.getElementById('expense-submit-btn').innerHTML = '<span>+ Add Expense</span>';
            document.getElementById('expense-cancel-btn').style.display = 'none';
        });
    }

    function renderExpenseTable() {
        const filtered = filterByMonth(expenseEntries).sort((a, b) => b.date.localeCompare(a.date));
        const tbody = document.getElementById('expense-tbody');
        const emptyMsg = document.getElementById('expense-empty-msg');
        const countEl = document.getElementById('expense-count');

        countEl.textContent = `${filtered.length} records`;

        if (filtered.length === 0) {
            tbody.innerHTML = '';
            emptyMsg.classList.remove('hidden');
            return;
        }
        emptyMsg.classList.add('hidden');

        tbody.innerHTML = filtered.map(e => `
            <tr>
                <td>${formatDate(e.date)}</td>
                <td>${getCategoryBadge(e.category)}</td>
                <td>${e.cow || '-'}</td>
                <td class="td-amount">${fmt(e.amount)}</td>
                <td>${e.notes || '-'}</td>
                <td class="td-actions">
                    <button class="btn btn-edit" onclick="window.ksApp.editExpense('${e.id}')">✏️</button>
                    <button class="btn btn-danger" onclick="window.ksApp.deleteExpense('${e.id}')">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    function getCategoryBadge(cat) {
        const icons = { Fodder: '🌾', Medical: '💊', Labor: '👷', Electricity: '⚡', Other: '📦' };
        return `${icons[cat] || '📦'} ${cat}`;
    }

    function editExpense(id) {
        const entry = expenseEntries.find(e => e.id === id);
        if (!entry) return;
        editingExpenseId = id;
        document.getElementById('expense-date').value = entry.date;
        document.getElementById('expense-category').value = entry.category;
        document.getElementById('expense-cow').value = entry.cow;
        document.getElementById('expense-amount').value = entry.amount;
        document.getElementById('expense-notes').value = entry.notes;
        document.getElementById('expense-submit-btn').innerHTML = '<span>💾 Update Expense</span>';
        document.getElementById('expense-cancel-btn').style.display = 'inline-flex';
        navigateTo('expenses');
        document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth' });
    }

    function deleteExpense(id) {
        if (!confirm('Delete this expense entry?')) return;
        expenseEntries = expenseEntries.filter(e => e.id !== id);
        saveData(STORAGE_KEYS.expenses, expenseEntries);
        showToast('Expense deleted', 'error');
        refreshAll();
    }

    // ===== Category Stats =====
    function renderCategoryStats() {
        const filtered = filterByMonth(expenseEntries);
        const cats = ['Fodder', 'Medical', 'Labor', 'Electricity', 'Other'];
        cats.forEach(cat => {
            const total = filtered.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
            const el = document.getElementById(`cat-${cat.toLowerCase()}`);
            if (el) el.textContent = fmtShort(total);
        });
    }

    // ===== Cow Name Datalist =====
    function updateCowDatalist() {
        const cows = [...new Set(incomeEntries.map(e => e.cow).filter(Boolean))];
        ['cow-names-list', 'cow-names-list-exp'].forEach(id => {
            const dl = document.getElementById(id);
            if (dl) dl.innerHTML = cows.map(c => `<option value="${c}">`).join('');
        });
    }

    // ===== Dashboard =====
    function refreshDashboard() {
        const incFiltered = filterByMonth(incomeEntries);
        const expFiltered = filterByMonth(expenseEntries);

        const totalIncome = incFiltered.reduce((s, e) => s + (e.amount || 0), 0);
        const totalLiters = incFiltered.reduce((s, e) => s + (e.liters || 0), 0);
        const totalExpenses = expFiltered.reduce((s, e) => s + (e.amount || 0), 0);
        const netProfit = totalIncome - totalExpenses;
        const profitPerLiter = totalLiters > 0 ? netProfit / totalLiters : 0;
        const cows = [...new Set(incFiltered.map(e => e.cow).filter(Boolean))];

        // Period label
        if (selectedMonth) {
            const [y, m] = selectedMonth.split('-');
            const monthName = new Date(y, parseInt(m) - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
            document.getElementById('dashboard-period-label').textContent = `Overview for ${monthName}`;
        }

        // Cards
        document.getElementById('dash-total-income').textContent = fmt(totalIncome);
        document.getElementById('dash-total-liters').textContent = `${totalLiters.toFixed(1)} liters sold`;
        document.getElementById('dash-total-expenses').textContent = fmt(totalExpenses);
        document.getElementById('dash-expense-entries').textContent = `${expFiltered.length} entries`;
        document.getElementById('dash-net-profit').textContent = fmt(netProfit);
        document.getElementById('dash-profit-per-liter').textContent = `${fmt(profitPerLiter)} per liter`;
        document.getElementById('dash-cow-count').textContent = cows.length;

        // Top cow
        if (cows.length > 0) {
            const cowProfits = getCowAnalysis(incFiltered, expFiltered);
            if (cowProfits.length > 0) {
                document.getElementById('dash-top-cow').textContent = `Top: ${cowProfits[0].name}`;
            }
        } else {
            document.getElementById('dash-top-cow').textContent = '-';
        }

        // Health banner
        const banner = document.getElementById('health-banner');
        banner.classList.remove('profitable', 'loss', 'neutral');

        if (incFiltered.length === 0 && expFiltered.length === 0) {
            banner.classList.add('neutral');
            document.getElementById('health-icon').textContent = '📊';
            document.getElementById('health-title').textContent = 'Financial Health: No Data';
            document.getElementById('health-subtitle').textContent = 'Start entering your milk slips and expenses';
        } else if (netProfit >= 0) {
            banner.classList.add('profitable');
            document.getElementById('health-icon').textContent = '✅';
            document.getElementById('health-title').textContent = 'Financial Health: Profitable';
            document.getElementById('health-subtitle').textContent = `You are making ${fmt(profitPerLiter)} profit per liter`;
        } else {
            banner.classList.add('loss');
            document.getElementById('health-icon').textContent = '⚠️';
            document.getElementById('health-title').textContent = 'Financial Health: At Loss';
            document.getElementById('health-subtitle').textContent = `You are losing ${fmt(Math.abs(profitPerLiter))} per liter`;
        }

        // Tips
        generateTips(totalIncome, totalExpenses, expFiltered, totalLiters);

        // Dashboard charts
        renderDashboardCharts(expFiltered, incFiltered);
    }

    function generateTips(totalIncome, totalExpenses, expenses, totalLiters) {
        const tipsList = document.getElementById('tips-list');
        const tips = [];

        if (totalIncome === 0 && totalExpenses === 0) {
            tipsList.innerHTML = '<li>Start entering your income and expenses to get personalized tips!</li>';
            return;
        }

        const catTotals = {};
        expenses.forEach(e => {
            catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
        });

        if (catTotals.Fodder && catTotals.Fodder > totalExpenses * 0.5) {
            tips.push('Fodder costs are over 50% of your expenses. Consider switching to home-grown fodder like Napier grass or Azolla to reduce costs.');
        }
        if (catTotals.Medical && catTotals.Medical > totalExpenses * 0.2) {
            tips.push('Medical costs are high. Regular vaccination and deworming schedules can reduce emergency vet visits.');
        }
        if (totalLiters > 0 && totalIncome / totalLiters < 30) {
            tips.push('Your rate per liter seems low. Check if improving Fat% through better feed can increase your per-liter payment.');
        }
        if (totalExpenses > totalIncome && totalIncome > 0) {
            tips.push('You are currently at a loss. Review which cows are underperforming in the Cow Analysis section.');
        }
        if (catTotals.Labor && catTotals.Labor > totalExpenses * 0.25) {
            tips.push('Labor costs are significant. Consider family labor or shared arrangements with neighboring farmers.');
        }
        if (tips.length === 0) {
            tips.push('Your dairy operation looks healthy! Keep maintaining regular records for better insights.');
            tips.push('Consider tracking individual cow expenses for more granular profitability analysis.');
        }

        tipsList.innerHTML = tips.map(t => `<li>${t}</li>`).join('');
    }

    // ===== Cow Analysis =====
    function getCowAnalysis(incFiltered, expFiltered) {
        const cowNames = [...new Set(incFiltered.map(e => e.cow).filter(Boolean))];
        return cowNames.map(name => {
            const cowIncome = incFiltered.filter(e => e.cow === name);
            const cowExpense = expFiltered.filter(e => e.cow === name);
            const totalInc = cowIncome.reduce((s, e) => s + (e.amount || 0), 0);
            const totalLiters = cowIncome.reduce((s, e) => s + (e.liters || 0), 0);
            const avgFat = cowIncome.length > 0 ? cowIncome.reduce((s, e) => s + e.fat, 0) / cowIncome.length : 0;
            const totalExp = cowExpense.reduce((s, e) => s + (e.amount || 0), 0);
            const profit = totalInc - totalExp;
            const profitPerLiter = totalLiters > 0 ? profit / totalLiters : 0;
            return { name, totalIncome: totalInc, totalLiters, avgFat, totalExpenses: totalExp, profit, profitPerLiter };
        }).sort((a, b) => b.profit - a.profit);
    }

    function renderCowAnalysis() {
        const incFiltered = filterByMonth(incomeEntries);
        const expFiltered = filterByMonth(expenseEntries);
        const cows = getCowAnalysis(incFiltered, expFiltered);
        const grid = document.getElementById('cow-cards-grid');
        const emptyState = document.getElementById('cow-empty-state');

        if (cows.length === 0) {
            grid.innerHTML = '';
            grid.appendChild(emptyState);
            emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        const maxProfit = Math.max(...cows.map(c => Math.abs(c.profit)), 1);

        grid.innerHTML = cows.map((cow, idx) => `
            <div class="cow-card ${idx === 0 ? 'top-cow' : ''}">
                <div class="cow-card-header">
                    <div class="cow-avatar">🐄</div>
                    <div>
                        <div class="cow-name">${cow.name}</div>
                        <div class="cow-rank">Rank #${idx + 1} of ${cows.length}</div>
                    </div>
                </div>
                <div class="cow-stats">
                    <div class="cow-stat">
                        <span class="cow-stat-label">Total Liters</span>
                        <span class="cow-stat-value neutral-val">${cow.totalLiters.toFixed(1)}</span>
                    </div>
                    <div class="cow-stat">
                        <span class="cow-stat-label">Avg Fat%</span>
                        <span class="cow-stat-value neutral-val">${cow.avgFat.toFixed(1)}%</span>
                    </div>
                    <div class="cow-stat">
                        <span class="cow-stat-label">Income</span>
                        <span class="cow-stat-value positive">${fmtShort(cow.totalIncome)}</span>
                    </div>
                    <div class="cow-stat">
                        <span class="cow-stat-label">Expenses</span>
                        <span class="cow-stat-value negative">${fmtShort(cow.totalExpenses)}</span>
                    </div>
                    <div class="cow-stat">
                        <span class="cow-stat-label">Net Profit</span>
                        <span class="cow-stat-value ${cow.profit >= 0 ? 'positive' : 'negative'}">${fmtShort(cow.profit)}</span>
                    </div>
                    <div class="cow-stat">
                        <span class="cow-stat-label">Profit/Liter</span>
                        <span class="cow-stat-value ${cow.profitPerLiter >= 0 ? 'positive' : 'negative'}">${fmt(cow.profitPerLiter)}</span>
                    </div>
                </div>
                <div class="cow-profit-bar">
                    <div class="cow-profit-fill ${cow.profit >= 0 ? 'positive' : 'negative'}"
                         style="width: ${Math.min((Math.abs(cow.profit) / maxProfit) * 100, 100)}%"></div>
                </div>
            </div>
        `).join('');
    }

    // ===== Charts =====
    const chartColors = {
        Fodder: '#3fb950',
        Medical: '#f85149',
        Labor: '#58a6ff',
        Electricity: '#e8c547',
        Other: '#bc8cff'
    };

    function renderDashboardCharts(expFiltered, incFiltered) {
        // Pie chart
        const catTotals = {};
        expFiltered.forEach(e => {
            catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
        });
        const cats = Object.keys(catTotals);

        const pieEmpty = document.getElementById('dash-pie-empty');
        const pieCanvas = document.getElementById('dash-pie-chart');

        if (cats.length === 0) {
            pieEmpty.classList.remove('hidden');
            pieCanvas.style.display = 'none';
            if (dashPieChart) { dashPieChart.destroy(); dashPieChart = null; }
        } else {
            pieEmpty.classList.add('hidden');
            pieCanvas.style.display = 'block';
            if (dashPieChart) dashPieChart.destroy();
            dashPieChart = new Chart(pieCanvas, {
                type: 'doughnut',
                data: {
                    labels: cats,
                    datasets: [{
                        data: cats.map(c => catTotals[c]),
                        backgroundColor: cats.map(c => chartColors[c] || '#888'),
                        borderWidth: 0,
                        hoverOffset: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { color: '#8b949e', font: { family: 'Inter', size: 12 }, padding: 16 }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `${ctx.label}: ₹${ctx.parsed.toLocaleString('en-IN')}`
                            }
                        }
                    },
                    cutout: '65%'
                }
            });
        }

        // Bar chart - Daily income vs expense
        const barEmpty = document.getElementById('dash-bar-empty');
        const barCanvas = document.getElementById('dash-bar-chart');
        const allDates = [...new Set([...incFiltered.map(e => e.date), ...expFiltered.map(e => e.date)])].sort();

        if (allDates.length === 0) {
            barEmpty.classList.remove('hidden');
            barCanvas.style.display = 'none';
            if (dashBarChart) { dashBarChart.destroy(); dashBarChart = null; }
        } else {
            barEmpty.classList.add('hidden');
            barCanvas.style.display = 'block';

            const dailyIncome = allDates.map(d => incFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0));
            const dailyExpense = allDates.map(d => expFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0));

            if (dashBarChart) dashBarChart.destroy();
            dashBarChart = new Chart(barCanvas, {
                type: 'bar',
                data: {
                    labels: allDates.map(d => formatDateShort(d)),
                    datasets: [
                        {
                            label: 'Income',
                            data: dailyIncome,
                            backgroundColor: 'rgba(63, 185, 80, 0.7)',
                            borderRadius: 4,
                            barPercentage: 0.7
                        },
                        {
                            label: 'Expense',
                            data: dailyExpense,
                            backgroundColor: 'rgba(248, 81, 73, 0.7)',
                            borderRadius: 4,
                            barPercentage: 0.7
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { color: '#8b949e', font: { family: 'Inter', size: 12 }, padding: 16 }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#6e7681', font: { size: 10 } }, grid: { color: 'rgba(48,54,61,0.3)' } },
                        y: { ticks: { color: '#6e7681', callback: v => '₹' + v }, grid: { color: 'rgba(48,54,61,0.3)' } }
                    }
                }
            });
        }
    }

    function renderAnalyticsCharts() {
        const incFiltered = filterByMonth(incomeEntries);
        const expFiltered = filterByMonth(expenseEntries);

        // 1. Pie chart (expense breakdown)
        const catTotals = {};
        expFiltered.forEach(e => { catTotals[e.category] = (catTotals[e.category] || 0) + e.amount; });
        const cats = Object.keys(catTotals);

        const pieEmpty = document.getElementById('analytics-pie-empty');
        const pieCanvas = document.getElementById('analytics-pie-chart');

        if (cats.length === 0) {
            pieEmpty.classList.remove('hidden'); pieCanvas.style.display = 'none';
            if (analyticsPieChart) { analyticsPieChart.destroy(); analyticsPieChart = null; }
        } else {
            pieEmpty.classList.add('hidden'); pieCanvas.style.display = 'block';
            if (analyticsPieChart) analyticsPieChart.destroy();
            analyticsPieChart = new Chart(pieCanvas, {
                type: 'doughnut',
                data: {
                    labels: cats,
                    datasets: [{
                        data: cats.map(c => catTotals[c]),
                        backgroundColor: cats.map(c => chartColors[c] || '#888'),
                        borderWidth: 0, hoverOffset: 8
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false, cutout: '60%',
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#8b949e', font: { family: 'Inter', size: 12 }, padding: 16 } },
                        tooltip: { callbacks: { label: ctx => `${ctx.label}: ₹${ctx.parsed.toLocaleString('en-IN')}` } }
                    }
                }
            });
        }

        // 2. Bar chart (income vs expense by day)
        const barEmpty = document.getElementById('analytics-bar-empty');
        const barCanvas = document.getElementById('analytics-bar-chart');
        const allDates = [...new Set([...incFiltered.map(e => e.date), ...expFiltered.map(e => e.date)])].sort();

        if (allDates.length === 0) {
            barEmpty.classList.remove('hidden'); barCanvas.style.display = 'none';
            if (analyticsBarChart) { analyticsBarChart.destroy(); analyticsBarChart = null; }
        } else {
            barEmpty.classList.add('hidden'); barCanvas.style.display = 'block';
            const dailyIncome = allDates.map(d => incFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0));
            const dailyExpense = allDates.map(d => expFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0));
            if (analyticsBarChart) analyticsBarChart.destroy();
            analyticsBarChart = new Chart(barCanvas, {
                type: 'bar',
                data: {
                    labels: allDates.map(d => formatDateShort(d)),
                    datasets: [
                        { label: 'Income', data: dailyIncome, backgroundColor: 'rgba(63,185,80,0.7)', borderRadius: 4 },
                        { label: 'Expense', data: dailyExpense, backgroundColor: 'rgba(248,81,73,0.7)', borderRadius: 4 }
                    ]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { color: '#8b949e', font: { family: 'Inter', size: 12 } } } },
                    scales: {
                        x: { ticks: { color: '#6e7681', font: { size: 10 } }, grid: { color: 'rgba(48,54,61,0.3)' } },
                        y: { ticks: { color: '#6e7681', callback: v => '₹' + v }, grid: { color: 'rgba(48,54,61,0.3)' } }
                    }
                }
            });
        }

        // 3. Line chart (profit trend)
        const lineEmpty = document.getElementById('analytics-line-empty');
        const lineCanvas = document.getElementById('analytics-line-chart');

        if (allDates.length === 0) {
            lineEmpty.classList.remove('hidden'); lineCanvas.style.display = 'none';
            if (analyticsLineChart) { analyticsLineChart.destroy(); analyticsLineChart = null; }
        } else {
            lineEmpty.classList.add('hidden'); lineCanvas.style.display = 'block';
            let cumProfit = 0;
            const profitPoints = allDates.map(d => {
                const dayInc = incFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0);
                const dayExp = expFiltered.filter(e => e.date === d).reduce((s, e) => s + e.amount, 0);
                cumProfit += dayInc - dayExp;
                return cumProfit;
            });
            if (analyticsLineChart) analyticsLineChart.destroy();
            analyticsLineChart = new Chart(lineCanvas, {
                type: 'line',
                data: {
                    labels: allDates.map(d => formatDateShort(d)),
                    datasets: [{
                        label: 'Cumulative Profit',
                        data: profitPoints,
                        borderColor: '#e8c547',
                        backgroundColor: 'rgba(232,197,71,0.1)',
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#e8c547',
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { color: '#8b949e', font: { family: 'Inter', size: 12 } } } },
                    scales: {
                        x: { ticks: { color: '#6e7681', font: { size: 10 } }, grid: { color: 'rgba(48,54,61,0.3)' } },
                        y: { ticks: { color: '#6e7681', callback: v => '₹' + v }, grid: { color: 'rgba(48,54,61,0.3)' } }
                    }
                }
            });
        }

        // 4. Cow comparison bar chart
        const cowEmpty = document.getElementById('analytics-cow-empty');
        const cowCanvas = document.getElementById('analytics-cow-chart');
        const cowAnalysis = getCowAnalysis(incFiltered, expFiltered);

        if (cowAnalysis.length === 0) {
            cowEmpty.classList.remove('hidden'); cowCanvas.style.display = 'none';
            if (analyticsCowChart) { analyticsCowChart.destroy(); analyticsCowChart = null; }
        } else {
            cowEmpty.classList.add('hidden'); cowCanvas.style.display = 'block';
            if (analyticsCowChart) analyticsCowChart.destroy();
            analyticsCowChart = new Chart(cowCanvas, {
                type: 'bar',
                data: {
                    labels: cowAnalysis.map(c => c.name),
                    datasets: [
                        { label: 'Income', data: cowAnalysis.map(c => c.totalIncome), backgroundColor: 'rgba(63,185,80,0.7)', borderRadius: 4 },
                        { label: 'Expenses', data: cowAnalysis.map(c => c.totalExpenses), backgroundColor: 'rgba(248,81,73,0.7)', borderRadius: 4 },
                        { label: 'Profit', data: cowAnalysis.map(c => c.profit), backgroundColor: 'rgba(232,197,71,0.7)', borderRadius: 4 }
                    ]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { color: '#8b949e', font: { family: 'Inter', size: 12 } } } },
                    scales: {
                        x: { ticks: { color: '#6e7681' }, grid: { color: 'rgba(48,54,61,0.3)' } },
                        y: { ticks: { color: '#6e7681', callback: v => '₹' + v }, grid: { color: 'rgba(48,54,61,0.3)' } }
                    }
                }
            });
        }
    }

    // ===== Report =====
    function refreshReport() {
        const incFiltered = filterByMonth(incomeEntries);
        const expFiltered = filterByMonth(expenseEntries);

        const totalIncome = incFiltered.reduce((s, e) => s + (e.amount || 0), 0);
        const totalLiters = incFiltered.reduce((s, e) => s + (e.liters || 0), 0);
        const avgFat = incFiltered.length > 0 ? incFiltered.reduce((s, e) => s + e.fat, 0) / incFiltered.length : 0;
        const totalExpenses = expFiltered.reduce((s, e) => s + (e.amount || 0), 0);
        const netProfit = totalIncome - totalExpenses;
        const profitPerLiter = totalLiters > 0 ? netProfit / totalLiters : 0;

        // Period
        if (selectedMonth) {
            const [y, m] = selectedMonth.split('-');
            const monthName = new Date(y, parseInt(m) - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
            document.getElementById('report-period').textContent = monthName;
        }

        // Health badge
        const healthEl = document.getElementById('report-health');
        if (netProfit >= 0) {
            healthEl.innerHTML = '<span class="report-health-badge profit">✅ PROFITABLE</span>';
        } else {
            healthEl.innerHTML = '<span class="report-health-badge loss">⚠️ AT LOSS</span>';
        }

        // Stats
        document.getElementById('report-income').textContent = fmt(totalIncome);
        document.getElementById('report-expenses').textContent = fmt(totalExpenses);
        document.getElementById('report-profit').textContent = fmt(netProfit);
        document.getElementById('report-liters').textContent = totalLiters.toFixed(1);
        document.getElementById('report-avg-fat').textContent = avgFat.toFixed(1) + '%';
        document.getElementById('report-ppl').textContent = fmt(profitPerLiter);

        // Expense breakdown table
        const catTotals = {};
        expFiltered.forEach(e => { catTotals[e.category] = (catTotals[e.category] || 0) + e.amount; });
        const expTbody = document.getElementById('report-expense-tbody');
        if (Object.keys(catTotals).length === 0) {
            expTbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#999">No expenses</td></tr>';
        } else {
            expTbody.innerHTML = Object.entries(catTotals).map(([cat, amt]) => `
                <tr>
                    <td>${cat}</td>
                    <td>${fmt(amt)}</td>
                    <td>${totalExpenses > 0 ? ((amt / totalExpenses) * 100).toFixed(1) : 0}%</td>
                </tr>
            `).join('');
        }

        // Cow table
        const cowAnalysis = getCowAnalysis(incFiltered, expFiltered);
        const cowTbody = document.getElementById('report-cow-tbody');
        if (cowAnalysis.length === 0) {
            cowTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#999">No cow data</td></tr>';
        } else {
            cowTbody.innerHTML = cowAnalysis.map(c => `
                <tr>
                    <td>${c.name}</td>
                    <td>${c.totalLiters.toFixed(1)}</td>
                    <td>${fmt(c.totalIncome)}</td>
                    <td>${fmt(c.totalExpenses)}</td>
                    <td style="color:${c.profit >= 0 ? '#2ea043' : '#d63031'};font-weight:700">${fmt(c.profit)}</td>
                </tr>
            `).join('');
        }

        // Gen date
        document.getElementById('report-gen-date').textContent = new Date().toLocaleDateString('en-IN', {
            day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    }

    // ===== Export =====
    function setupExport() {
        document.getElementById('export-pdf-btn').addEventListener('click', async () => {
            showToast('Generating PDF...', 'info');
            try {
                const sheet = document.getElementById('report-sheet');
                const canvas = await html2canvas(sheet, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
                const imgData = canvas.toDataURL('image/png');
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF('p', 'mm', 'a4');
                const pdfW = pdf.internal.pageSize.getWidth();
                const pdfH = (canvas.height * pdfW) / canvas.width;
                pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
                pdf.save(`KsheeraSagara_Report_${selectedMonth}.pdf`);
                showToast('PDF downloaded!');
            } catch (err) {
                showToast('Error generating PDF', 'error');
                console.error(err);
            }
        });

        document.getElementById('export-image-btn').addEventListener('click', async () => {
            showToast('Generating image...', 'info');
            try {
                const sheet = document.getElementById('report-sheet');
                const canvas = await html2canvas(sheet, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
                const link = document.createElement('a');
                link.download = `KsheeraSagara_Report_${selectedMonth}.png`;
                link.href = canvas.toDataURL('image/png');
                link.click();
                showToast('Image downloaded!');
            } catch (err) {
                showToast('Error generating image', 'error');
                console.error(err);
            }
        });
    }

    // ===== Modal (unused advanced edit - reserved for future) =====
    function setupModal() {
        document.getElementById('modal-close').addEventListener('click', closeModal);
        document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) closeModal();
        });
    }

    function closeModal() {
        document.getElementById('modal-overlay').classList.remove('active');
    }

    // ===== Helpers =====
    function formatDate(dateStr) {
        if (!dateStr) return '-';
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function formatDateShort(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    }

    // ===== Refresh =====
    function refreshSection(section) {
        switch (section) {
            case 'dashboard': refreshDashboard(); break;
            case 'income': renderIncomeTable(); break;
            case 'expenses': renderExpenseTable(); renderCategoryStats(); break;
            case 'cow-analysis': renderCowAnalysis(); break;
            case 'analytics': renderAnalyticsCharts(); break;
            case 'report': refreshReport(); break;
        }
    }

    function refreshAll() {
        updateCowDatalist();
        refreshSection(currentSection);
    }

    // ===== Expose for inline handlers =====
    window.ksApp = {
        editIncome,
        deleteIncome,
        editExpense,
        deleteExpense
    };

    // ===== Start =====
    document.addEventListener('DOMContentLoaded', init);

})();