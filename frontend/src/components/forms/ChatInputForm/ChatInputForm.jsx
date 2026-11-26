import { useState, useRef, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  selectChatDraft,
  selectChatIsSending,
  selectChatSupervisorId,
  sendChatMessage,
  setChatDraft,
} from '../../../features/chat/chatSlice';
import './ChatInputForm.css';

export default function ChatInputForm({ 
  onSendMessage, 
  userRole,
  placeholder = 'Type a message...',
  maxLength = 1000,
  showAttachments = true,
  showVoice = false,
  disabled = false
}) {
  const dispatch = useDispatch();
  const reduxUser = useSelector((state) => state.auth?.account?.user || state.currentUser?.user);
  const reduxDraft = useSelector(selectChatDraft);
  const reduxIsSending = useSelector(selectChatIsSending);
  const supervisorId = useSelector(selectChatSupervisorId);

  const [message, setMessage] = useState(reduxDraft || '');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const textareaRef = useRef(null);
  const emojiPickerRef = useRef(null);

  // Keep local message state synchronized with Redux chat draft
  useEffect(() => {
    if (reduxDraft !== undefined && reduxDraft !== message) {
      setMessage(reduxDraft);
    }
  }, [reduxDraft]);

  const effectiveRole = userRole || reduxUser?.role || 'Worker';
  const isInputDisabled = disabled || reduxIsSending;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim() && attachments.length === 0) return;
    if (isInputDisabled) return;
    
    const payload = {
      text: message.trim(),
      attachments: [...attachments],
      timestamp: new Date().toISOString(),
      role: effectiveRole,
    };

    if (onSendMessage) {
      onSendMessage(payload);
    } else if (reduxUser?.id && supervisorId && message.trim()) {
      dispatch(sendChatMessage({
        senderId: Number(reduxUser.id),
        receiverId: Number(supervisorId),
        content: message.trim(),
      }));
    }
    
    setMessage('');
    dispatch(setChatDraft(''));
    setAttachments([]);
    textareaRef.current?.focus();
  };

  const handleMessageChange = (e) => {
    const val = e.target.value;
    setMessage(val);
    dispatch(setChatDraft(val));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const validFiles = files.filter(f => {
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (f.size > maxSize) {
        alert(`File "${f.name}" is too large. Max size is 10MB.`);
        return false;
      }
      return true;
    });
    
    const newAttachments = validFiles.map(file => ({
      id: Date.now() + Math.random(),
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
      file
    }));
    
    setAttachments(prev => [...prev, ...newAttachments].slice(0, 5));
  };

  const removeAttachment = (id) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const commonEmojis = ['👍', '👎', '❤️', '😊', '😢', '🎉', '🔥', '✅', '❌', '⏰', '🌾', '🚜', '💰', '📋', '📦'];

  return (
    <form className="chat-input-form" onSubmit={handleSubmit}>
      {attachments.length > 0 && (
        <div className="attachments-preview" role="list" aria-label="Attachments">
          {attachments.map((att) => (
            <div key={att.id} className="attachment-item" role="listitem">
              {att.type.startsWith('image/') ? (
                <img src={att.url} alt={att.name} className="attachment-thumb" />
              ) : (
                <span className="attachment-icon">📄</span>
              )}
              <div className="attachment-info">
                <span className="attachment-name">{att.name}</span>
                <span className="attachment-size">{formatFileSize(att.size)}</span>
              </div>
              <button 
                type="button"
                className="attachment-remove"
                onClick={() => removeAttachment(att.id)}
                aria-label={`Remove ${att.name}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="input-wrapper">
        {showAttachments && (
          <label className="input-btn attach-btn" htmlFor="chat-file-input">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.49" />
            </svg>
            <input 
              id="chat-file-input"
              type="file" 
              multiple 
              accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
              onChange={handleFileSelect}
              className="file-input"
              disabled={isInputDisabled}
            />
          </label>
        )}

        <textarea
          ref={textareaRef}
          className="chat-textarea"
          value={message}
          onChange={handleMessageChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={isInputDisabled}
          rows={1}
          aria-label="Chat message"
        />

        <div className="input-actions">
          {showEmojiPicker && (
            <div className="emoji-picker" ref={emojiPickerRef} role="listbox" aria-label="Emoji picker">
              {commonEmojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="emoji-btn"
                  onClick={() => {
                    const next = message + emoji;
                    setMessage(next);
                    dispatch(setChatDraft(next));
                    textareaRef.current?.focus();
                  }}
                  role="option"
                  aria-label={emoji}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="input-btn emoji-btn-trigger"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            aria-label="Emoji picker"
            aria-expanded={showEmojiPicker}
          >
            😊
          </button>

          {showVoice && (
            <button
              type="button"
              className="input-btn voice-btn"
              aria-label="Voice message"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </button>
          )}

          <button
            type="submit"
            className="send-btn"
            disabled={isInputDisabled || (!message.trim() && attachments.length === 0)}
            aria-label="Send message"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </div>

      <div className="char-count">
        <span>{message.length}</span> / {maxLength}
      </div>
    </form>
  );
}