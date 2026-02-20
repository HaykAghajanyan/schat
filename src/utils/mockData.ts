import { User, Chat, Message } from '../types';

export const generateMockData = () => {
  const currentUser: User = {
    id: '1',
    name: 'You',
    username: 'you',
    isOnline: true,
  };

  const users: User[] = [
    {
      id: '2',
      name: 'Alice Johnson',
      username: 'alice',
      avatar: 'https://i.pravatar.cc/150?img=1',
      isOnline: true,
    },
    {
      id: '3',
      name: 'Bob Smith',
      username: 'bob',
      avatar: 'https://i.pravatar.cc/150?img=2',
      isOnline: false,
      lastSeen: new Date(Date.now() - 1000 * 60 * 15),
    },
    {
      id: '4',
      name: 'Carol Williams',
      username: 'carol',
      avatar: 'https://i.pravatar.cc/150?img=3',
      isOnline: true,
    },
    {
      id: '5',
      name: 'David Brown',
      username: 'david',
      avatar: 'https://i.pravatar.cc/150?img=4',
      isOnline: false,
      lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 2),
    },
    {
      id: '6',
      name: 'Emma Davis',
      username: 'emma',
      avatar: 'https://i.pravatar.cc/150?img=5',
      isOnline: true,
    },
  ];

  const generateMessages = (chatId: string, userId1: string, userId2: string): Message[] => {
    const messages: Message[] = [
      {
        id: '1',
        chatId,
        senderId: userId2,
        content: 'Hey! How are you doing?',
        timestamp: new Date(Date.now() - 1000 * 60 * 60),
        isRead: true,
      },
      {
        id: '2',
        chatId,
        senderId: userId1,
        content: "I'm doing great! How about you?",
        timestamp: new Date(Date.now() - 1000 * 60 * 55),
        isRead: true,
      },
      {
        id: '3',
        chatId,
        senderId: userId2,
        content: 'Pretty good! Working on some interesting projects.',
        timestamp: new Date(Date.now() - 1000 * 60 * 50),
        isRead: true,
      },
      {
        id: '4',
        chatId,
        senderId: userId1,
        content: 'That sounds exciting! Tell me more about it.',
        timestamp: new Date(Date.now() - 1000 * 60 * 45),
        isRead: true,
      },
    ];
    return messages;
  };

  const chats: Chat[] = users.map((user, index) => {
    const messages = generateMessages(`chat-${user.id}`, currentUser.id, user.id);
    return {
      id: `chat-${user.id}`,
      participants: [currentUser, user],
      messages,
      lastMessage: messages[messages.length - 1],
      unreadCount: index === 0 ? 2 : 0,
      isGroup: false,
    };
  });

  const groupChat: Chat = {
    id: 'chat-group-1',
    participants: [currentUser, users[0], users[1], users[2]],
    messages: [
      {
        id: 'g1',
        chatId: 'chat-group-1',
        senderId: users[0].id,
        content: 'Hey everyone!',
        timestamp: new Date(Date.now() - 1000 * 60 * 30),
        isRead: true,
      },
      {
        id: 'g2',
        chatId: 'chat-group-1',
        senderId: users[1].id,
        content: 'Hello!',
        timestamp: new Date(Date.now() - 1000 * 60 * 25),
        isRead: true,
      },
    ],
    lastMessage: {
      id: 'g2',
      chatId: 'chat-group-1',
      senderId: users[1].id,
      content: 'Hello!',
      timestamp: new Date(Date.now() - 1000 * 60 * 25),
      isRead: true,
    },
    unreadCount: 0,
    isGroup: true,
    groupName: 'Team Discussion',
    groupAvatar: 'https://i.pravatar.cc/150?img=10',
  };

  chats.unshift(groupChat);

  return {
    currentUser,
    users,
    chats,
  };
};
