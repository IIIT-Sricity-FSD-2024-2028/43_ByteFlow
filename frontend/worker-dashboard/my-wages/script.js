document.addEventListener('DOMContentLoaded', function() {
  const wageData = [
    {
      date: '1 February 2026',
      daysWorked: 6,
      dailyRate: 150,
      amount: 900,
      status: 'paid'
    },
    {
      date: '28 January 2026',
      daysWorked: 5,
      dailyRate: 150,
      amount: 750,
      status: 'pending'
    },
    {
      date: '20 January 2026',
      daysWorked: 6,
      dailyRate: 150,
      amount: 900,
      status: 'paid'
    },
    {
      date: '12 January 2026',
      daysWorked: 4,
      dailyRate: 150,
      amount: 600,
      status: 'paid'
    },
    {
      date: '5 January 2026',
      daysWorked: 6,
      dailyRate: 150,
      amount: 900,
      status: 'paid'
    }
  ];

  const backBtn = document.getElementById('backBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const wageList = document.getElementById('wageList');
  const filterTabs = document.querySelectorAll('.filter-tab');

  let currentFilter = 'all';

  function formatCurrency(amount) {
    return '₹' + amount.toLocaleString('en-IN');
  }

  function calculateTotals() {
    const total = wageData.reduce((sum, item) => sum + item.amount, 0);
    const thisMonth = wageData
      .filter(item => item.date.includes('February'))
      .reduce((sum, item) => sum + item.amount, 0);
    const pending = wageData
      .filter(item => item.status === 'pending')
      .reduce((sum, item) => sum + item.amount, 0);

    return { total, thisMonth, pending };
  }

  function updateSummary() {
    const { total, thisMonth, pending } = calculateTotals();
    document.getElementById('totalEarnings').textContent = formatCurrency(total);
    document.getElementById('thisMonth').textContent = formatCurrency(thisMonth);
    document.getElementById('pendingAmount').textContent = formatCurrency(pending);
  }

  function createWageCard(item) {
    const card = document.createElement('div');
    card.className = 'wage-card';
    card.dataset.status = item.status;

    card.innerHTML = `
      <div class="wage-card-top">
        <span class="wage-date">${item.date}</span>
        <span class="status-badge ${item.status}">${item.status}</span>
      </div>
      <div class="wage-details">
        <div class="wage-info">
          <span class="wage-days">${item.daysWorked} days</span>
          <span class="wage-breakdown">₹${item.dailyRate} × ${item.daysWorked} days</span>
        </div>
        <div class="wage-amount">
          <span class="amount">${formatCurrency(item.amount)}</span>
        </div>
      </div>
      <div class="wage-action">
        <button class="btn-view-details" onclick="viewDetails('${item.date}', ${item.daysWorked}, ${item.dailyRate}, ${item.amount}, '${item.status}')">
          View Details
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </button>
      </div>
    `;

    return card;
  }

  function renderWages(filter = 'all') {
    wageList.innerHTML = '';

    let filteredData = wageData;
    if (filter !== 'all') {
      filteredData = wageData.filter(item => item.status === filter);
    }

    if (filteredData.length === 0) {
      wageList.innerHTML = `
        <div class="empty-state">
          <p>No payment records found</p>
        </div>
      `;
      return;
    }

    filteredData.forEach(item => {
      wageList.appendChild(createWageCard(item));
    });
  }

  window.viewDetails = function(date, days, rate, amount, status) {
    document.getElementById('detailDate').textContent = date;
    document.getElementById('detailDays').textContent = days + ' days';
    document.getElementById('detailRate').textContent = '₹' + rate;
    document.getElementById('detailAmount').textContent = '₹' + amount;
    const statusEl = document.getElementById('detailStatus');
    statusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    statusEl.className = 'status-badge ' + status;
    document.getElementById('detailsModal').classList.add('active');
  };

  // Modal close handlers
  document.getElementById('closeModal').addEventListener('click', function() {
    document.getElementById('detailsModal').classList.remove('active');
  });

  document.getElementById('closeModalBtn').addEventListener('click', function() {
    document.getElementById('detailsModal').classList.remove('active');
  });

  document.getElementById('detailsModal').addEventListener('click', function(e) {
    if (e.target === this) {
      this.classList.remove('active');
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      document.getElementById('detailsModal').classList.remove('active');
    }
  });

  backBtn.addEventListener('click', function() {
    window.location.href = '../index.html';
  });

  downloadBtn.addEventListener('click', function() {
    alert('Downloading report...');
  });

  filterTabs.forEach(tab => {
    tab.addEventListener('click', function() {
      filterTabs.forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      currentFilter = this.dataset.filter;
      renderWages(currentFilter);
    });
  });

  updateSummary();
  renderWages();
});
