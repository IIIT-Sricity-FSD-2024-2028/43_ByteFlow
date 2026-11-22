import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiClient } from '../../services/apiClient';

function errorMessage(error, fallback) {
  return error?.message || fallback;
}

function uniqueMessages(messages) {
  const byId = new Map();
  (Array.isArray(messages) ? messages : []).forEach((message) => {
    if (message?.id !== undefined && message?.id !== null) {
      byId.set(String(message.id), message);
    }
  });
  return [...byId.values()].sort((a, b) => {
    const timeDifference = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    return timeDifference || Number(a.id) - Number(b.id);
  });
}

function mergeMessages(current, incoming) {
  return uniqueMessages([...current, ...(Array.isArray(incoming) ? incoming : [])]);
}

export const fetchChatInfo = createAsyncThunk(
  'chat/fetchChatInfo',
  async ({ userId, role, peerId, peerName }, { rejectWithValue }) => {
    try {
      if (!userId || !role) {
        return rejectWithValue('Sign in to open this conversation.');
      }

      if (String(role).toLowerCase() === 'farmer') {
        const info = await apiClient.getFarmerChatInfo(userId);
        return {
          chatAvailable: Boolean(info?.hasActiveSupervisor),
          supervisorId: info?.hasActiveSupervisor ? Number(info.supervisorId) : null,
          supervisorName: info?.supervisorName || 'Supervisor',
          planTitle: info?.planTitle || '',
        };
      }

      if (String(role).toLowerCase() === 'supervisor') {
        if (!peerId || !Number.isFinite(Number(peerId))) {
          return {
            chatAvailable: false,
            supervisorId: null,
            supervisorName: 'Farmer',
            planTitle: '',
          };
        }
        const conversations = await apiClient.getSupervisorConversations(userId);
        const conversation = (Array.isArray(conversations) ? conversations : []).find(
          (item) => Number(item.farmerId) === Number(peerId),
        );
        return {
          chatAvailable: Boolean(conversation),
          supervisorId: conversation ? Number(conversation.farmerId) : null,
          supervisorName: conversation?.farmerName || peerName || 'Farmer',
          planTitle: conversation?.planTitle || '',
        };
      }

      return {
        chatAvailable: false,
        supervisorId: null,
        supervisorName: 'Supervisor',
        planTitle: '',
      };
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to load chat information.'));
    }
  },
);

export const fetchConversationMessages = createAsyncThunk(
  'chat/fetchConversationMessages',
  async ({ userId, peerId }, { rejectWithValue }) => {
    try {
      return await apiClient.getConversation(userId, peerId);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to load messages.'));
    }
  },
);

export const sendChatMessage = createAsyncThunk(
  'chat/sendChatMessage',
  async ({ senderId, receiverId, content }, { rejectWithValue }) => {
    try {
      return await apiClient.sendMessage({ senderId, receiverId, content });
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to send message.'));
    }
  },
);

// The backend update DTO currently supports read status only.
export const updateChatMessage = createAsyncThunk(
  'chat/updateMessage',
  async ({ id, changes }, { rejectWithValue }) => {
    try {
      return await apiClient.updateMessage(id, changes);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to update message.'));
    }
  },
);

export const deleteChatMessage = createAsyncThunk(
  'chat/deleteMessage',
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.deleteMessage(id);
      return id;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to delete message.'));
    }
  },
);

export const markConversationAsRead = createAsyncThunk(
  'chat/markConversationAsRead',
  async ({ userId, peerId }, { rejectWithValue }) => {
    try {
      await apiClient.markConversationAsRead(userId, peerId);
      return { userId, peerId };
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to mark messages as read.'));
    }
  },
);

