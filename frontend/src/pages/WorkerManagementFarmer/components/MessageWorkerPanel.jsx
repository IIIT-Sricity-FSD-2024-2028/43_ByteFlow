/**
 * MessageWorkerPanel — farmer sends a short message to one of their workers.
 * The worker sees it as a notification on their dashboard (live, via socket).
 */
import { useCallback, useEffect, useState } from 'react';
import { getConversation, sendMessage } from '../../../services/endpoints';
import './MessageWorkerPanel.css';

const MAX_LENGTH = 500;

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function MessageWorkerPanel({ farmerId, worker }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [sentNote, setSentNote] = useState(false);
  const [history, setHistory] = useState([]);

  const workerName = worker?.name || 'this worker';
  // Only the worker's own farmer can message them (the backend enforces this too).
  const canMessage = Boolean(farmerId) && Number(worker?.assignedFarmerId) === Number(farmerId);

  const loadHistory = useCallback(async () => {
    if (!canMessage) return;
    try {
      const data = await getConversation(farmerId, worker.id);
      const list = (Array.isArray(data) ? data : [])
        .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
        .slice(0, 5);
      setHistory(list);
    } catch {
      // History is optional; sending still works.
    }
  }, [canMessage, farmerId, worker?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSend = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) {
      setError('Please type a message first.');
      return;
    }
    setSending(true);
    setError(null);
    setSentNote(false);
    try {
      await sendMessage({
        senderId: Number(farmerId),
        receiverId: Number(worker.id),
        content,
        timestamp: new Date().toISOString(),
      });
      setText('');
      setSentNote(true);
      await loadHistory();
    } catch (err) {
      setError(err?.message || 'Could not send the message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="message-worker-panel">
      <div className="mwp-head">
        <h3>Message {workerName}</h3>
        <p>They'll get a notification on their dashboard right away.</p>
      </div>

      {!canMessage ? (
        <p className="mwp-note">You can only message workers who are assigned to your farm.</p>
      ) : (
        <>
          <form className="mwp-form" onSubmit={handleSend}>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, MAX_LENGTH));
                if (error) setError(null);
                if (sentNote) setSentNote(false);
              }}
              placeholder="e.g. Please start irrigation in Field A at 7 AM tomorrow."
              rows={3}
              disabled={sending}
              aria-label={`Message to ${workerName}`}
            />
            <div className="mwp-form-foot">
              <span className="mwp-counter">{text.length}/{MAX_LENGTH}</span>
              <button type="submit" className="mwp-send" disabled={sending || !text.trim()}>
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </form>

          {error && <div className="mwp-result err" role="alert">{error}</div>}
          {sentNote && <div className="mwp-result ok" role="status">Message sent to {workerName}.</div>}

          {history.length > 0 && (
            <div className="mwp-history">
              <h4>Recent messages</h4>
              <ul>
                {history.map((m) => {
                  const fromMe = Number(m.senderId) === Number(farmerId);
                  return (
                    <li key={m.id} className={fromMe ? 'from-me' : 'from-worker'}>
                      <p>{m.content}</p>
                      <span>
                        {fromMe ? 'You' : workerName} • {formatTime(m.timestamp)}
                        {fromMe && (m.isRead ? ' • Seen' : ' • Delivered')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
