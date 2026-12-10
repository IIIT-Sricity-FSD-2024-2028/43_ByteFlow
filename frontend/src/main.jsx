import React from 'react'
import {createRoot} from 'react-dom/client'
import {Provider} from 'react-redux'
import {BrowserRouter} from 'react-router-dom'
import App from './app/App'
import {Routes,Route} from 'react-router-dom'
import Landing from './features/landing/Landing'
import PortalStyles from './app/PortalStyles'
import {store} from './app/store'
import {checkHealth} from './features/system/systemSlice'
import {sessionLost} from './features/auth/authSlice'
import {onSessionLost} from './services/apiClient'

onSessionLost(() => store.dispatch(sessionLost()))

store.dispatch(checkHealth()).then(action => { if (action.error) console.warn('FarmOps API:', action.error.message) })

createRoot(document.getElementById('root')).render(<Provider store={store}><BrowserRouter><Routes><Route path="/" element={<Landing/>}/><Route path="*" element={<><PortalStyles/><App/></>}/></Routes></BrowserRouter></Provider>)
