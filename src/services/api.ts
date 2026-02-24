const BASE_URL = 'http://localhost:8080/api';

// -------- Types --------

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  display_name: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface BackendUser {
  id: number;
  username: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface BackendMessage {
  id: number;
  sender_id: number;
  recipient_id: number;
  content: string;
  created_at: string;
  is_read: boolean;
}

export interface BackendConversation {
  user: BackendUser;
  last_message: string;
  last_message_at: string;
  is_read: boolean;
  last_sender_id: number;
}

// -------- Helpers --------

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

// -------- Auth --------

export async function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function register(email: string, password: string): Promise<AuthResponse> {
  const username = email.split('@')[0];
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, email, password, display_name: username }),
  });
}

export async function getCurrentUser(token: string): Promise<BackendUser> {
  return request<BackendUser>('/users/me', { headers: authHeaders(token) });
}

// -------- Users --------

export async function searchUsers(query: string, token: string): Promise<BackendUser[]> {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  return request<BackendUser[]>(`/users/search${params}`, { headers: authHeaders(token) });
}

// -------- Messages --------

export async function getConversations(token: string): Promise<BackendConversation[]> {
  return request<BackendConversation[]>('/messages/conversations', {
    headers: authHeaders(token),
  });
}

export async function getConversation(
  userId: number,
  token: string,
  limit = 50,
): Promise<BackendMessage[]> {
  return request<BackendMessage[]>(`/messages/conversation/${userId}?limit=${limit}`, {
    headers: authHeaders(token),
  });
}

export async function markMessageRead(messageId: number, token: string): Promise<void> {
  return request<void>(`/messages/${messageId}/read`, {
    method: 'PUT',
    headers: authHeaders(token),
  });
}
