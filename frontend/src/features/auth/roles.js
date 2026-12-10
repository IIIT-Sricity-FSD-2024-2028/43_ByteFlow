export const PUBLIC_ROLES = [
  ['Farmer', 'I run a farm'],
  ['Worker', 'I work in the fields'],
  ['Supervisor', 'I advise farmers']
]
export const roleLabels = {
  Farmer: 'Farmer', Worker: 'Worker', Supervisor: 'Supervisor',
  SupervisorVerificationAdmin: 'Verification Admin', OperationsAdmin: 'Operations Admin',
  TechnicalAdmin: 'Technical Admin', CustomerCareAgent: 'Customer Support Agent', Superuser: 'Super Admin'
}

// The farmer dashboard and its pages are only for onboarded farmers.
export const isFarmerReady = user => user.role === 'Farmer' && user.status === 'active' && user.farmerProfileCompleted && user.farmAccessUnlocked

export const isVerifiedSupervisor = user => user.role === 'Supervisor' && user.status === 'active' && Boolean(user.verified)

// Where each account belongs. The server enforces access; this only routes the screen.
export function homeFor(user) {
  if (user.role === 'Farmer') {
    if (!user.farmerProfileCompleted) return '/farmer/setup'
    return user.farmAccessUnlocked ? '/farmer' : '/farmer/supervision'
  }
  if (user.role === 'Worker') return user.profileCompleted ? '/worker' : '/worker/setup'
  if (user.role === 'Supervisor') return isVerifiedSupervisor(user) ? '/supervisor' : '/supervisor/verification'
  return '/staff'
}
