/* =============================================
   MoneyFlow — app.js
   Personal Finance Tracker
   ============================================= */

'use strict';

// ── State ────────────────────────────────────
let transactions = [];
let currentFilter = 'all';
let searchQuery   = '';
let flowChart     = null;

// ── Category emoji map ───────────────────────
const CATEGORY_ICONS = {
  'Food & Drink':  '🍜',
  'Transport':     '🚗',
  'Shopping':      '🛍️',
  'Entertainment': '🎮',
  'Health':        '💊',
  'Education':     '📚',
  'Salary':        '💰',
  'Freelance':     '💻',
  'Investment':    '📈',
  'Other':         '✨',
};

// ── DOM refs ─────────────────────────────────
const balanceEl      = document.getElementById('balance-amount');
const incomeEl       = document.getElementById('income-amount');
const expenseEl      = document.getElementById('expense-amount');
const txListEl       = document.getElementById('transaction-list');
const emptyStateEl   = document.getElementById('empty-state');
const form           = document.getElementById('transaction-form');
const descInput      = document.getElementById('description');
const amountInput    = document.getElementById('amount');
const categoryInput  = document.getElementById('category');
const filterBtns     = document.querySelectorAll('.filter-btn');
const searchInput    = document.getElementById('search-input');
const toastEl        = document.getElementById('toast');
const navToggle      = document.getElementById('navToggle');
const navLinks       = document.querySelector('.nav-links');
const chartNetEl     = document.getElementById('chart-net');
const navbar         = document.getElementById('navbar');

// ── LocalStorage helpers ─────────────────────
function saveToStorage() {
  localStorage.setItem('moneyflow_transactions', JSON.stringify(transactions));
}
function loadFromStorage() {
  const raw = localStorage.getItem('moneyflow_transactions');
  transactions = raw ? JSON.parse(raw) : [];
}

