// One document, uploaded beside the details it supports.
import React, {useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Check} from 'lucide-react'
import {application} from '../portal/slices'
import {supervisorApi} from '../../services/portalApi'
import SelfieCapture from './SelfieCapture'
import {size} from './labels'

const IMAGES = ['image/png', 'image/jpeg']

export default function DocumentField({data, docType, entryKey, label, required, image, multiple, camera, hint, error, locked}) {
  const dispatch = useDispatch()
  const {saving} = useSelector(s => s.application)
  const [progress, setProgress] = useState(null)
  const [problem, setProblem] = useState('')
  const all = data.documents.filter(d => d.docType === docType)
  const files = entryKey === undefined ? all : all.filter(d => d.entryKey === entryKey)
  const types = image ? IMAGES : [...IMAGES, 'application/pdf']
  const limit = image ? 2 : 5
  const busy = saving || locked

  async function upload(file, captureSource) {
    if (!file) return
    if (!types.includes(file.type)) return setProblem(image ? 'Choose a PNG or JPG image.' : 'Choose a PNG, JPG or PDF file.')
    if (file.size > limit * 1048576) return setProblem(`The file must be ${limit} MB or smaller.`)
    setProblem('')
    setProgress(0)
    try { await dispatch(application.upload({docType, entryKey, file, captureSource, onProgress: setProgress})).unwrap() }
    catch (e) { setProblem(e.message) }
    setProgress(null)
  }
  async function remove(id) {
    setProblem('')
    try { await dispatch(application.remove(id)).unwrap() }
    catch (e) { setProblem(e.message) }
  }
  const picker = (text, name) => <label className={'outlined picker' + (busy ? ' off' : '')}>{text}
    <input type="file" aria-label={name} accept={types.join(',')} disabled={busy} onChange={event => { upload(event.target.files[0]); event.target.value = '' }}/>
  </label>

  return <div className="upload">
    <p className="uploadLabel">{label} {!required && <span className="hint">(optional)</span>}</p>
    <p className="hint">{hint ?? `${image ? 'PNG or JPG' : 'PNG, JPG or PDF'}, up to ${limit} MB`}</p>
    {files.map(file => {
      const refused = data.refused.includes(file.id)
      return <div className="uploaded" key={file.id}>
        <span className="grow"><span className={'tag ' + (refused ? 'bad' : 'good')}>{refused ? 'Refused' : <><Check size={13}/> Uploaded</>}</span> {file.originalName} <small>{size(file.size)}</small></span>
        <a className="outlined" href={supervisorApi.documentUrl(file.id)} target="_blank" rel="noreferrer">Preview</a>
        {!multiple && picker('Replace', 'Replace ' + label)}
        <button type="button" className="outlined" onClick={() => remove(file.id)} disabled={busy}>Remove</button>
        {refused && <small className="formError">{data.corrections.find(c => c.docType === docType)?.reason}</small>}
      </div>
    })}
    {all.length > 0 && !files.length && <p className="hint">The attached file is for a different selection. Upload one for this one.</p>}
    {(multiple || !files.length) && <div className="uploadActions">
      {picker(multiple && files.length ? 'Add another file' : 'Choose file', 'Upload ' + label)}
      {camera && <SelfieCapture disabled={busy} onCapture={file => upload(file, 'live_camera')}/>}
    </div>}
    {progress !== null && <p role="status"><progress max="100" value={progress} aria-label={'Uploading ' + label}/> {progress < 100 ? `Uploading ${progress}%` : 'Checking the file…'}</p>}
    {(problem || error) && <p className="formError" role="alert">{problem || error}</p>}
  </div>
}
