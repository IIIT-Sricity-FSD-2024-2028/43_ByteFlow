export default function OnboardingProgress({ status, onPayment }) {
  if (!status) return null;

  const fullyOnboarded = status.state === 'unlocked' && status.paymentStatus === 'paid' && !status.locked;
  if (fullyOnboarded) {
    return null;
  }

  const supervisorChosen = Boolean(status.hasRequest || status.assigned);
  const supervisorApproved = Boolean(status.assigned);

  const steps = status.steps || [
    { key: 'profile', label: 'Complete Your Profile', completed: status.profileCompleted !== false },
    { key: 'chooseSupervisor', label: 'Choose a Supervisor & Plan', completed: supervisorChosen },
    { key: 'supervisorApproval', label: 'Supervisor Approves Your Request', completed: supervisorApproved },
    { key: 'payment', label: 'Complete Payment', completed: status.paymentStatus === 'paid' },
  ];

  const needsPayment = status.assigned && status.paymentStatus !== 'paid';

  return (
    <div className="onboarding-progress-card" id="onboardingProgress">
      <div className="onboarding-progress-header">
        <h3>Getting Started</h3>
        <span
          className="onboarding-status-badge"
          id="onboardingStatusBadge"
          style={
            status.locked
              ? { background: '#FEF2F2', color: '#B91C1C', borderColor: '#FCA5A5' }
              : { background: '#DCFCE7', color: '#166534', borderColor: '#86EFAC' }
          }
        >
          {status.locked ? 'Access Locked' : 'Full Access'}
        </span>
      </div>
      <div className="onboarding-steps" id="onboardingSteps">
        {steps.map((step) => (
          <div className={`onboarding-step ${step.completed ? 'done' : ''}`} key={step.label}>
            <span className="onboarding-step-icon">{step.completed ? '✓' : '○'}</span>
            <span className="onboarding-step-label">{step.label}</span>
          </div>
        ))}
      </div>
      {needsPayment ? (
        <div id="onboardingPaymentCta" style={{ marginTop: '14px' }}>
          <button
            className="action-btn"
            type="button"
            onClick={onPayment}
            style={{
              padding: '10px 18px',
              background: '#00A955',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            💳 Complete Payment to Unlock Features
          </button>
        </div>
      ) : null}
    </div>
  );
}
