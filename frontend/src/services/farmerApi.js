import {request} from './apiClient'

export const farmerApi = {
  onboarding: () => request('/farmer/onboarding'),
  saveAbout: body => request('/farmer/profile/about', {method: 'PUT', body}),
  saveFarm: body => request('/farmer/profile/farm', {method: 'PUT', body}),
  saveLocation: body => request('/farmer/location', {method: 'PUT', body}),
  searchPlaces: query => request('/farmer/places/search', {method: 'POST', body: {query}}),
  reversePlace: body => request('/farmer/places/reverse', {method: 'POST', body})
}
