import React, {useEffect, useState} from 'react'
import {useDispatch} from 'react-redux'
import {Logo} from '../../components/Art'
import AnimatedFarmBackground from '../../components/AnimatedFarmBackground'
import {logout} from '../auth/authSlice'

// Header and column for the screens a farmer sees before the dashboard opens.
export default function SetupShell({children}) {
  const dispatch = useDispatch()
  const [error, setError] = useState('')
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return <div className="setup authenticatedApp">
    <AnimatedFarmBackground/>
    <header>
      <Logo/>
      <button className="outlined" onClick={() => dispatch(logout()).unwrap().catch(e => setError(e.message))}>Sign out</button>
    </header>
    <main id="content">{error && <p className="formError" role="alert">{error}</p>}{children}</main>
  </div>
}
