import React from 'react';
import { useChatContext } from '../hooks/useChatContext';
import './Notification.css';

export const Notification: React.FC = () => {
  const { notifications, dismissNotification, chats, setActiveChat } = useChatContext();

  const handleNotificationClick = (chatId: string, notificationId: string) => {
    const chat = chats.find(c => c.id === chatId);
    if (chat) {
      setActiveChat(chat);
    }
    dismissNotification(notificationId);
  };

  if (notifications.length === 0) return null;

  return (
    <div className="notifications">
      {notifications.map(notification => (
        <div
          key={notification.id}
          className="notification"
          onClick={() => handleNotificationClick(notification.chatId, notification.id)}
        >
          <div className="notification-avatar">
            {notification.sender.avatar ? (
              <img src={notification.sender.avatar} alt={notification.sender.name} />
            ) : (
              <div className="notification-avatar-placeholder">
                {notification.sender.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="notification-content">
            <div className="notification-sender">{notification.sender.name}</div>
            <div className="notification-message">{notification.message.content}</div>
          </div>
          <button
            className="notification-close"
            onClick={e => {
              e.stopPropagation();
              dismissNotification(notification.id);
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
};
