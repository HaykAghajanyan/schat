import React, { useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { User, Chat, Message, Notification } from '../types';
import { ChatContext } from './chatContextTypes';
import {
  login as apiLogin,
  register as apiRegister,
  getCurrentUser,
  searchUsers as apiSearchUsers,
  getConversations,
  getConversation,
} from '../services/api';
import { BackendMessage, BackendUser, BackendConversation } from '../services/api';
import { WebSocketService, WSIncomingMessage } from '../services/websocket';

// -------- Helpers --------

const DUMMY_USER: User = { id: '', name: '', username: '', isOnline: false };
const TOKEN_KEY = 'chat_token';

function mapUser(u: BackendUser): User {
  return {
    id: String(u.id),
    name: u.username,
    username: u.username,
    isOnline: false,
  };
}

function mapMessage(msg: BackendMessage, chatId: string): Message {
  return {
    id: String(msg.id),
    chatId,
    senderId: String(msg.sender_id),
    content: msg.content,
    timestamp: new Date(msg.created_at),
    isRead: msg.is_read,
  };
}

function mapConversation(conv: BackendConversation, currentUser: User): Chat {
  const other = mapUser(conv.user);
  const chatId = `chat-${conv.user.id}`;
  const lastMsg: Message | undefined = conv.last_message
    ? {
        id: `last-${chatId}`,
        chatId,
        senderId: String(conv.last_sender_id),
        content: conv.last_message,
        timestamp: new Date(conv.last_message_at),
        isRead: conv.is_read,
      }
    : undefined;
  return {
    id: chatId,
    participants: [currentUser, other],
    messages: lastMsg ? [lastMsg] : [],
    lastMessage: lastMsg,
    unreadCount: conv.is_read ? 0 : 1,
    isGroup: false,
  };
}

// -------- Provider --------

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<User>(DUMMY_USER);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChatState] = useState<Chat | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [typingChatId, setTypingChatId] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const chatsRef = useRef<Chat[]>([]);
  const activeChatRef = useRef<Chat | null>(null);
  const currentUserRef = useRef<User>(DUMMY_USER);
  const wsRef = useRef<WebSocketService | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // -------- WebSocket message handler --------

  const handleWSMessage = useCallback((msg: WSIncomingMessage) => {
    if (msg.type === 'chat') {
      const senderId = String(msg.message.sender_id);
      const isOwnMessage = senderId === currentUserRef.current.id;

      // For echoed own messages use recipient_id to find the right chat;
      // skip adding since sendMessage() already added it optimistically.
      if (isOwnMessage) return;

      const chatId = `chat-${senderId}`;

      const newMessage: Message = {
        id: String(msg.message.id),
        chatId,
        senderId,
        content: msg.message.content,
        timestamp: new Date(msg.message.created_at),
        isRead: activeChatRef.current?.id === chatId,
      };

      const existingChats = chatsRef.current;
      const existingChat = existingChats.find(c => c.id === chatId);

      let updatedChats: Chat[];

      if (existingChat) {
        updatedChats = existingChats.map(c => {
          if (c.id !== chatId) return c;
          return {
            ...c,
            messages: [...c.messages, newMessage],
            lastMessage: newMessage,
            unreadCount:
              activeChatRef.current?.id === chatId ? c.unreadCount : c.unreadCount + 1,
          };
        });
      } else {
        const senderUser: User = {
          id: senderId,
          name: `User ${senderId}`,
          username: `user_${senderId}`,
          isOnline: true,
        };
        const newChat: Chat = {
          id: chatId,
          participants: [currentUserRef.current, senderUser],
          messages: [newMessage],
          lastMessage: newMessage,
          unreadCount: activeChatRef.current?.id === chatId ? 0 : 1,
          isGroup: false,
        };
        updatedChats = [...existingChats, newChat];
      }

      chatsRef.current = updatedChats;
      setChats(updatedChats);

      if (activeChatRef.current?.id === chatId) {
        setActiveChatState(prev => {
          if (!prev) return null;
          return { ...prev, messages: [...prev.messages, newMessage], lastMessage: newMessage };
        });
      } else {
        const senderUser =
          updatedChats.find(c => c.id === chatId)?.participants.find(p => p.id === senderId) ?? {
            id: senderId,
            name: `User ${senderId}`,
            username: `user_${senderId}`,
            isOnline: true,
          };
        const notifId = `notif-${Date.now()}-${Math.random()}`;
        const notification: Notification = {
          id: notifId,
          chatId,
          message: newMessage,
          sender: senderUser,
        };
        setNotifications(prev => [...prev, notification]);
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== notifId));
        }, 5000);
      }
    } else if (msg.type === 'typing') {
      const chatId = `chat-${msg.sender_id}`;
      setTypingChatId(chatId);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setTypingChatId(null), 3000);
    }
  }, []);

  // -------- API data loaders --------

  const loadConversations = useCallback(async (token: string) => {
    try {
      const conversations = await getConversations(token);
      const user = currentUserRef.current;
      const mapped = conversations.map(c => mapConversation(c, user));
      // Merge: keep any WS-created chats not returned by the API
      const merged = [
        ...mapped,
        ...chatsRef.current.filter(c => !mapped.find(m => m.id === c.id)),
      ];
      chatsRef.current = merged;
      setChats(merged);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  }, []);

  const loadChatMessages = useCallback(async (chatId: string, recipientId: number, token: string) => {
    try {
      const messages = await getConversation(recipientId, token);
      const mapped = messages.map(m => mapMessage(m, chatId));

      const updatedChats = chatsRef.current.map(c => {
        if (c.id !== chatId) return c;
        return { ...c, messages: mapped };
      });
      chatsRef.current = updatedChats;
      setChats(updatedChats);

      // Refresh active chat if it's still open
      setActiveChatState(prev => {
        if (!prev || prev.id !== chatId) return prev;
        return { ...prev, messages: mapped };
      });
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, []);

  // -------- setActiveChat (loads message history) --------

  const setActiveChat = useCallback((chat: Chat | null) => {
    activeChatRef.current = chat;
    setActiveChatState(chat);

    if (chat && tokenRef.current) {
      const other = chat.participants.find(p => p.id !== currentUserRef.current.id);
      if (other) {
        loadChatMessages(chat.id, parseInt(other.id), tokenRef.current);
      }
    }
  }, [loadChatMessages]);

  // -------- Auth --------

  const connectWS = useCallback((token: string, user: User) => {
    tokenRef.current = token;
    currentUserRef.current = user;
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem(TOKEN_KEY, token);

    const service = new WebSocketService(token, handleWSMessage, setWsConnected);
    wsRef.current = service;
    service.connect();
  }, [handleWSMessage]);

  // On mount: validate stored token, then load data
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;

    getCurrentUser(token)
      .then(backendUser => {
        const user = mapUser(backendUser);
        connectWS(token, user);
        return loadConversations(token);
      })
      .catch(() => {
        // Token expired or invalid
        localStorage.removeItem(TOKEN_KEY);
      });
  }, [connectWS, loadConversations]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiLogin(email, password);
    const user = mapUser(data.user);
    connectWS(data.token, user);
    await loadConversations(data.token);
  }, [connectWS, loadConversations]);

  const register = useCallback(async (email: string, password: string) => {
    const data = await apiRegister(email, password);
    const user = mapUser(data.user);
    connectWS(data.token, user);
    await loadConversations(data.token);
  }, [connectWS, loadConversations]);

  const logout = useCallback(() => {
    wsRef.current?.disconnect();
    wsRef.current = null;
    tokenRef.current = null;
    localStorage.removeItem(TOKEN_KEY);
    currentUserRef.current = DUMMY_USER;
    chatsRef.current = [];
    activeChatRef.current = null;
    setCurrentUser(DUMMY_USER);
    setIsAuthenticated(false);
    setWsConnected(false);
    setChats([]);
    setActiveChatState(null);
    setNotifications([]);
  }, []);

  // -------- Chat actions --------

  const startChat = useCallback((recipientId: string, userInfo?: User) => {
    const chatId = `chat-${recipientId}`;
    const existing = chatsRef.current.find(c => c.id === chatId);
    if (existing) {
      setActiveChat(existing);
      return;
    }
    const recipient: User = userInfo ?? {
      id: recipientId,
      name: `User ${recipientId}`,
      username: `user_${recipientId}`,
      isOnline: false,
    };
    const newChat: Chat = {
      id: chatId,
      participants: [currentUserRef.current, recipient],
      messages: [],
      unreadCount: 0,
      isGroup: false,
    };
    const updated = [...chatsRef.current, newChat];
    chatsRef.current = updated;
    setChats(updated);
    setActiveChat(newChat);
  }, [setActiveChat]);

  const searchUsers = useCallback(async (query: string): Promise<User[]> => {
    const token = tokenRef.current;
    if (!token) return [];
    try {
      const results = await apiSearchUsers(query, token);
      return results.map(mapUser);
    } catch {
      return [];
    }
  }, []);

  const sendMessage = useCallback((content: string) => {
    const chat = activeChatRef.current;
    const user = currentUserRef.current;

    if (!chat || !user) return;

    const other = chat.participants.find(p => p.id !== user.id);
    if (!other) return;

    const newMessage: Message = {
      id: `msg-${Date.now()}-${Math.random()}`,
      chatId: chat.id,
      senderId: user.id,
      content,
      timestamp: new Date(),
      isRead: false,
    };

    const updatedChats = chatsRef.current.map(c => {
      if (c.id !== chat.id) return c;
      return { ...c, messages: [...c.messages, newMessage], lastMessage: newMessage };
    });
    chatsRef.current = updatedChats;

    setChats(updatedChats);

    setActiveChatState(prev => {
      if (!prev) return null;
      return { ...prev, messages: [...prev.messages, newMessage], lastMessage: newMessage };
    });

    wsRef.current?.send({
      type: 'chat',
      content,
      recipient: parseInt(other.id),
      timestamp: new Date().toISOString(),
    });
  }, []);

  const sendTypingIndicator = useCallback(() => {
    const chat = activeChatRef.current;
    const user = currentUserRef.current;
    if (!chat || !user) return;

    const other = chat.participants.find(p => p.id !== user.id);
    if (!other) return;

    wsRef.current?.send({
      type: 'typing',
      recipient: parseInt(other.id),
      timestamp: new Date().toISOString(),
    });
  }, []);

  const markAsRead = useCallback((chatId: string) => {
    const updated = chatsRef.current.map(c => {
      if (c.id !== chatId) return c;
      return { ...c, unreadCount: 0, messages: c.messages.map(m => ({ ...m, isRead: true })) };
    });
    chatsRef.current = updated;
    setChats(updated);
  }, []);

  const dismissNotification = useCallback((notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  }, []);

  return (
    <ChatContext.Provider
      value={{
        isAuthenticated,
        wsConnected,
        login,
        register,
        logout,
        currentUser,
        chats,
        activeChat,
        notifications,
        typingChatId,
        setActiveChat,
        sendMessage,
        sendTypingIndicator,
        markAsRead,
        dismissNotification,
        startChat,
        searchUsers,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};
