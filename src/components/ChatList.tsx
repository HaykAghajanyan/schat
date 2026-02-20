import React, { useState } from 'react';
import { useChatContext } from '../hooks/useChatContext';
import { Chat } from '../types';
import './ChatList.css';

export const ChatList: React.FC = () => {
  const { chats, activeChat, setActiveChat, currentUser, markAsRead, startChat, wsConnected } =
    useChatContext();
  const [newChatInput, setNewChatInput] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);

  const handleChatClick = (chat: Chat) => {
    setActiveChat(chat);
    if (chat.unreadCount > 0) {
      markAsRead(chat.id);
    }
  };

  const handleStartChat = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newChatInput.trim();
    if (id) {
      startChat(id);
      setNewChatInput('');
      setShowNewChat(false);
    }
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));

    if (hours < 1) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes < 1 ? 'now' : `${minutes}m`;
    }
    if (hours < 24) {
      return `${hours}h`;
    }
    return new Date(date).toLocaleDateString();
  };

  const getChatName = (chat: Chat) => {
    if (chat.isGroup) {
      return chat.groupName || 'Group Chat';
    }
    const otherUser = chat.participants.find(p => p.id !== currentUser.id);
    return otherUser?.name || 'Unknown';
  };

  const getChatAvatar = (chat: Chat) => {
    if (chat.isGroup) {
      return chat.groupAvatar;
    }
    const otherUser = chat.participants.find(p => p.id !== currentUser.id);
    return otherUser?.avatar;
  };

  const getOtherUser = (chat: Chat) => {
    return chat.participants.find(p => p.id !== currentUser.id);
  };

  return (
    <div className="chat-list">
      <div className="chat-list-header">
        <h2>Chats</h2>
        <div className="chat-list-header-actions">
          <span className={`ws-indicator ${wsConnected ? 'ws-connected' : 'ws-disconnected'}`} title={wsConnected ? 'Connected' : 'Disconnected'} />
          <button className="new-chat-btn" onClick={() => setShowNewChat(v => !v)} title="New chat">
            +
          </button>
        </div>
      </div>

      {showNewChat && (
        <form className="new-chat-form" onSubmit={handleStartChat}>
          <input
            type="number"
            className="new-chat-input"
            placeholder="Recipient user ID"
            value={newChatInput}
            onChange={e => setNewChatInput(e.target.value)}
            autoFocus
            min="1"
          />
          <button type="submit" className="new-chat-submit">Go</button>
        </form>
      )}

      <div className="chat-list-search">
        <input type="text" placeholder="Search" />
      </div>
      <div className="chat-list-items">
        {chats.map(chat => {
          const otherUser = getOtherUser(chat);
          const isActive = activeChat?.id === chat.id;

          return (
            <div
              key={chat.id}
              className={`chat-list-item ${isActive ? 'active' : ''}`}
              onClick={() => handleChatClick(chat)}
            >
              <div className="chat-avatar-container">
                {getChatAvatar(chat) ? (
                  <img src={getChatAvatar(chat)} alt={getChatName(chat)} className="chat-avatar" />
                ) : (
                  <div className="chat-avatar-placeholder">
                    {getChatName(chat).charAt(0).toUpperCase()}
                  </div>
                )}
                {!chat.isGroup && otherUser?.isOnline && (
                  <div className="online-indicator"></div>
                )}
              </div>
              <div className="chat-info">
                <div className="chat-info-top">
                  <span className="chat-name">{getChatName(chat)}</span>
                  {chat.lastMessage && (
                    <span className="chat-time">
                      {formatTime(chat.lastMessage.timestamp)}
                    </span>
                  )}
                </div>
                <div className="chat-info-bottom">
                  <span className="chat-last-message">
                    {chat.lastMessage?.content || 'No messages yet'}
                  </span>
                  {chat.unreadCount > 0 && (
                    <div className="unread-badge">{chat.unreadCount}</div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
