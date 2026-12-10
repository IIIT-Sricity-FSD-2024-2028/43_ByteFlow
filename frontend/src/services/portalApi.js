import {request, upload} from './apiClient'
import {API_URL} from '../config/env'

const put = (path, body) => request(path, {method: 'PUT', body})
const post = (path, body) => request(path, {method: 'POST', body})

export const workerApi = {
  load: () => request('/worker/profile'),
  about: body => put('/worker/profile/about', body),
  work: body => put('/worker/profile/work', body),
  location: body => put('/worker/location', body)
}

export const supervisorApi = {
  load: () => request('/supervisor/application'),
  reference: () => request('/supervisor/reference'),
  about: body => put('/supervisor/application/about', body),
  qualifications: body => put('/supervisor/application/qualifications', body),
  certifications: body => put('/supervisor/application/certifications', body),
  identity: body => put('/supervisor/application/identity', body),
  workplace: body => put('/supervisor/workplace', body),
  upload: ({docType, entryKey, file, captureSource = 'file_upload', onProgress}) => {
    const form = new FormData()
    form.set('docType', docType)
    form.set('captureSource', captureSource)
    if (entryKey) form.set('entryKey', entryKey)
    form.set('file', file)
    return upload('/supervisor/documents', form, onProgress)
  },
  remove: id => request('/supervisor/documents/' + id, {method: 'DELETE'}),
  submit: body => post('/supervisor/application/submit', body),
  documentUrl: id => API_URL + '/supervisor/documents/' + id
}

const farm = '/farmer/supervision'
export const farmerSupervisionApi = {
  load: () => request(farm),
  request: body => post(farm + '/requests', body),
  resubmit: ({id, ...body}) => post(`${farm}/requests/${id}/resubmit`, body),
  again: id => post(`${farm}/requests/${id}/request-again`),
  cancel: ({id, reason}) => post(`${farm}/requests/${id}/cancel`, {reason}),
  pay: id => post(`${farm}/requests/${id}/payments`),
  complete: ({paymentId, outcome}) => post(`${farm}/payments/${paymentId}/complete`, {outcome})
}
export const discoveryApi = {
  list: () => request(farm + '/supervisors'),
  profile: id => request(farm + '/supervisors/' + id)
}
export const inboxApi = {
  load: () => request('/supervisor/supervision'),
  // accept, reject, request-changes, cancel
  answer: ({id, action, reason}) => post(`/supervisor/supervision/${id}/${action}`, reason === undefined ? undefined : {reason})
}

const base = id => '/verification/applications/' + id
export const reviewApi = {
  list: () => request('/verification/applications'),
  load: id => request(base(id)),
  claim: id => post(base(id) + '/claim'),
  release: id => post(base(id) + '/release'),
  document: ({id, documentId, ...body}) => put(`${base(id)}/documents/${documentId}/review`, body),
  identity: ({id, ...body}) => put(base(id) + '/identity-check', body),
  notes: ({id, ...body}) => put(base(id) + '/notes', body),
  // approve, reject, request-info, suspend, reinstate
  decide: ({id, action, reason}) => post(`${base(id)}/${action}`, reason === undefined ? undefined : {reason}),
  documentUrl: (id, documentId) => `${API_URL}${base(id)}/documents/${documentId}`
}
