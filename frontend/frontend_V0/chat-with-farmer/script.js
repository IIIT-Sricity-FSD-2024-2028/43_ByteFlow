let currentUserId = null;
let farmerId = null;
let farmerName = 'Farmer';
let planTitle = '';

document.addEventListener('DOMContentLoaded', async function() {
    currentUserId = parseInt(localStorage.getItem('userId'), 10);
    farmerId = parseInt(localStorage.getItem('chatWithUserId'), 10);

    const storedFarmerName = localStorage.getItem('chatWithUserName');
    if (storedFarmerName) {
        farmerName = storedFarmerName;
    }
    const storedPlanTitle = localStorage.getItem('chatWithPlanTitle');
    if (storedPlanTitle) {
        planTitle = storedPlanTitle;
    }

    if (!farmerId) {
        const messagesContainer = document.getElementById('chatMessages');
        if (messagesContainer) {
            messagesContainer.innerHTML = '<div class="no-data">No farmer selected for chat. Please return to the dashboard.</div>';
        }
        return;
    }

    updateFarmerInfo();
    await loadMessages();

    if (api && api.registerSocket) {
        api.registerSocket('Supervisor', currentUserId);
        api.on('messages:change', (data) => {
            if (data.action === 'created' && 
                ((data.data.senderId === farmerId && data.data.receiverId === currentUserId) ||
                 (data.data.senderId === currentUserId && data.data.receiverId === farmerId))) {
                appendMessage(data.data, true);
            }
        });
    }

    setInterval(loadMessages, 8000);
});

function updateFarmerInfo() {
    const farmerNameEl = document.querySelector('.farmer-name');
    const chatHeader = document.querySelector('.chat-header-line h2');
    const subtitle = document.querySelector('.farmer-info');
    
    if (farmerNameEl) farmerNameEl.textContent = farmerName;
    if (chatHeader) chatHeader.textContent = farmerName;
    if (subtitle && planTitle) {
        let tag = subtitle.querySelector('.plan-tag-header');
        if (!tag) {
            tag = document.createElement('span');
            tag.className = 'plan-tag-header';
            tag.style.cssText = 'background:#DCFCE7; color:#166534; font-size:11px; font-weight:600; padding:2px 8px; border-radius:10px; margin-left:8px;';
            subtitle.appendChild(tag);
        }
        tag.textContent = planTitle;
    }
}

async function loadMessages() {
    const messagesContainer = document.getElementById('chatMessages');
    if (!messagesContainer || !farmerId || !currentUserId) return;

    try {
        const messages = await api.getConversation(currentUserId, farmerId);
        renderMessages(messages, messagesContainer);
    } catch (error) {
        console.error('Failed to load messages:', error);
        if (error.message && error.message.includes('403') || error.message.includes('Chat is only permitted')) {
            messagesContainer.innerHTML = `
                <div class="no-data" style="background:#FEF2F2; border:1px solid #FECACA; border-radius:10px; padding:20px; color:#991B1B; text-align:center;">
                    <strong style="display:block; margin-bottom:4px;">Chat Restricted</strong>
                    <span>Chat is only available for actively assigned farmers with an accepted plan.</span>
                </div>
            `;
            const input = document.getElementById('messageInput');
            if (input) input.disabled = true;
        } else {
            messagesContainer.innerHTML = '<div class="loading">Failed to load messages</div>';
        }
    }
}

function renderMessages(messages, container) {
    if (!messages || messages.length === 0) {
        container.innerHTML = '<div class="no-data" style="text-align:center; padding:30px; color:#64748B;">No messages yet. Send a message to start the conversation!</div>';
        return;
    }

    container.innerHTML = messages.map(msg => createMessageHTML(msg)).join('');
    container.scrollTop = container.scrollHeight;
}

function createMessageHTML(msg) {
    const isYou = Number(msg.senderId) === Number(currentUserId);
    const messageClass = isYou ? 'you-message' : 'farmer-message';
    const senderName = isYou ? '' : `<p style="font-size:11px; font-weight:700; color:#15803D; margin-bottom:2px;">${escapeHTML(farmerName)}</p>`;
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return `
        <div class="message ${messageClass}">
            <div class="message-content">
                ${senderName}
                <p class="message-text">${escapeHTML(msg.content)}</p>
                <span class="message-time">${time}</span>
            </div>
        </div>
    `;
}

function appendMessage(msg, scrollToBottom) {
    const messagesContainer = document.getElementById('chatMessages');
    if (!messagesContainer) return;

    const noDataEl = messagesContainer.querySelector('.no-data');
    if (noDataEl) noDataEl.remove();

    const loadingEl = messagesContainer.querySelector('.loading');
    if (loadingEl) loadingEl.remove();

    const div = document.createElement('div');
    div.innerHTML = createMessageHTML(msg);
    const newMessage = div.firstElementChild;
    messagesContainer.appendChild(newMessage);

    if (scrollToBottom) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

async function sendMessage() {
    const input = document.getElementById('messageInput');
    const messageText = input.value.trim();

    if (!messageText || !currentUserId || !farmerId) return;

    try {
        const messageData = {
            senderId: currentUserId,
            receiverId: farmerId,
            content: messageText
        };

        const result = await api.sendMessage(messageData);
        input.value = '';
        appendMessage(result.data || result, true);
    } catch (error) {
        console.error('Failed to send message:', error);
        await dialog.error(error.message || 'Failed to send message. Please ensure the farmer is actively assigned.', { title: 'Error' });
    }
}

document.getElementById('messageInput')?.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}
