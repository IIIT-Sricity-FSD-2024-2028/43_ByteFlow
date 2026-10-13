let currentUserId = null;
let supervisorId = null;
let supervisorName = 'Supervisor';
let planTitle = '';

document.addEventListener('DOMContentLoaded', async function() {
    currentUserId = parseInt(localStorage.getItem('userId'), 10);
    supervisorId = parseInt(localStorage.getItem('chatWithUserId'), 10);

    const storedSupervisorName = localStorage.getItem('chatWithUserName');
    if (storedSupervisorName) {
        supervisorName = storedSupervisorName;
    }
    const storedPlanTitle = localStorage.getItem('chatWithPlanTitle');
    if (storedPlanTitle) {
        planTitle = storedPlanTitle;
    }

    try {
        if (currentUserId && api && api.getFarmerChatInfo) {
            const chatInfo = await api.getFarmerChatInfo(currentUserId);
            if (chatInfo && chatInfo.hasActiveSupervisor) {
                supervisorId = chatInfo.supervisorId;
                supervisorName = chatInfo.supervisorName;
                planTitle = chatInfo.planTitle;
            } else if (!chatInfo || !chatInfo.hasActiveSupervisor) {
                const container = document.getElementById('messagesContainer');
                if (container) {
                    container.innerHTML = `
                        <div class="no-data" style="background:#FEF2F2; border:1px solid #FECACA; border-radius:10px; padding:24px; color:#991B1B; text-align:center;">
                            <strong style="display:block; font-size:15px; margin-bottom:6px;">No Active Supervisor Assigned</strong>
                            <p style="font-size:13px; color:#64748B; margin:0 0 12px 0;">You can only chat with an agricultural supervisor once they have accepted your supervision request.</p>
                            <button onclick="window.location.href='../find-supervisors/index.html'" style="padding:8px 16px; background:#00A955; color:white; border:none; border-radius:8px; font-weight:600; cursor:pointer;">
                                Find a Supervisor
                            </button>
                        </div>
                    `;
                }
                const input = document.getElementById('messageInput');
                const sendBtn = document.getElementById('sendBtn');
                if (input) input.disabled = true;
                if (sendBtn) sendBtn.disabled = true;
                return;
            }
        }
    } catch (err) {
        console.warn('Could not check farmer chat info from API:', err);
    }

    updateSupervisorInfo();
    await loadMessages();

    if (api && api.registerSocket) {
        api.registerSocket('Farmer', currentUserId);
        api.on('messages:change', (data) => {
            if (data.action === 'created' && 
                ((data.data.senderId === supervisorId && data.data.receiverId === currentUserId) ||
                 (data.data.senderId === currentUserId && data.data.receiverId === supervisorId))) {
                appendMessage(data.data, true);
            }
        });
    }

    setInterval(loadMessages, 8000);
});

function updateSupervisorInfo() {
    const supervisorNameEl = document.querySelector('.supervisor-name');
    const headerTitle = document.querySelector('.chat-header-title');
    const subInfo = document.querySelector('.chat-header-info');
    
    if (supervisorNameEl) supervisorNameEl.textContent = supervisorName;
    if (headerTitle) headerTitle.textContent = supervisorName;
    if (subInfo && planTitle) {
        let tag = subInfo.querySelector('.plan-tag-header');
        if (!tag) {
            tag = document.createElement('span');
            tag.className = 'plan-tag-header';
            tag.style.cssText = 'background:#DCFCE7; color:#166534; font-size:11px; font-weight:600; padding:2px 8px; border-radius:10px; margin-left:8px;';
            subInfo.appendChild(tag);
        }
        tag.textContent = planTitle;
    }
}

async function loadMessages() {
    const messagesContainer = document.getElementById('messagesContainer');
    if (!messagesContainer || !supervisorId || !currentUserId) return;

    try {
        const messages = await api.getConversation(currentUserId, supervisorId);
        renderMessages(messages, messagesContainer);
    } catch (error) {
        console.error('Failed to load messages:', error);
        if (error.message && (error.message.includes('403') || error.message.includes('Chat is only permitted'))) {
            messagesContainer.innerHTML = `
                <div class="no-data" style="background:#FEF2F2; border:1px solid #FECACA; border-radius:10px; padding:24px; color:#991B1B; text-align:center;">
                    <strong style="display:block; margin-bottom:4px;">Supervision Chat Inactive</strong>
                    <span>Direct chat is only available once your supervisor accepts your plan request.</span>
                </div>
            `;
            const input = document.getElementById('messageInput');
            const sendBtn = document.getElementById('sendBtn');
            if (input) input.disabled = true;
            if (sendBtn) sendBtn.disabled = true;
        } else {
            messagesContainer.innerHTML = '<div class="loading">Failed to load messages</div>';
        }
    }
}

function renderMessages(messages, container) {
    if (!messages || messages.length === 0) {
        container.innerHTML = '<div class="no-data" style="text-align:center; padding:30px; color:#64748B;">No messages yet. Send a message to start communicating with your supervisor!</div>';
        return;
    }

    container.innerHTML = messages.map(msg => createMessageHTML(msg)).join('');
    container.scrollTop = container.scrollHeight;
}

function createMessageHTML(msg) {
    const isYou = Number(msg.senderId) === Number(currentUserId);
    const messageClass = isYou ? 'user-message' : 'supervisor-message';
    const senderName = isYou ? '' : `<p class="sender-name" style="font-weight:700; font-size:11px; color:#059669; margin-bottom:2px;">${escapeHtml(supervisorName)}</p>`;
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return `
        <div class="message ${messageClass}">
            <div class="message-bubble">
                ${senderName}
                <p class="message-text">${escapeHtml(msg.content)}</p>
                <p class="message-time">${time}</p>
            </div>
        </div>
    `;
}

function appendMessage(msg, scrollToBottom) {
    const messagesContainer = document.getElementById('messagesContainer');
    if (!messagesContainer) return;

    // Dedupe: the message can arrive twice — once from the POST response
    // and once from the WebSocket `messages:change` broadcast. If a DOM
    // node with the same message id already exists, skip the append.
    if (msg && msg.id !== undefined && msg.id !== null) {
        const existing = messagesContainer.querySelector(`[data-msg-id="${msg.id}"]`);
        if (existing) return;
    }

    const noDataEl = messagesContainer.querySelector('.no-data');
    if (noDataEl) noDataEl.remove();

    const loadingEl = messagesContainer.querySelector('.loading');
    if (loadingEl) loadingEl.remove();

    const div = document.createElement('div');
    div.innerHTML = createMessageHTML(msg);
    const newMessage = div.firstElementChild;
    if (msg && msg.id !== undefined && msg.id !== null) {
        newMessage.setAttribute('data-msg-id', String(msg.id));
    }
    messagesContainer.appendChild(newMessage);

    if (scrollToBottom) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

async function sendMessage() {
    const input = document.getElementById('messageInput');
    const messageText = input.value.trim();

    if (!messageText || !currentUserId || !supervisorId) return;

    try {
        const messageData = {
            senderId: currentUserId,
            receiverId: supervisorId,
            content: messageText
        };

        const result = await api.sendMessage(messageData);
        input.value = '';
        appendMessage(result.data || result, true);
    } catch (error) {
        console.error('Failed to send message:', error);
        await dialog.error(error.message || 'Failed to send message. Please try again.', { title: 'Error' });
    }
}

document.getElementById('sendBtn')?.addEventListener('click', sendMessage);

document.getElementById('messageInput')?.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}
