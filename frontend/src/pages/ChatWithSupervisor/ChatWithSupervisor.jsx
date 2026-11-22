import { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useAuth } from '../../features/auth/useAuth';
import { on } from '../../services/socket';
import {
  fetchChatInfo,
  fetchConversationMessages,
  markConversationAsRead,
  resetChat,
  setChatDraft,
  sendChatMessage,
} from '../../features/chat/chatSlice';
import './ChatWithSupervisor.css';
import { goTo } from '../../services/navigation';

export default function ChatWithSupervisor({ onBack, onNavigate }) {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const {
    supervisorId,
    supervisorName,
    planTitle,
    messages,
    isLoading,
    isSending,
    error,
    chatAvailable,
    draft,
  } = useSelector((state) => state.chat);
  const [searchParams] = useSearchParams();
  const peerId = searchParams.get('peerId');
  const peerName = searchParams.get('peerName');
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
  };

  const loadMessages = useCallback(async () => {
    if (!user?.id || !supervisorId) return;
    const result = await dispatch(fetchConversationMessages({
      userId: user.id,
      peerId: supervisorId,
    }));
    if (fetchConversationMessages.fulfilled.match(result)) {
      dispatch(markConversationAsRead({ userId: user.id, peerId: supervisorId }));
    }
  }, [dispatch, supervisorId, user?.id]);

  const sendMessage = async () => {
    const messageText = draft.trim();

    if (!messageText || !user?.id || !supervisorId || isSending) return;

    try {
      await dispatch(sendChatMessage({
        senderId: Number(user.id),
        receiverId: Number(supervisorId),
        content: messageText,
      })).unwrap();
      dispatch(setChatDraft(''));
      setTimeout(scrollToBottom, 50);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      goTo('/farmer/dashboard');
    }
  };

  useEffect(() => {
    dispatch(fetchChatInfo({
      userId: user?.id,
      role: user?.role,
      peerId,
      peerName,
    }));
  }, [dispatch, peerId, peerName, user?.id, user?.role]);

  useEffect(() => () => dispatch(resetChat()), [dispatch]);

  useEffect(() => {
    if (!chatAvailable || !supervisorId) return undefined;
    loadMessages();
    pollingIntervalRef.current = setInterval(loadMessages, 8000);
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [chatAvailable, loadMessages, supervisorId]);

  useEffect(() => {
    if (!supervisorId) return undefined;
    const unsubscribe = on('messages:change', loadMessages);
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [loadMessages, supervisorId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  if (isLoading) {
    return (
      <div className="chat-container">
        <header className="chat-header">
          <BackButton onClick={handleBack} />
          <div className="supervisor-info">
            <div className="supervisor-details">
              <h1>Chat with Supervisor</h1>
            </div>
          </div>
        </header>
        <div className="chat-content">
          <div className="messages-container">
            <div className="loading">Loading messages...</div>
            <div ref={messagesEndRef} />
          </div>
        </div>
        <div className="chat-input">
          <div className="input-wrapper">
            <input type="text" placeholder="Type your message..." disabled />
            <button className="send-btn" disabled>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!chatAvailable && !error) {
    return (
      <div className="chat-container">
        <header className="chat-header">
          <BackButton onClick={handleBack} />
          <div className="supervisor-info">
            <div className="supervisor-details">
              <h1>Chat with Supervisor</h1>
            </div>
          </div>
        </header>
        <div className="chat-content">
          <div className="messages-container">
            <div className="no-data" style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '24px', color: '#991B1B', textAlign: 'center' }}>
              <strong style={{ display: 'block', fontSize: '15px', marginBottom: '6px' }}>No Active Supervisor Assigned</strong>
              <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 12px 0' }}>You can only chat with an agricultural supervisor once they have accepted your supervision request.</p>
              <button onClick={handleBack} style={{ padding: '8px 16px', background: '#00A955', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>
                Back to Dashboard
              </button>
            </div>
            <div ref={messagesEndRef} />
          </div>
        </div>
        <div className="chat-input">
          <div className="input-wrapper">
            <input type="text" placeholder="Type your message..." disabled />
            <button className="send-btn" disabled>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-container">
      <header className="chat-header">
        <BackButton onClick={handleBack} />
        <div className="supervisor-info">
          <div className="supervisor-details">
            <h1 className="chat-header-title">{supervisorName}</h1>
            {planTitle && (
              <span className="plan-tag-header">{planTitle}</span>
            )}
          </div>
        </div>
      </header>

      <div className="chat-content">
        <div className="date-divider">
          <div className="line" />
          <span>TODAY</span>
          <div className="line" />
        </div>

        <div className="messages-container" ref={messagesContainerRef}>
          {error && (
            <div className="no-data" style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '24px', color: '#991B1B', textAlign: 'center' }}>
              <strong style={{ display: 'block', marginBottom: '4px' }}>Supervision Chat Inactive</strong>
              <span>{error}</span>
            </div>
          )}
          
          {messages.length === 0 && !error && (
            <div className="no-data" style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
              No messages yet. Send a message to start communicating with your {String(user?.role).toLowerCase() === 'supervisor' ? 'farmer' : 'supervisor'}!
            </div>
          )}

          {messages.map((msg) => {
            const isYou = String(msg.senderId) === String(user?.id);
            return (
              <div key={msg.id} className={`message ${isYou ? 'user-message' : 'supervisor-message'}`} data-msg-id={msg.id}>
                <div className="message-bubble">
                  {!isYou && (
                    <p className="sender-name">{supervisorName}</p>
                  )}
                  <p className="message-text">{escapeHtml(msg.content)}</p>
                  <p className="message-time">{formatTime(msg.timestamp)}</p>
                </div>
              </div>
            );
          })}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="chat-input">
        <div className="input-wrapper">
          <input
            type="text"
            id="messageInput"
            placeholder="Type your message..."
            value={draft}
            onChange={(e) => dispatch(setChatDraft(e.target.value))}
            onKeyPress={handleKeyPress}
            disabled={!supervisorId || isSending}
          />
          <button
            className="send-btn"
            onClick={sendMessage}
            disabled={!draft.trim() || !supervisorId || isSending}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
