import { createContext } from 'react';
import { User, Chat, Notification } from '../types';

export interface ChatContextType {
  // Auth
  isAuthenticated: boolean;
  wsConnected: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  // Chat data
  currentUser: User;
  chats: Chat[];
  activeChat: Chat | null;
  notifications: Notification[];
  typingChatId: string | null;
  // Actions
  setActiveChat: (chat: Chat | null) => void;
  sendMessage: (content: string) => void;
  sendTypingIndicator: () => void;
  markAsRead: (chatId: string) => void;
  dismissNotification: (notificationId: string) => void;
  startChat: (recipientId: string, userInfo?: User) => void;
  searchUsers: (query: string) => Promise<User[]>;
}

export const ChatContext = createContext<ChatContextType | undefined>(undefined);
