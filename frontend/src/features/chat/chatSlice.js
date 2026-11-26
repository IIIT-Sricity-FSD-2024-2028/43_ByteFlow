import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { apiClient } from '../../services/apiClient';
import { messagesRepository } from '../farmerWorkers/repositories';

function errorMessage(error, fallback) {
  return error?.message || fallback;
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
  async ({ userId, peerId }, { dispatch, getState, rejectWithValue }) => {
    try {
      const messages = await apiClient.getConversation(userId, peerId);
      if (Number(getState().chat.supervisorId) === Number(peerId)) {
        dispatch(messagesRepository.actions.merge(messages));
      }
      return messages;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to load messages.'));
    }
  },
);

export const sendChatMessage = createAsyncThunk(
  'chat/sendChatMessage',
  async ({ senderId, receiverId, content }, { dispatch, rejectWithValue }) => {
    try {
      const message = await apiClient.sendMessage({ senderId, receiverId, content });
      dispatch(messagesRepository.actions.create(message));
      return message;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to send message.'));
    }
  },
);

// The backend update DTO currently supports read status only.
export const updateChatMessage = createAsyncThunk(
  'chat/updateMessage',
  async ({ id, changes }, { dispatch, rejectWithValue }) => {
    try {
      const message = await apiClient.updateMessage(id, changes);
      dispatch(messagesRepository.actions.update(message));
      return message;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to update message.'));
    }
  },
);

export const deleteChatMessage = createAsyncThunk(
  'chat/deleteMessage',
  async (id, { dispatch, rejectWithValue }) => {
    try {
      await apiClient.deleteMessage(id);
      dispatch(messagesRepository.actions.delete(id));
      return id;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to delete message.'));
    }
  },
);

export const markConversationAsRead = createAsyncThunk(
  'chat/markConversationAsRead',
  async ({ userId, peerId }, { dispatch, rejectWithValue }) => {
    try {
      await apiClient.markConversationAsRead(userId, peerId);
      dispatch(messagesRepository.actions.markConversationRead({ userId, peerId }));
      return { userId, peerId };
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to mark messages as read.'));
    }
  },
);

const initialState = {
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
    // 4 CRUD reducer operations
    create(state, action) {
      // Reducer operation for optimistic / client-created chat draft/message
      state.draft = action.payload?.content || '';
    },
    read(state, action) {
      if (action.payload) {
        state.draft = action.payload.draft ?? state.draft;
      }
    },
    update(state, action) {
      if (action.payload?.draft !== undefined) {
        state.draft = action.payload.draft;
      }
    },
    delete(state) {
      state.draft = '';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChatInfo.pending, (state, action) => {
        state.fetchChatInfoRequestId = action.meta.requestId;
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
      })
      .addCase(markConversationAsRead.rejected, (state, action) => {
        state.isMarkingRead = false;
        state.readError = action.payload || action.error.message || 'Failed to mark messages as read.';
        state.error = state.readError;
      });
  },
});

export const {
  setChatDraft,
  resetChat,
  create: createChatDraft,
  read: readChatState,
  update: updateChatDraft,
  delete: deleteChatDraft,
} = chatSlice.actions;

export const selectChat = (state) => state.chat;
export const selectChatSupervisorId = (state) => state.chat.supervisorId;
export const selectChatSupervisorName = (state) => state.chat.supervisorName;
export const selectChatPlanTitle = (state) => state.chat.planTitle;
export const selectChatIsLoading = (state) => state.chat.isLoading;
export const selectChatIsSending = (state) => state.chat.isSending;
export const selectChatError = (state) => state.chat.error;
export const selectChatAvailable = (state) => state.chat.chatAvailable;
export const selectChatDraft = (state) => state.chat.draft;

export const selectAllMessages = (state) => state.messages?.items || [];

export const selectConversationMessages = createSelector(
  [
    selectAllMessages,
    (state) => state.auth?.account?.user?.id,
    (state) => state.chat?.supervisorId,
  ],
  (items, userId, supervisorId) => {
    if (!userId || !supervisorId) return [];
    const uid = Number(userId);
    const sid = Number(supervisorId);
    return items
      .filter((message) => (
        (Number(message.senderId) === uid && Number(message.receiverId) === sid) ||
        (Number(message.senderId) === sid && Number(message.receiverId) === uid)
      ))
      .sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));
  },
);

export const selectUnreadMessageCount = createSelector(
  [
    selectAllMessages,
    (state) => state.auth?.account?.user?.id,
  ],
  (items, userId) => {
    if (!userId) return 0;
    const uid = Number(userId);
    return items.filter((m) => Number(m.receiverId) === uid && !m.isRead).length;
  },
);

export default chatSlice.reducer;
