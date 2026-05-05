let currentUserId = null;
let supervisorId = null;
let supervisorName = 'Ranvijay Sharma';

document.addEventListener('DOMContentLoaded', async function() {
    currentUserId = parseInt(localStorage.getItem('userId'));
    supervisorId = parseInt(localStorage.getItem('chatWithUserId') || '2');

    const storedSupervisorName = localStorage.getItem('chatWithUserName');
    if (storedSupervisorName) {
        supervisorName = storedSupervisorName;
    }

    updateSupervisorInfo();

    await loadMessages();

    api.registerSocket('Farmer', currentUserId);

    api.on('messages:change', (data) => {
        if (data.action === 'created') {
            appendMessage(data.data, true);
        }
    });

    setInterval(loadMessages, 30000);
});

function updateSupervisorInfo() {
    const supervisorNameEl = document.querySelector('.supervisor-name');
    if (supervisorNameEl) supervisorNameEl.textContent = supervisorName;
}

async function loadMessages() {
    const messagesContainer = document.getElementById('messagesContainer');
    if (!messagesContainer) return;

    try {
        const messages = await api.getConversation(currentUserId, supervisorId);
        renderMessages(messages, messagesContainer);
    } catch (error) {
        console.error('Failed to load messages:', error);
        messagesContainer.innerHTML = '<div class="loading">Failed to load messages</div>';
    }
}

function renderMessages(messages, container) {
    if (!messages || messages.length === 0) {
        container.innerHTML = '<div class="no-data">No messages yet. Start a conversation!</div>';
        return;
    }

    container.innerHTML = messages.map(msg => createMessageHTML(msg)).join('');
    container.scrollTop = container.scrollHeight;
}

function createMessageHTML(msg) {
    const isYou = msg.senderId === currentUserId;
    const messageClass = isYou ? 'user-message' : 'supervisor-message';
    const senderName = isYou ? '' : `<p class="sender-name">${supervisorName}</p>`;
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

    if (!messageText) return;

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
        alert('Failed to send message. Please try again.');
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
    div.textContent = text;
    return div.innerHTML;
}
