/**
 * Farmer dummy-payment page (demonstration only - no real money / gateway).
 * Flow: fetch allocation + payment status -> show company QR + amount ->
 * farmer confirms simulated payment -> backend marks it Paid -> features unlock.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const content = document.getElementById('paymentContent');

  function showMessage(html) {
    content.innerHTML = html;
  }

  function showToast(message, type = 'success') {
    let toast = document.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.background = type === 'error' ? '#CC3636' : '#266210';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  async function loadPayment() {
    try {
      const status = await api.getPaymentStatus();

      if (!status.allocationAccepted) {
        showMessage(`
          <div class="payment-state">
            <div class="payment-state-icon">🔒</div>
            <h2>No approved supervisor allocation</h2>
            <p>You must choose a supervisor, select a plan, and have your request accepted before making a payment.</p>
            <a class="payment-btn" href="../find-supervisors/index.html">Find a Supervisor →</a>
          </div>
        `);
        return;
      }

      if (status.paymentStatus === 'paid') {
        showMessage(`
          <div class="payment-state success">
            <div class="payment-state-icon">✅</div>
            <h2>Payment Completed</h2>
            <p>Your payment for <strong>${escapeHtml(status.planTitle || 'your plan')}</strong> has been received. Full farm access is now unlocked.</p>
            <a class="payment-btn" href="../farmer-dashboard/index.html">Go to Dashboard →</a>
          </div>
        `);
        return;
      }

      // Pending / unpaid -> create (or reuse) a pending payment and show QR.
      const payment = await api.initiatePayment();

      showMessage(`
        <div class="payment-amount-row">
          <span>Amount Due</span>
          <strong>₹${Number(payment.amount || 0).toLocaleString('en-IN')}</strong>
        </div>
        <p class="payment-plan-name">${escapeHtml(payment.planTitle || 'Supervision Plan')}</p>

        <div class="payment-qr-box">
          <div class="payment-qr-label">Scan the FarmOps demo QR to pay</div>
          <img src="${payment.qrImage}" alt="FarmOps demo payment QR" class="payment-qr-img">
          <div class="payment-qr-meta">
            <div><strong>UPI ID:</strong> ${escapeHtml(payment.upiId)}</div>
            <div><strong>Pay to:</strong> ${escapeHtml(payment.companyName)}</div>
            <div class="payment-demo-note">Demo / project payment system - no real money is transferred.</div>
          </div>
        </div>

        <button class="payment-btn" id="confirmPaymentBtn">I've Made the Payment</button>
        <p class="payment-help">After scanning and simulating the payment, click the button above to confirm. The system will then mark your access as Paid.</p>
      `);

      const confirmBtn = document.getElementById('confirmPaymentBtn');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Confirming...';
          try {
            await api.confirmPayment(payment.id);
            showToast('Payment confirmed! Farm features unlocked.');
            setTimeout(() => {
              window.location.href = '../farmer-dashboard/index.html?paid=1';
            }, 1200);
          } catch (err) {
            console.error(err);
            showToast(err.message || 'Failed to confirm payment.', 'error');
            confirmBtn.disabled = false;
            confirmBtn.textContent = "I've Made the Payment";
          }
        });
      }
    } catch (err) {
      console.error(err);
      showMessage(`
        <div class="payment-state">
          <div class="payment-state-icon">⚠️</div>
          <h2>Could not load payment</h2>
          <p>${escapeHtml(err.message || 'Please try again.')}</p>
          <button class="payment-btn" onclick="window.location.reload()">Retry</button>
        </div>
      `);
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  loadPayment();
});
