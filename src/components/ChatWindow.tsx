import React, { useEffect, useRef } from 'react';
import { useChatContext } from '../hooks/useChatContext';
import { MessageInput } from './MessageInput';
import './ChatWindow.css';

export const ChatWindow: React.FC = () => {
  const { activeChat, currentUser, typingChatId } = useChatContext();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages]);

  if (!activeChat) {
    return (
      <div className="chat-window-empty">
        <div className="empty-state">
          <h2>Select a chat to start messaging</h2>
          <p>Choose a conversation from the list to view messages</p>
        </div>
      </div>
    );
  }

  const getChatName = () => {
    if (activeChat.isGroup) {
      return activeChat.groupName || 'Group Chat';
    }

    const otherUser = activeChat.participants.find(p => p.id !== currentUser.id);
    return otherUser?.name || 'Unknown';
  };

  const getOtherUser = () => {
    return activeChat.participants.find(p => p.id !== currentUser.id);
  };

  const getChatAvatar = () => {
    if (activeChat.isGroup) {
      return activeChat.groupAvatar;
    }
    return getOtherUser()?.avatar;
  };

  const formatMessageTime = (date: Date) => {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const otherUser = getOtherUser();
  console.log('otherUser', otherUser)
  return (
    <div className="chat-window">
      <div className="chat-window-header">
        <div className="chat-header-info">
          {getChatAvatar() ? (
            <img src={getChatAvatar()} alt={getChatName()} className="chat-header-avatar" />
          ) : (
            <div className="chat-header-avatar-placeholder">
              {getChatName().charAt(0).toUpperCase()}
            </div>
          )}
          <div className="chat-header-details">
            <h3>{getChatName()}</h3>
            {!activeChat.isGroup && otherUser && (
              <span className="chat-header-status">
                {typingChatId === activeChat.id ? (
                  'typing...'
                ) : otherUser.isOnline ? (
                  'online'
                ) : otherUser.lastSeen ? (
                  `last seen ${formatLastSeen(otherUser.lastSeen)}`
                ) : (
                  'offline'
                )}
              </span>
            )}
            {activeChat.isGroup && (
              <span className="chat-header-status">
                {activeChat.participants.length} members
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="chat-messages">
        {activeChat.messages.map(message => {
          const isOwn = message.senderId === currentUser.id;
          const sender = activeChat.participants.find(p => p.id === message.senderId);

          return (
            <div
              key={message.id}
              className={`message ${isOwn ? 'message-own' : 'message-other'}`}
            >
              {!isOwn && activeChat.isGroup && (
                <div className="message-sender-name">{sender?.name}</div>
              )}
              <div className="message-content">
                <span className="message-text">{message.content}</span>
                <span className="message-time">
                  {formatMessageTime(message.timestamp)}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <MessageInput />
    </div>
  );
};

const formatLastSeen = (date: Date) => {
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(date).toLocaleDateString();
};
