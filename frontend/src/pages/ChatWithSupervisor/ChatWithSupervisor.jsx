/**
 * ChatWithSupervisor — React port of frontend_V0/chat-with-supervisor/.
 * Preserves layout, strings, API contracts, gate states, socket dedupe,
 * 8s polling, and literal out-of-scope redirects exactly.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../../services/endpoints';
import { registerSocket, on, off } from '../../services/socket';
import { usePolling } from '../../hooks/usePolling';
import styles from './ChatWithSupervisor.module.css';

function dialogError(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.error === 'function') {
    return window.dialog.error(message, options);
  }
  return Promise.resolve();
}

export default function ChatWithSupervisor({ onNavigate }) {
  const [currentUserId, setCurrentUserId] = useState(null);
  const [supervisorId, setSupervisorId] = useState(null);
  const [supervisorName, setSupervisorName] = useState('Supervisor');
  const [gate, setGate] = useState(null); // null | 'none' | 'inactive'
  const [messages, setMessages] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [draft, setDraft] = useState('');
  const containerRef = useRef(null);

  const loadMessages = useCallback(async (uid, sid) => {
    if (!uid || !sid) return;
    try {
      const data = await api.getConversation(uid, sid);
      setMessages(data || []);
      setLoadError(false);
    } catch (error) {
      console.error('Failed to load messages:', error);
      if (error.message && (error.message.includes('403') || error.message.includes('Chat is only permitted'))) {
        setGate('inactive');
      } else {
        setLoadError(true);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const uid = parseInt(localStorage.getItem('userId'), 10);
      let sid = parseInt(localStorage.getItem('chatWithUserId'), 10);
      if (cancelled) return;
      setCurrentUserId(uid);
      setSupervisorId(Number.isNaN(sid) ? null : sid);

      const storedSupervisorName = localStorage.getItem('chatWithUserName');
      if (storedSupervisorName) setSupervisorName(storedSupervisorName);

      // API overrides localStorage per original.
      try {
        if (uid && api && api.getFarmerChatInfo) {
          const chatInfo = await api.getFarmerChatInfo(uid);
          if (cancelled) return;
          if (chatInfo && chatInfo.hasActiveSupervisor) {
            setSupervisorId(chatInfo.supervisorId);
            setSupervisorName(chatInfo.supervisorName);
            sid = chatInfo.supervisorId;
          } else if (!chatInfo || !chatInfo.hasActiveSupervisor) {
            setGate('none');
            return;
          }
        }
      } catch (err) {
        console.warn('Could not check farmer chat info from API:', err);
      }

      if (cancelled) return;
      await loadMessages(uid, sid);
    }
    init();

    registerSocket('Farmer', parseInt(localStorage.getItem('userId'), 10));
    return () => { cancelled = true; };
  }, [loadMessages]);

  // Live socket updates with sender/receiver match + data-msg-id dedupe.
  useEffect(() => {
    if (currentUserId == null || supervisorId == null) return undefined;
    const handler = (data) => {
      if (data.action === 'created' &&
        ((data.data.senderId === supervisorId && data.data.receiverId === currentUserId) ||
         (data.data.senderId === currentUserId && data.data.receiverId === supervisorId))) {
        appendMessage(data.data);
      }
    };
    on('messages:change', handler);
    return () => { off('messages:change', handler); };
  }, [currentUserId, supervisorId]);

  function appendMessage(msg) {
    setMessages((prev) => {
      if (!prev) return [msg];
      if (msg && msg.id !== undefined && msg.id !== null &&
        prev.some((m) => m && m.id !== undefined && m.id !== null && String(m.id) === String(msg.id))) {
        return prev;
      }
      return [...prev, msg];
    });
  }

  usePolling(() => {
    if (!gate) loadMessages(currentUserId, supervisorId);
  }, 8000);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function sendMessage() {
    const messageText = draft.trim();
    if (!messageText || !currentUserId || !supervisorId) return;
    try {
      const result = await api.sendMessage({
        senderId: currentUserId,
        receiverId: supervisorId,
        content: messageText,
      });
      setDraft('');
      appendMessage(result.data || result);
    } catch (error) {
      console.error('Failed to send message:', error);
      await dialogError(error.message || 'Failed to send message. Please try again.', { title: 'Error' });
    }
  }

  const gated = gate !== null;

  function renderBody() {
    if (gate === 'none') {
      return (
        <div className={styles.noData} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '24px', color: '#991B1B', textAlign: 'center' }}>
          <strong style={{ display: 'block', fontSize: '15px', marginBottom: '6px' }}>No Active Supervisor Assigned</strong>
          <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 12px 0' }}>You can only chat with an agricultural supervisor once they have accepted your supervision request.</p>
          <button
            onClick={() => onNavigate && onNavigate('find-supervisors')}
            style={{ padding: '8px 16px', background: '#00A955', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
          >
            Find a Supervisor
          </button>
        </div>
      );
    }
    if (gate === 'inactive') {
      return (
        <div className={styles.noData} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '24px', color: '#991B1B', textAlign: 'center' }}>
          <strong style={{ display: 'block', marginBottom: '4px' }}>Supervision Chat Inactive</strong>
          <span>Direct chat is only available once your supervisor accepts your plan request.</span>
        </div>
      );
    }
    if (loadError) {
      return <div className={styles.loading}>Failed to load messages</div>;
    }
    if (messages === null) {
      return <div className={styles.loading}>Loading messages...</div>;
    }
    if (messages.length === 0) {
      return <div className={styles.noData} style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>No messages yet. Send a message to start communicating with your supervisor!</div>;
    }
    return messages.map((msg, idx) => {
      const isYou = Number(msg.senderId) === Number(currentUserId);
      const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return (
        <div key={msg.id !== undefined && msg.id !== null ? msg.id : idx} className={`${styles.message} ${isYou ? styles.userMessage : styles.supervisorMessage}`} data-msg-id={msg.id !== undefined && msg.id !== null ? String(msg.id) : undefined}>
          <div className={styles.messageBubble}>
            {!isYou && (
              <p className={styles.senderName} style={{ fontWeight: 700, fontSize: '11px', color: '#059669', marginBottom: '2px' }}>{supervisorName}</p>
            )}
            <p className={styles.messageText}>{msg.content}</p>
            <p className={styles.messageTime}>{time}</p>
          </div>
        </div>
      );
    });
  }

  return (
    <div className={styles.page}>
      <div className={styles.chatContainer}>
        <header className={styles.chatHeader}>
          <button className={styles.backBtn} onClick={() => { window.location.href = '../farmer-dashboard/index.html'; }} aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className={styles.supervisorInfo}>
            <div className={styles.supervisorDetails}>
              <h1>Chat with Supervisor</h1>
            </div>
          </div>
        </header>

        <div className={styles.chatContent}>
          <div className={styles.dateDivider}>
            <div className={styles.line}></div>
            <span>TODAY</span>
            <div className={styles.line}></div>
          </div>

          <div className={styles.messagesContainer} id="messagesContainer" ref={containerRef}>
            {renderBody()}
          </div>
        </div>

        <div className={styles.chatInput}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              id="messageInput"
              placeholder="Type your message..."
              value={draft}
              disabled={gated}
              onChange={(e) => setDraft(e.target.value)}
              onKeyPress={(e) => { if (e.key === 'Enter') sendMessage(); }}
            />
            <button className={styles.sendBtn} id="sendBtn" onClick={sendMessage} disabled={gated}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
