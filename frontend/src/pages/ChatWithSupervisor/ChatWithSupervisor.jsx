import { useEffect, useRef, useState, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import { on } from '../../services/socket';
import './ChatWithSupervisor.css';

export default function ChatWithSupervisor({ onBack, onNavigate }) {
  const [supervisorId, setSupervisorId] = useState(null);
  const [supervisorName, setSupervisorName] = useState('Supervisor');
  const [planTitle, setPlanTitle] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showNoSupervisor, setShowNoSupervisor] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const pollingIntervalRef = useRef(null);
  const processedMessageIdsRef = useRef(new Set());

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
    const currentUserId = localStorage.getItem('userId');
    if (!currentUserId || !supervisorId) return;

    try {
      const data = await apiClient.getConversation(currentUserId, supervisorId);
      if (data && data.length > 0) {
        setMessages(data);
      } else {
        setMessages([]);
      }
      setError(null);
      // Opening/refreshing the conversation is a read event for this recipient.
      apiClient.markConversationAsRead?.(currentUserId, supervisorId).catch(() => {});
    } catch (err) {
      if (err.message && (err.message.includes('403') || err.message.includes('Chat is only permitted'))) {
        setShowNoSupervisor(true);
      } else {
        setError('Failed to load messages');
      }
    }
  }, [supervisorId]);

  const sendMessage = async () => {
    const currentUserId = localStorage.getItem('userId');
    const messageText = inputValue.trim();

    if (!messageText || !currentUserId || !supervisorId || isSending) return;

    setIsSending(true);
    try {
      const messageData = {
        senderId: parseInt(currentUserId, 10),
        receiverId: supervisorId,
        content: messageText,
      };

      const result = await apiClient.sendMessage(messageData);
      setInputValue('');
      setMessages((prev) => [...prev, result]);
      setTimeout(scrollToBottom, 50);
    } catch (err) {
      console.error('Failed to send message:', err);
      setError(err.message || 'Failed to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '/farmer/dashboard';
    }
  };

  useEffect(() => {
    const currentUserId = parseInt(localStorage.getItem('userId'), 10);
    const currentRole = localStorage.getItem('userRole');
    const storedSupervisorId = parseInt(localStorage.getItem('chatWithUserId'), 10);
    const storedSupervisorName = localStorage.getItem('chatWithUserName');
    const storedPlanTitle = localStorage.getItem('chatWithPlanTitle');

    if (storedSupervisorName) setSupervisorName(storedSupervisorName);
    if (storedPlanTitle) setPlanTitle(storedPlanTitle);

    const checkChatAccess = async () => {
      try {
        // The supervisor-chat info endpoint is farmer-only. A supervisor
        // opening a farmer's chat already has the farmer id in storage.
        if (currentUserId && currentRole === 'Farmer' && apiClient.getFarmerChatInfo) {
          const chatInfo = await apiClient.getFarmerChatInfo(currentUserId);
          if (chatInfo && chatInfo.hasActiveSupervisor) {
            setSupervisorId(chatInfo.supervisorId);
            setSupervisorName(chatInfo.supervisorName);
            setPlanTitle(chatInfo.planTitle);
            localStorage.setItem('chatWithUserId', chatInfo.supervisorId.toString());
            localStorage.setItem('chatWithUserName', chatInfo.supervisorName);
            localStorage.setItem('chatWithPlanTitle', chatInfo.planTitle);
          } else if (storedSupervisorId) {
            setSupervisorId(storedSupervisorId);
          } else {
            setShowNoSupervisor(true);
            setIsLoading(false);
            return;
          }
        } else if (storedSupervisorId) {
          setSupervisorId(storedSupervisorId);
        } else {
          setShowNoSupervisor(true);
          setIsLoading(false);
          return;
        }
      } catch (err) {
        console.warn('Could not check farmer chat info from API:', err);
        if (!storedSupervisorId) {
          setShowNoSupervisor(true);
          setIsLoading(false);
          return;
        }
        setSupervisorId(storedSupervisorId);
      }

      setIsLoading(false);
      await loadMessages();

      pollingIntervalRef.current = setInterval(loadMessages, 8000);

      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
      };
    };

    checkChatAccess();
  }, [loadMessages]);

  useEffect(() => {
    if (!supervisorId) return undefined;
    const unsubscribe = on('messages:change', () => loadMessages());
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [supervisorId, loadMessages]);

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

  if (showNoSupervisor || (!supervisorId && !error)) {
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
              <span>Direct chat is only available once your supervisor accepts your plan request.</span>
            </div>
          )}
          
          {messages.length === 0 && !error && (
            <div className="no-data" style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
              No messages yet. Send a message to start communicating with your supervisor!
            </div>
          )}

          {messages.map((msg) => {
            const isYou = String(msg.senderId) === String(localStorage.getItem('userId'));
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
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={!supervisorId || isSending}
          />
          <button
            className="send-btn"
            onClick={sendMessage}
            disabled={!inputValue.trim() || !supervisorId || isSending}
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