// ── Formatting ───────────────────────────────
function formatRp(value) {
  return 'Rp ' + Math.abs(value).toLocaleString('id-ID');
}
function formatDate(ts) {
  return new Date(ts).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

// ── Compute totals ───────────────────────────
function getIncome() {
  return transactions
    .filter(t => t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);
}
function getExpense() {
  return transactions
    .filter(t => t.amount < 0)
    .reduce((s, t) => s + t.amount, 0);
}
function getBalance() {
  return transactions.reduce((s, t) => s + t.amount, 0);
}

// ── Update summary cards ─────────────────────
function updateSummary() {
  const income  = getIncome();
  const expense = getExpense();
  const balance = getBalance();

  balanceEl.textContent  = (balance  >= 0 ? '' : '-') + formatRp(balance);
  balanceEl.style.color  = balance >= 0 ? 'var(--text-primary)' : 'var(--red)';
  incomeEl.textContent   = '+' + formatRp(income);
  expenseEl.textContent  = '-' + formatRp(expense);
}

// ── Update chart ─────────────────────────────
function updateChart() {
  const income  = getIncome();
  const expense = Math.abs(getExpense());
  const balance = getBalance();

  const total = income + expense;
  const hasData = total > 0;

  const data   = hasData ? [income, expense] : [1, 0];
  const colors = hasData
    ? ['#4ade80', '#f87171']
    : ['#242938', '#242938'];
  const borderColors = hasData
    ? ['#22c55e', '#ef4444']
    : ['#242938', '#242938'];

  if (!flowChart) {
    const ctx = document.getElementById('flowChart').getContext('2d');
    flowChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Income', 'Expense'],
        datasets: [{
          data,
          backgroundColor:  colors,
          borderColor:      borderColors,
          borderWidth:      hasData ? 2 : 0,
          hoverOffset:      8,
          spacing:          hasData ? 4 : 0,
        }],
      },
      options: {
        cutout: '72%',
        responsive: true,
        animation: { animateRotate: true, duration: 700 },
        plugins: {
          legend:  { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.label}: ${formatRp(ctx.parsed)}`,
            },
            backgroundColor: '#1a1e2b',
            borderColor:     '#242938',
            borderWidth:     1,
            titleColor:      '#8b92a5',
            bodyColor:       '#e8eaf0',
            padding:         10,
            cornerRadius:    10,
            titleFont:       { family: 'Poppins', size: 11 },
            bodyFont:        { family: 'Poppins', size: 12, weight: '600' },
          },
        },
      },
    });
  } else {
    flowChart.data.datasets[0].data             = data;
    flowChart.data.datasets[0].backgroundColor  = colors;
    flowChart.data.datasets[0].borderColor      = borderColors;
    flowChart.data.datasets[0].borderWidth      = hasData ? 2 : 0;
    flowChart.data.datasets[0].spacing          = hasData ? 4 : 0;
    flowChart.update('active');
  }

  // Center label
  chartNetEl.textContent = (balance >= 0 ? '' : '-') + formatRp(balance);
  chartNetEl.style.color = balance >= 0 ? 'var(--green)' : 'var(--red)';
}

// ── Filter & Search logic ────────────────────
function getFiltered() {
  return transactions.filter(t => {
    const matchFilter =
      currentFilter === 'all' ||
      (currentFilter === 'income'  && t.amount > 0) ||
      (currentFilter === 'expense' && t.amount < 0);

    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);

    return matchFilter && matchSearch;
  });
}

// ── Render list ──────────────────────────────
function renderList() {
  const filtered = getFiltered();
  txListEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyStateEl.classList.add('visible');
    return;
  }
  emptyStateEl.classList.remove('visible');

  // Most recent first
  [...filtered].reverse().forEach(t => {
    const li = buildItem(t);
    txListEl.appendChild(li);
  });
}

function buildItem(t) {
  const isIncome = t.amount > 0;
  const icon     = CATEGORY_ICONS[t.category] || '✨';

  const li = document.createElement('li');
  li.classList.add('transaction-item');
  li.dataset.id = t.id;

  li.innerHTML = `
    <div class="tx-category-icon" title="${t.category}">${icon}</div>
    <div class="tx-info">
      <div class="tx-desc">${escapeHTML(t.description)}</div>
      <div class="tx-meta">
        <span>${t.category}</span>
        <span class="tx-date">${formatDate(t.timestamp)}</span>
      </div>
    </div>
    <div class="tx-amount ${isIncome ? 'income' : 'expense'}">
      ${isIncome ? '+' : '-'}${formatRp(t.amount)}
    </div>
    <button class="tx-delete" aria-label="Delete transaction" data-id="${t.id}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
      </svg>
    </button>
  `;

  return li;
}

// ── Add transaction ──────────────────────────
function addTransaction(description, amount, category) {
  const t = {
    id:          Date.now().toString(),
    description: description.trim(),
    amount:      parseFloat(amount),
    category,
    timestamp:   Date.now(),
  };
  transactions.push(t);
  saveToStorage();
  refreshUI();
  showToast('Transaction added!', 'success');
}

// ── Delete transaction ───────────────────────
function deleteTransaction(id) {
  const li = txListEl.querySelector(`[data-id="${id}"]`);
  if (li) {
    li.classList.add('removing');
    li.addEventListener('animationend', () => {
      transactions = transactions.filter(t => t.id !== id);
      saveToStorage();
      refreshUI();
      showToast('Transaction removed.', 'error');
    }, { once: true });
  }
}

// ── Refresh all UI ───────────────────────────
function refreshUI() {
  updateSummary();
  updateChart();
  renderList();
}

// ── Toast ─────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = 'success') {
  toastEl.textContent = msg;
  toastEl.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.className = 'toast';
  }, 2800);
}

// ── Escape HTML ──────────────────────────────
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ── Event: Form submit ───────────────────────
form.addEventListener('submit', e => {
  e.preventDefault();

  const desc   = descInput.value.trim();
  const amount = parseFloat(amountInput.value);
  const cat    = categoryInput.value;

  if (!desc) {
    showToast('Please enter a description.', 'error');
    descInput.focus();
    return;
  }
  if (isNaN(amount) || amount === 0) {
    showToast('Please enter a valid non-zero amount.', 'error');
    amountInput.focus();
    return;
  }

  addTransaction(desc, amount, cat);
  form.reset();
  descInput.focus();
});

// ── Event: Delete (event delegation) ────────
txListEl.addEventListener('click', e => {
  const btn = e.target.closest('.tx-delete');
  if (btn) deleteTransaction(btn.dataset.id);
});

// ── Event: Filter buttons ────────────────────
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderList();
  });
});

// ── Event: Search ────────────────────────────
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderList();
});

// ── Event: Mobile nav ────────────────────────
navToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

// Close nav on link click
navLinks.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    // Active state
    navLinks.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
  });
});

// ── Event: Navbar scroll shadow ──────────────
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 10);
});

// ── Intersection Observer: nav active ────────
const sections = document.querySelectorAll('section[id]');
const navObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.id;
      navLinks.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
      });
    }
  });
}, { rootMargin: '-50% 0px -50% 0px' });

sections.forEach(s => navObserver.observe(s));

// ── Seed demo data (first visit) ────────────
function seedDemoData() {
  const demo = [
    { desc: 'Monthly Salary',    amount:  5000000, cat: 'Salary'      },
    { desc: 'Lunch at Warung',   amount:   -35000, cat: 'Food & Drink' },
    { desc: 'Grab to Office',    amount:   -18000, cat: 'Transport'   },
    { desc: 'Shopee Order',      amount:  -120000, cat: 'Shopping'    },
    { desc: 'Freelance Project', amount:  1500000, cat: 'Freelance'   },
    { desc: 'Netflix Sub',       amount:   -54000, cat: 'Entertainment'},
  ];
  demo.forEach((d, i) => {
    transactions.push({
      id:          `demo-${i}`,
      description: d.desc,
      amount:      d.amount,
      category:    d.cat,
      timestamp:   Date.now() - (demo.length - i) * 86400000,
    });
  });
  saveToStorage();
}

// ── Init ─────────────────────────────────────
(function init() {
  loadFromStorage();
  if (transactions.length === 0) seedDemoData();
  refreshUI();
})();
