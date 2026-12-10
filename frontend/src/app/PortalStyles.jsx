import React from 'react'
import messages from '../features/messaging/messages.css?inline'
import auth from '../features/auth/auth.css?inline'
import portal from '../features/portal/portal.css?inline'
import supervision from '../features/supervision/supervision.css?inline'
import staff from '../features/staff/staff.css?inline'
import crops from '../features/crops/crops.css?inline'
import work from '../features/work/work.css?inline'
import onboarding from '../features/onboarding/onboarding.css?inline'
import leaflet from 'leaflet/dist/leaflet.css?inline'
import style from '../styles/style.css?inline'

const css = [messages, auth, portal, supervision, staff, crops, work, onboarding, leaflet, style].join('\n')
export default function PortalStyles(){return <style>{css}</style>}