const initialState = {
  messages: [],
  supervisorId: null,
  supervisorName: 'Supervisor',
  planTitle: '',
  isLoading: true,
  messagesLoaded: false,
  isSending: false,
  isMarkingRead: false,
  error: null,
  readError: null,
  draft: '',
  isUpdatingMessage: false,
  isDeletingMessage: false,
  chatAvailable: false,
  fetchChatInfoRequestId: null,
  fetchMessagesRequestId: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setChatDraft(state, action) {
      state.draft = action.payload || '';
    },
    resetChat(state) {
      Object.assign(state, initialState, { isLoading: false });
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChatInfo.pending, (state, action) => {
        state.fetchChatInfoRequestId = action.meta.requestId;
        state.messages = [];
        state.supervisorId = null;
        state.supervisorName = 'Supervisor';
        state.planTitle = '';
        state.isLoading = true;
        state.messagesLoaded = false;
        state.isSending = false;
        state.isMarkingRead = false;
        state.chatAvailable = false;
        state.error = null;
        state.readError = null;
        state.fetchMessagesRequestId = null;
        state.draft = '';
      })
      .addCase(fetchChatInfo.fulfilled, (state, action) => {
        if (state.fetchChatInfoRequestId !== action.meta.requestId) return;
        state.fetchChatInfoRequestId = null;
        state.chatAvailable = action.payload.chatAvailable;
        state.supervisorId = action.payload.supervisorId;
        state.supervisorName = action.payload.supervisorName;
        state.planTitle = action.payload.planTitle;
        state.isLoading = action.payload.chatAvailable;
      })
      .addCase(fetchChatInfo.rejected, (state, action) => {
        if (state.fetchChatInfoRequestId !== action.meta.requestId) return;
        state.fetchChatInfoRequestId = null;
        state.isLoading = false;
        state.error = action.payload || action.error.message || 'Failed to load chat information.';
      })
      .addCase(fetchConversationMessages.pending, (state, action) => {
        state.fetchMessagesRequestId = action.meta.requestId;
        if (!state.messagesLoaded) state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchConversationMessages.fulfilled, (state, action) => {
        if (
          state.fetchMessagesRequestId !== action.meta.requestId ||
          Number(action.meta.arg.peerId) !== Number(state.supervisorId)
        ) return;
        state.fetchMessagesRequestId = null;
        state.messages = mergeMessages(state.messages, action.payload);
        state.messagesLoaded = true;
        state.isLoading = false;
        state.error = null;
      })
      .addCase(fetchConversationMessages.rejected, (state, action) => {
        if (state.fetchMessagesRequestId !== action.meta.requestId) return;
        state.fetchMessagesRequestId = null;
        state.isLoading = false;
        state.error = action.payload || action.error.message || 'Failed to load messages.';
      })
      .addCase(sendChatMessage.pending, (state) => {
        state.isSending = true;
        state.error = null;
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.isSending = false;
        if (Number(action.meta.arg.receiverId) === Number(state.supervisorId)) {
          state.messages = mergeMessages(state.messages, [action.payload]);
        }
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.isSending = false;
        state.error = action.payload || action.error.message || 'Failed to send message.';
      })
      .addCase(updateChatMessage.pending, (state) => {
        state.isUpdatingMessage = true;
        state.error = null;
      })
      .addCase(updateChatMessage.fulfilled, (state, action) => {
        state.isUpdatingMessage = false;
        state.messages = mergeMessages(
          state.messages.filter((message) => String(message.id) !== String(action.payload.id)),
          [action.payload],
        );
      })
      .addCase(updateChatMessage.rejected, (state, action) => {
        state.isUpdatingMessage = false;
        state.error = action.payload || action.error.message || 'Failed to update message.';
      })
      .addCase(deleteChatMessage.pending, (state) => {
        state.isDeletingMessage = true;
        state.error = null;
      })
      .addCase(deleteChatMessage.fulfilled, (state, action) => {
        state.isDeletingMessage = false;
        state.messages = state.messages.filter((message) => String(message.id) !== String(action.payload));
      })
      .addCase(deleteChatMessage.rejected, (state, action) => {
        state.isDeletingMessage = false;
        state.error = action.payload || action.error.message || 'Failed to delete message.';
      })
      .addCase(markConversationAsRead.pending, (state) => {
        state.isMarkingRead = true;
        state.readError = null;
      })
      .addCase(markConversationAsRead.fulfilled, (state, action) => {
        state.isMarkingRead = false;
        state.readError = null;
        if (Number(action.payload.peerId) !== Number(state.supervisorId)) return;
        state.messages = state.messages.map((message) =>
          Number(message.senderId) === Number(action.payload.peerId)
            ? { ...message, isRead: true }
            : message,
        );
      })
      .addCase(markConversationAsRead.rejected, (state, action) => {
        state.isMarkingRead = false;
        state.readError = action.payload || action.error.message || 'Failed to mark messages as read.';
        state.error = state.readError;
      });
  },
});

export const { setChatDraft, resetChat } = chatSlice.actions;
export default chatSlice.reducer;
