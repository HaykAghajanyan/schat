import React, { useState, useEffect, useRef } from 'react';
import { useChatContext } from '../hooks/useChatContext';
import { User, Chat } from '../types';
import './ChatList.css';

export const ChatList: React.FC = () => {
  const { chats, activeChat, setActiveChat, currentUser, markAsRead, startChat, searchUsers, wsConnected } =
    useChatContext();
  console.log('chats', chats)
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Debounced user search
  useEffect(() => {
    if (!showSearch || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const results = await searchUsers(searchQuery);
      setSearchResults(results);
      setSearching(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, showSearch, searchUsers]);

  // Close search panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearch(false);
        setSearchQuery('');
        setSearchResults([]);
      }
    };
    if (showSearch) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSearch]);

  const handleChatClick = (chat: Chat) => {
    setActiveChat(chat);
    if (chat.unreadCount > 0) {
      markAsRead(chat.id);
    }
  };

  const handleSelectUser = (user: User) => {
    startChat(user.id, user);
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes < 1 ? 'now' : `${minutes}m`;
    }
    if (hours < 24) return `${hours}h`;
    return new Date(date).toLocaleDateString();
  };

  const getChatName = (chat: Chat) => {
    if (chat.isGroup) return chat.groupName || 'Group Chat';
    return chat.participants.find(p => p.id !== currentUser.id)?.name || 'Unknown';
  };

  const getChatAvatar = (chat: Chat) => {
    if (chat.isGroup) return chat.groupAvatar;
    return chat.participants.find(p => p.id !== currentUser.id)?.avatar;
  };

  const getOtherUser = (chat: Chat) =>
    chat.participants.find(p => p.id !== currentUser.id);

  return (
    <div className="chat-list">
      <div className="chat-list-header">
        <h2>Chats</h2>
        <div className="chat-list-header-actions">
          <span
            className={`ws-indicator ${wsConnected ? 'ws-connected' : 'ws-disconnected'}`}
            title={wsConnected ? 'Connected' : 'Disconnected'}
          />
          <button
            className="new-chat-btn"
            onClick={() => { setShowSearch(v => !v); setSearchQuery(''); setSearchResults([]); }}
            title="New chat"
          >
            +
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="user-search-panel" ref={searchRef}>
          <input
            type="text"
            className="new-chat-input"
            placeholder="Search users..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            autoFocus
          />
          {(searchResults.length > 0 || searching) && (
            <div className="search-results">
              {searching && <div className="search-hint">Searching...</div>}
              {searchResults.map(user => (
                <div
                  key={user.id}
                  className="search-result-item"
                  onClick={() => handleSelectUser(user)}
                >
                  <div className="chat-avatar-placeholder search-result-avatar">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="search-result-info">
                    <span className="search-result-name">{user.name}</span>
                    <span className="search-result-username">@{user.username}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!searching && searchQuery.trim() && searchResults.length === 0 && (
            <div className="search-results">
              <div className="search-hint">No users found</div>
            </div>
          )}
        </div>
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
                  <div className="online-indicator" />
                )}
              </div>
              <div className="chat-info">
                <div className="chat-info-top">
                  <span className="chat-name">{getChatName(chat)}</span>
                  {chat.lastMessage && (
                    <span className="chat-time">{formatTime(chat.lastMessage.timestamp)}</span>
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
