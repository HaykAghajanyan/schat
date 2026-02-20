import React, { useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { User, Chat, Message, Notification } from '../types';
import { ChatContext } from './chatContextTypes';
import { login as apiLogin, register as apiRegister } from '../services/api';
import { WebSocketService, WSIncomingMessage } from '../services/websocket';

const DUMMY_USER: User = { id: '', name: '', username: '', isOnline: false };
const TOKEN_KEY = 'chat_token';
const USER_KEY = 'chat_user';

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const storedToken = localStorage.getItem(TOKEN_KEY);
  const storedUser: User | null = (() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [isAuthenticated, setIsAuthenticated] = useState(!!storedToken);
  const [wsConnected, setWsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<User>(storedUser ?? DUMMY_USER);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChatState] = useState<Chat | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [typingChatId, setTypingChatId] = useState<string | null>(null);

  const chatsRef = useRef<Chat[]>([]);
  const activeChatRef = useRef<Chat | null>(null);
  const currentUserRef = useRef<User>(storedUser ?? DUMMY_USER);
  const wsRef = useRef<WebSocketService | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep refs in sync
  const syncChats = (updated: Chat[]) => {
    chatsRef.current = updated;
    setChats(updated);
  };

  const setActiveChat = useCallback((chat: Chat | null) => {
    activeChatRef.current = chat;
    setActiveChatState(chat);
  }, []);

  // ------- WebSocket message handler -------
  const handleWSMessage = useCallback((msg: WSIncomingMessage) => {
    if (msg.type === 'chat') {
      const senderId = String(msg.message.sender_id);
      const chatId = `chat-${senderId}`;

      const newMessage: Message = {
        id: String(msg.message.id),
        chatId,
        senderId,
        content: msg.message.content,
        timestamp: new Date(msg.message.timestamp),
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

      // Update activeChat if it's the current one
      if (activeChatRef.current?.id === chatId) {
        setActiveChatState(prev => {
          if (!prev) return null;
          return { ...prev, messages: [...prev.messages, newMessage], lastMessage: newMessage };
        });
      } else {
        // Show notification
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

  // ------- Auth helpers -------
  const connectWS = useCallback((token: string, user: User) => {
    currentUserRef.current = user;
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));

    const service = new WebSocketService(token, handleWSMessage, setWsConnected);
    wsRef.current = service;
    service.connect();
  }, [handleWSMessage]);

  // Connect on mount if token is already stored
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = (() => {
      try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    })();
    if (token && user) {
      const service = new WebSocketService(token, handleWSMessage, setWsConnected);
      wsRef.current = service;
      service.connect();
    }
  }, [handleWSMessage]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiLogin(email, password);
    const user: User = {
      id: String(data.user.id),
      name: data.user.display_name || data.user.username,
      username: data.user.username,
      isOnline: true,
    };
    connectWS(data.token, user);
  }, [connectWS]);

  const register = useCallback(async (email: string, password: string) => {
    const data = await apiRegister(email, password);
    const user: User = {
      id: String(data.user.id),
      name: data.user.display_name || data.user.username,
      username: data.user.username,
      isOnline: true,
    };
    connectWS(data.token, user);
  }, [connectWS]);

  const logout = useCallback(() => {
    wsRef.current?.disconnect();
    wsRef.current = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    currentUserRef.current = DUMMY_USER;
    setCurrentUser(DUMMY_USER);
    setIsAuthenticated(false);
    setWsConnected(false);
    syncChats([]);
    setActiveChat(null);
    setNotifications([]);
  }, [setActiveChat]);

  // ------- Chat actions -------
  const startChat = useCallback((recipientId: string) => {
    const chatId = `chat-${recipientId}`;
    const existing = chatsRef.current.find(c => c.id === chatId);
    if (existing) {
      setActiveChat(existing);
      return;
    }
    const recipient: User = {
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

  const sendMessage = useCallback((content: string) => {
    const chat = activeChatRef.current;
    const user = currentUserRef.current;
    if (!chat || !user) return;

    const otherParticipant = chat.participants.find(p => p.id !== user.id);
    if (!otherParticipant) return;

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
      recipient: parseInt(otherParticipant.id),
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
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};
