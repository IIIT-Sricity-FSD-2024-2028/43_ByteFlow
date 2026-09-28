import { useState } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import './TaskAction.css';

export default function StartTask({ taskId, onBack }) {
  const [equipment, setEquipment] = useState([]);
  const [notes, setNotes] = useState('');

  function toggleEquipment(value) {
    setEquipment(prev =>
      prev.includes(value) ? prev.filter(e => e !== value) : [...prev, value]
    );
  }

  function handleStart() {
    if (equipment.length === 0) {
      alert('Please confirm you have at least one piece of required equipment.');
      return;
    }
    alert('Task started! (connect backend to save)');
    onBack();
  }

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={onBack} />
        <h1>Start Task</h1>
      </div>
      <div className="card">
        <div className="task-summary">
          <h2>Task #{taskId}</h2>
          <span className="priority-badge medium">MEDIUM</span>
        </div>
        <div className="info-grid">
          <div className="info-item">
            <span className="info-label">Deadline</span>
            <span className="info-value">--</span>
          </div>
          <div className="info-item">
            <span className="info-label">Location</span>
            <span className="info-value">--</span>
          </div>
        </div>
        <div className="form-group">
          <label>Confirm you have the required equipment</label>
          <div className="checklist">
            {['Drip irrigation lines', 'Water pump', 'Pressure gauge'].map(item => (
              <label key={item} className="checklist-item">
                <input type="checkbox" checked={equipment.includes(item)} onChange={() => toggleEquipment(item)} />
                {item}
              </label>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label>Starting Notes (optional)</label>
          <textarea placeholder="Any notes before starting..." rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="form-actions">
          <button className="btn-secondary" onClick={onBack}>Cancel</button>
          <button className="btn-primary" onClick={handleStart}>Start Task</button>
        </div>
      </div>
    </div>
  );
}
