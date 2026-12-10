import React from 'react'
import {Link} from 'react-router-dom'
import {Rows} from '../components/ui'
import {farmDetails,useFarm} from '../features/farm/farm'
import Sidebar from './Sidebar'

export default function ShellDialog({open,mode,close,signedOut}){
  const farm=useFarm()
  if(mode==='Navigation')return <Sidebar close={()=>open(null)}/>
  if(mode==='Farm details')return <>{farm.loaded?<Rows items={[['Farm',farm.name],...farmDetails(farm)]}/>:<p role="status">Loading…</p>}
    <p><Link className="outlined" to="/farmer/setup" onClick={close}>Edit farm profile</Link></p></>
  return <><p>Are you sure you want to sign out of your account?</p><div className="actions">
    <button className="primary" onClick={signedOut}>Sign out</button><button className="outlined" onClick={close}>Cancel</button></div></>
}
