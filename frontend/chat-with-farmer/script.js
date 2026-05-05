let currentUserId = null;
let farmerId = null;
let farmerName = 'Ranvijay';

document.addEventListener('DOMContentLoaded', async function() {
    currentUserId = parseInt(localStorage.getItem('userId'));
    farmerId = parseInt(localStorage.getItem('chatWithUserId') || '3');

    const storedFarmerName = localStorage.getItem('chatWithUserName');
    if (storedFarmerName) {
        farmerName = storedFarmerName;
    }

    updateFarmerInfo();

    await loadMessages();

    api.registerSocket('Supervisor', currentUserId);

    api.on('messages:change', (data) => {
        if (data.action === 'created') {
            appendMessage(data.data, true);
        }
    });

    setInterval(loadMessages, 30000);
});

function updateFarmerInfo() {
    const farmerNameEl = document.querySelector('.farmer-name');
    const chatHeader = document.querySelector('.chat-header-line h2');
    if (farmerNameEl) farmerNameEl.textContent = farmerName;
    if (chatHeader) chatHeader.textContent = farmerName;
}

async function loadMessages() {
    const messagesContainer = document.getElementById('chatMessages');
    if (!messagesContainer) return;

    try {
        const messages = await api.getConversation(currentUserId, farmerId);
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
    const messageClass = isYou ? 'you-message' : 'farmer-message';
    const senderName = isYou ? '' : `<p>${farmerName}</p>`;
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

    if (!messageText) return;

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
        alert('Failed to send message. Please try again.');
    }
}

document.getElementById('messageInput')?.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
