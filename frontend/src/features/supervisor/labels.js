export const STATUS = {
  DRAFT: ['Not submitted', 'wait', 'Complete each part, then submit your application.'],
  PENDING_VERIFICATION: ['Waiting for review', 'wait', 'Your application is in the queue. You can’t change it while it waits.'],
  UNDER_REVIEW: ['Under review', 'wait', 'A reviewer is checking your application.'],
  INFO_REQUESTED: ['Corrections requested', 'bad', 'Make the corrections and submit again.'],
  VERIFIED: ['Verified', 'good', 'Your supervisor account is verified.'],
  REJECTED: ['Rejected', 'bad', 'You can correct your application and submit it again.'],
  SUSPENDED: ['Suspended', 'bad', 'Supervisor features are locked. Contact support.'],
  EXPIRED: ['Expired', 'bad', 'Check your details and certificates, then submit again to renew.']
}
const DOCUMENT_NAMES = {
  GOVERNMENT_ID: 'Government ID', DEGREE_CERTIFICATE: 'Degree certificate', CERTIFICATE: 'Certification certificate',
  PASSPORT_PHOTO: 'Passport photograph', LIVE_SELFIE: 'Live selfie', EXPERIENCE_CERTIFICATE: 'Experience certificate', OTHER: 'Other supporting document'
}
export const documentLabel = type => DOCUMENT_NAMES[type] ?? type
// A certificate is named after the certification it belongs to.
export function documentName(doc, certifications = []) {
  const entry = doc.docType === 'CERTIFICATE' && certifications.find(c => c.id === doc.entryKey)
  return entry ? `${CERTIFICATIONS.find(t => t[0] === entry.type)?.[1]} certificate` : documentLabel(doc.docType)
}
export const CERTIFICATIONS = [
  ['CCA', 'Certified Crop Advisor (CCA)'], ['ORGANIC_AGRICULTURE', 'Organic Agriculture Specialist'],
  ['SOIL_SCIENCE', 'Soil Science Specialist'], ['AGRONOMY', 'Agronomy Specialist'], ['OTHER', 'Other Professional Certification']
]
export const ID_TYPES = [['AADHAAR', 'Aadhaar'], ['PAN', 'PAN card'], ['PASSPORT', 'Passport'], ['DRIVING_LICENSE', 'Driving licence'], ['VOTER_ID', 'Voter ID']]
export const day = value => value ? new Date(value).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}) : ''
export const size = bytes => bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB'
export const EVENTS = {SUBMITTED: 'Submitted', RESUBMITTED: 'Resubmitted', INFO_REQUESTED: 'Corrections requested', APPROVED: 'Approved', REJECTED: 'Rejected', SUSPENDED: 'Suspended', REINSTATED: 'Reinstated', CLAIMED: 'Claimed', RELEASED: 'Released', DOCUMENT_REVIEWED: 'Document reviewed', IDENTITY_CHECKED: 'Identity compared', NOTES_SAVED: 'Notes saved'}
// Declaration and privacy notice shown before submitting (version 2026-11).
export const CONSENT = 'I confirm that the information provided is accurate and that I consent to the verification and processing of the submitted documents for supervisor verification purposes.'
export const PRIVACY = `Why: FarmOps verifies the identity and agricultural qualifications of supervisors before farmers can be matched with them.
What: your name, date of birth, contact details, education, experience, certifications, government ID type and masked number, passport photograph, live selfie and the documents you upload.
Who can access it: the Verification Admin team and Super Admin. You can read your own documents. Other staff roles cannot read identity documents.
Retention: identity evidence is kept for the life of the supervisor account and for 12 months after closure, unless a longer period is required for a dispute or by law.
Correction or deletion: contact support. Some records must be retained to meet audit obligations.`
