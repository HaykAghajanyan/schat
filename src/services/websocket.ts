const WS_URL = 'ws://localhost:8080/ws';

export interface WSIncomingChat {
  type: 'chat';
  message: {
    id: string | number;
    sender_id: number;
    recipient_id?: number;
    content: string;
    timestamp: string;
  };
}

export interface WSIncomingTyping {
  type: 'typing';
  sender_id: number;
}

export interface WSIncomingRead {
  type: 'read';
  message_id: string | number;
}

export type WSIncomingMessage = WSIncomingChat | WSIncomingTyping | WSIncomingRead;

export interface WSOutgoingChat {
  type: 'chat';
  content: string;
  recipient: number;
  timestamp: string;
}

export interface WSOutgoingTyping {
  type: 'typing';
  recipient: number;
  timestamp: string;
}

export type WSOutgoingMessage = WSOutgoingChat | WSOutgoingTyping;

type MessageHandler = (message: WSIncomingMessage) => void;
type ConnectionHandler = (connected: boolean) => void;

export class WebSocketService {
  private ws: WebSocket | null = null;
  private token: string;
  private onMessage: MessageHandler;
  private onConnectionChange: ConnectionHandler;

  constructor(token: string, onMessage: MessageHandler, onConnectionChange: ConnectionHandler) {
    this.token = token;
    this.onMessage = onMessage;
    this.onConnectionChange = onConnectionChange;
  }

  connect() {
    this.ws = new WebSocket(`${WS_URL}?token=${this.token}`);

    this.ws.onopen = () => this.onConnectionChange(true);

    this.ws.onmessage = (event) => {
      try {
        this.onMessage(JSON.parse(event.data));
      } catch {
        // ignore malformed messages
      }
    };

    this.ws.onerror = () => this.onConnectionChange(false);
    this.ws.onclose = () => this.onConnectionChange(false);
  }

  send(message: WSOutgoingMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  disconnect() {
    this.ws?.close();
    this.ws = null;
  }
}
