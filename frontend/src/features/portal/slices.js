import {resource} from '../resource'
import {discoveryApi, farmerSupervisionApi, inboxApi, reviewApi, supervisorApi, workerApi} from '../../services/portalApi'

export const worker = resource('worker', {load: workerApi.load, about: workerApi.about, work: workerApi.work, location: workerApi.location})
const {documentUrl: ownUrl, reference, ...applicant} = supervisorApi
export const application = resource('application', applicant)
export const queue = resource('queue', {load: reviewApi.list})
const {documentUrl, list, ...reviewer} = reviewApi
export const review = resource('review', reviewer)
export const supervision = resource('supervision', farmerSupervisionApi)
export const discovery = resource('discovery', {load: discoveryApi.list})
export const candidate = resource('candidate', {load: discoveryApi.profile})
export const inbox = resource('inbox', inboxApi)
