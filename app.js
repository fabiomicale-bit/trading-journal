// Custom format date implementation to avoid complex libraries
function formatDate(dateString) {
    const d = new Date(dateString);
    return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Generate unique ID
function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

class TradingJournal {
    constructor() {
        this.trades = [];
        this.loadData();

        // Form elements
        this.form = document.getElementById('trade-form');
        this.tableBody = document.getElementById('trade-body');

        // Stats elements
        this.totalPnlEl = document.getElementById('total-pnl');
        this.winRateEl = document.getElementById('win-rate');
        this.totalTradesEl = document.getElementById('total-trades');

        // Other UI
        this.clearBtn = document.getElementById('clear-data-btn');

        // Bind events
        this.form.addEventListener('submit', this.handleAddTrade.bind(this));
        this.clearBtn.addEventListener('click', this.handleClearData.bind(this));

        // Event delegation for delete buttons
        this.tableBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.delete-btn');
            if (btn) {
                const id = btn.getAttribute('data-id');
                this.deleteTrade(id);
            }
        });

        // Listen for input changes to calculate RR dynamically
        document.getElementById('entry').addEventListener('input', () => this.calculateRR());
        document.getElementById('sl').addEventListener('input', () => this.calculateRR());
        document.getElementById('tp').addEventListener('input', () => this.calculateRR());

        // Listen for direction changes to calculate RR dynamically
        document.getElementById('buy').addEventListener('change', () => this.calculateRR());
        document.getElementById('sell').addEventListener('change', () => this.calculateRR());

        // Listen for P&L changes to calculate Actual R
        document.getElementById('pnl').addEventListener('input', () => this.calculateActualR());
        document.getElementById('risk-usd').addEventListener('input', () => this.calculateActualR());

        // Initialize Chart
        this.chart = null;

        // Pre-fill date to current local time
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        document.getElementById('date').value = now.toISOString().slice(0, 16);

        // Initial render
        this.render();
    }

    loadData() {
        const stored = localStorage.getItem('eurusd-h1-journal');
        if (stored) {
            this.trades = JSON.parse(stored);
        }
    }

    calculateRR() {
        const entry = parseFloat(document.getElementById('entry').value);
        const sl = parseFloat(document.getElementById('sl').value);
        const tp = parseFloat(document.getElementById('tp').value);
        const isBuy = document.getElementById('buy').checked;

        if (isNaN(entry) || isNaN(sl) || isNaN(tp)) return;

        let riskPips = 0;
        let rewardPips = 0;

        // Note: For EURUSD, 1 pip = 0.0001
        if (isBuy) {
            riskPips = (entry - sl) * 10000;
            rewardPips = (tp - entry) * 10000;
        } else {
            riskPips = (sl - entry) * 10000;
            rewardPips = (entry - tp) * 10000;
        }

        const ratio = riskPips > 0 ? (rewardPips / riskPips).toFixed(2) : 0;

        document.getElementById('risk-pips').textContent = Math.abs(riskPips).toFixed(1);
        document.getElementById('reward-pips').textContent = Math.abs(rewardPips).toFixed(1);
        document.getElementById('rr-ratio').textContent = ratio;
    }

    calculateActualR() {
        const pnl = parseFloat(document.getElementById('pnl').value);
        const riskUsd = parseFloat(document.getElementById('risk-usd').value);
        const actualREl = document.getElementById('actual-r');

        if (isNaN(pnl) || isNaN(riskUsd) || riskUsd === 0) {
            actualREl.value = '0.00';
            actualREl.style.color = 'var(--text-main)';
            return;
        }

        const actualR = (pnl / riskUsd).toFixed(2);
        actualREl.value = actualR;

        if (actualR > 0) actualREl.style.color = 'var(--win)';
        else if (actualR < 0) actualREl.style.color = 'var(--loss)';
        else actualREl.style.color = 'var(--text-main)';
    }

    saveData() {
        localStorage.setItem('eurusd-h1-journal', JSON.stringify(this.trades));
        this.render();
    }

    handleAddTrade(e) {
        e.preventDefault();

        // Collect form data
        const direction = document.querySelector('input[name="direction"]:checked').value;
        const pnlInput = document.getElementById('pnl').value;

        const trade = {
            id: generateId(),
            date: document.getElementById('date').value,
            direction: direction,
            setup: document.getElementById('setup').value,
            grade: document.getElementById('grade').value,
            entry: parseFloat(document.getElementById('entry').value),
            sl: parseFloat(document.getElementById('sl').value),
            tp: parseFloat(document.getElementById('tp').value),
            result: document.getElementById('result').value,
            riskUsd: parseFloat(document.getElementById('risk-usd').value),
            pnl: pnlInput ? parseFloat(pnlInput) : 0,
            actualR: parseFloat(document.getElementById('actual-r').value) || 0,
            notes: document.getElementById('notes').value
        };

        this.trades.unshift(trade); // Add to beginning of array
        this.saveData();

        // Show success briefly
        const submitBtn = this.form.querySelector('.submit-btn');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Trade Added!';
        submitBtn.style.backgroundColor = 'var(--win)';

        setTimeout(() => {
            submitBtn.textContent = originalText;
            submitBtn.style.backgroundColor = '';
            // Reset only specific fields, leave sl/tp for easy duplicate entries if needed
            document.getElementById('pnl').value = '';
            document.getElementById('actual-r').value = '0.00';
            document.getElementById('actual-r').style.color = 'var(--text-main)';
            document.getElementById('result').value = 'Pending';
            document.getElementById('notes').value = '';

            // Update time to now
            const now = new Date();
            now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
            document.getElementById('date').value = now.toISOString().slice(0, 16);
        }, 1500);
    }

    deleteTrade(id) {
        if (confirm('Are you sure you want to delete this trade?')) {
            this.trades = this.trades.filter(t => t.id !== id);
            this.saveData();
        }
    }

    handleClearData() {
        if (this.trades.length === 0) return;

        if (confirm('WARNING: This will delete ALL your trade data. Are you sure?')) {
            this.trades = [];
            this.saveData();
        }
    }

    updateStats() {
        const totalREl = document.getElementById('total-r');
        const avgWinEl = document.getElementById('avg-win');
        const avgLossEl = document.getElementById('avg-loss');
        const expectancyEl = document.getElementById('expectancy');
        const profitFactorEl = document.getElementById('profit-factor');
        const maxDdEl = document.getElementById('max-dd');

        if (this.trades.length === 0) {
            this.totalPnlEl.textContent = '$0.00';
            this.totalPnlEl.className = 'stat-value neutral';
            this.winRateEl.textContent = '0.0%';
            totalREl.textContent = '0.00 R';
            totalREl.className = 'stat-value neutral';
            avgWinEl.textContent = '0.00';
            avgLossEl.textContent = '0.00';
            expectancyEl.textContent = '0.00';
            expectancyEl.className = 'stat-value neutral';
            profitFactorEl.textContent = '0.00';
            maxDdEl.textContent = '0.00';
            this.updateChart([]);
            return;
        }

        const closedTrades = this.trades.filter(t => t.result !== 'Pending');
        const wins = closedTrades.filter(t => t.result === 'Win' || t.actualR > 0);
        const losses = closedTrades.filter(t => t.result === 'Loss' || t.actualR < 0);

        // Basic Stats
        const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) : 0;
        const totalPnl = this.trades.reduce((sum, trade) => sum + (trade.pnl || 0), 0);
        const totalR = closedTrades.reduce((sum, t) => sum + (t.actualR || 0), 0);

        // Advanced Averages
        const avgRWin = wins.length > 0 ? wins.reduce((sum, t) => sum + t.actualR, 0) / wins.length : 0;
        const avgRLoss = losses.length > 0 ? losses.reduce((sum, t) => sum + t.actualR, 0) / losses.length : 0;

        // Expectancy
        const lossRate = closedTrades.length > 0 ? (losses.length / closedTrades.length) : 0;
        const expectancy = (winRate * avgRWin) + (lossRate * avgRLoss);

        // Profit Factor
        const grossProfit = wins.reduce((sum, t) => sum + t.actualR, 0);
        const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.actualR, 0));
        const profitFactor = grossLoss > 0 ? (grossProfit / grossLoss) : (grossProfit > 0 ? '∞' : 0);

        // Max Drawdown (R) - calculated over equity curve
        let peak = 0;
        let maxDd = 0;
        let cumulativeR = 0;
        const equityData = [];

        // Need to iterate chronologically (reverse of trades array which is newest first)
        const chronologicalTrades = [...closedTrades].reverse();

        chronologicalTrades.forEach((t, index) => {
            cumulativeR += (t.actualR || 0);
            equityData.push({ x: index + 1, y: cumulativeR });

            if (cumulativeR > peak) peak = cumulativeR;
            const dd = peak - cumulativeR;
            if (dd > maxDd) maxDd = dd;
        });

        // Update DOM
        this.winRateEl.textContent = `${(winRate * 100).toFixed(1)}%`;
        totalREl.textContent = `${totalR > 0 ? '+' : ''}${totalR.toFixed(2)} R`;
        avgWinEl.textContent = avgRWin.toFixed(2);
        avgLossEl.textContent = avgRLoss.toFixed(2);
        expectancyEl.textContent = expectancy.toFixed(2);
        profitFactorEl.textContent = profitFactor === '∞' ? '∞' : profitFactor.toFixed(2);
        maxDdEl.textContent = `-${maxDd.toFixed(2)}`;

        // Format PnL
        this.totalPnlEl.textContent = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(totalPnl);

        // Colors
        this.totalPnlEl.className = 'stat-value ' + (totalPnl > 0 ? 'positive' : (totalPnl < 0 ? 'negative' : 'neutral'));
        totalREl.className = 'stat-value ' + (totalR > 0 ? 'positive' : (totalR < 0 ? 'negative' : 'neutral'));
        expectancyEl.className = 'stat-value ' + (expectancy > 0 ? 'positive' : (expectancy < 0 ? 'negative' : 'neutral'));
        profitFactorEl.className = 'stat-value ' + ((profitFactor > 1 || profitFactor === '∞') ? 'positive' : 'negative');

        this.updateChart(equityData);
    }

    updateChart(data) {
        const ctx = document.getElementById('equity-chart').getContext('2d');

        if (this.chart) {
            this.chart.destroy();
        }

        if (data.length === 0) return;

        // Chart configuration with dark mode aesthetics
        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.map(d => `Trade ${d.x}`),
                datasets: [{
                    label: 'Cumulative R',
                    data: data.map(d => d.y),
                    borderColor: '#3b82f6', // primary blue
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.1,
                    pointBackgroundColor: '#1e293b',
                    pointBorderColor: '#3b82f6',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(51, 65, 85, 0.5)' }, // border-color
                        ticks: { color: '#94a3b8' } // text-muted
                    },
                    y: {
                        grid: { color: 'rgba(51, 65, 85, 0.5)' },
                        ticks: { color: '#94a3b8' }
                    }
                }
            }
        });
    }

    render() {
        this.updateStats();

        if (this.trades.length === 0) {
            this.tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state">
                        <p>No trades logged yet. Add your first trade using the form.</p>
                    </td>
                </tr>
            `;
            return;
        }

        this.tableBody.innerHTML = '';

        this.trades.forEach(trade => {
            const tr = document.createElement('tr');

            // Format numbers nicely
            const formatPrice = (p) => parseFloat(p).toFixed(5);

            // Determine result class
            const resultClasses = {
                'Win': 'win',
                'Loss': 'loss',
                'Pending': 'pending',
                'Breakeven': 'breakeven'
            };

            const rColorClass = trade.actualR > 0 ? 'color: var(--win)' :
                (trade.actualR < 0 ? 'color: var(--loss)' : 'color: var(--text-muted)');

            tr.innerHTML = `
                <td>${formatDate(trade.date)}</td>
                <td><span class="badge ${trade.direction.toLowerCase()}">${trade.direction}</span></td>
                <td><span class="badge breakeven">${trade.setup || '-'}</span></td>
                <td><span class="badge breakeven">${trade.grade || '-'}</span></td>
                <td>${formatPrice(trade.entry)}</td>
                <td>${formatPrice(trade.sl)}</td>
                <td>${formatPrice(trade.tp)}</td>
                <td><span class="badge ${resultClasses[trade.result]}">${trade.result}</span></td>
                <td style="${rColorClass}; font-weight: 600;">${trade.actualR > 0 ? '+' : ''}${parseFloat(trade.actualR || 0).toFixed(2)} R</td>
                <td>
                    <button class="delete-btn" title="Delete Trade" data-id="${trade.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;

            this.tableBody.appendChild(tr);
        });

        // We'll use event delegation in the constructor instead of attaching here.
    }
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    window.journal = new TradingJournal();
});
