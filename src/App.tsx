import { ChatProvider } from './context/ChatContext';
import { useChatContext } from './hooks/useChatContext';
import { ChatList } from './components/ChatList';
import { ChatWindow } from './components/ChatWindow';
import { Notification } from './components/Notification';
import { Login } from './components/Login';
import './App.css';

function AppContent() {
  const { isAuthenticated } = useChatContext();

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="app">
      <div className="app-container">
        <ChatList />
        <ChatWindow />
      </div>
      <Notification />
    </div>
  );
}

function App() {
  return (
    <ChatProvider>
      <AppContent />
    </ChatProvider>
  );
}

export default App;
