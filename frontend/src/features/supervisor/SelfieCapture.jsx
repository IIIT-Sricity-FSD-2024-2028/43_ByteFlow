import React, {useEffect, useRef, useState} from 'react'
import {Camera} from 'lucide-react'

// Takes the selfie with the device camera. Choosing a file remains available.
export default function SelfieCapture({onCapture, disabled}) {
  const video = useRef(null)
  const [stream, setStream] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (stream && video.current) video.current.srcObject = stream
    return () => stream?.getTracks().forEach(track => track.stop())
  }, [stream])

  async function start() {
    setError('')
    try { setStream(await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user', width: {ideal: 1280}}})) }
    catch { setError('The camera could not be opened. Allow camera access, or choose a photo file instead.') }
  }
  function take() {
    const canvas = document.createElement('canvas')
    canvas.width = video.current.videoWidth
    canvas.height = video.current.videoHeight
    if (!canvas.width) return
    canvas.getContext('2d').drawImage(video.current, 0, 0)
    canvas.toBlob(blob => { onCapture(new File([blob], 'selfie.jpg', {type: 'image/jpeg'})); setStream(null) }, 'image/jpeg', 0.9)
  }

  if (!stream) return <div>
    <button type="button" className="outlined" onClick={start} disabled={disabled}><Camera size={18}/>Take a selfie</button>
    {error && <p className="formError" role="alert">{error}</p>}
  </div>
  return <div className="camera">
    <video ref={video} autoPlay playsInline muted/>
    <div className="setupActions">
      <button type="button" className="outlined" onClick={() => setStream(null)}>Cancel</button>
      <button type="button" className="primary" onClick={take}>Capture</button>
    </div>
  </div>
}
