import React, {useEffect} from 'react'

export function PortalPage({title, about, children}) {
  useEffect(() => { document.title = title + ' · FarmOps' }, [title])
  return <div className="page"><h1>{title}</h1>{about && <p className="about">{about}</p>}{children}</div>
}
