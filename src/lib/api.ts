const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "sb_token";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  if (typeof window !== "undefined") localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  // FormData sets its own Content-Type so the multipart boundary is included
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    const isAuthCall = path.startsWith("/auth/");
    if (!isAuthCall) {
      clearToken();
      if (typeof window !== "undefined") {
        // hard redirect on session expiry to fully reset client state; this file has no router access
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
      }
    }
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.detail ?? "Não foi possível completar a requisição.", res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function login(email: string, password: string): Promise<void> {
  const data = await request<{ access_token: string; token_type: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(data.access_token);
}

export interface ApiAttachment {
  id: string;
  filename: string;
  content_type?: string | null;
  size_bytes: number;
}

export interface ApiMemory {
  id: string;
  content: string;
  source?: string | null;
  category?: string | null;
  created_at: string;
  attachments?: ApiAttachment[];
}

export interface ApiSearchResult extends ApiMemory {
  similarity: number;
}

export function getMemories(limit = 50, offset = 0) {
  return request<{ results: ApiMemory[] }>(`/api/second-brain/memories?limit=${limit}&offset=${offset}`);
}

export function createMemory(content: string, source?: string) {
  return request<ApiMemory>("/api/second-brain/memories", {
    method: "POST",
    body: JSON.stringify({ content, source }),
  });
}

export function searchMemories(query: string, limit = 20) {
  return request<{ results: ApiSearchResult[] }>(
    `/api/second-brain/search?query=${encodeURIComponent(query)}&limit=${limit}`
  );
}

export interface RelationEdge {
  memory_id: string;
  related_memory_id: string;
  similarity: number;
}

export function getMemoryRelations() {
  return request<{ edges: RelationEdge[] }>("/api/second-brain/memories/relations");
}

export interface LinkedMemory {
  id: string;
  content: string;
  similarity: number;
}

export interface ChatCreatedMemory {
  id: string;
  content: string;
  source?: string | null;
  category?: string | null;
  linked_memories: LinkedMemory[];
}

export interface ChatRelatedMemory {
  id: string;
  content: string;
  source?: string | null;
  category?: string | null;
  similarity: number;
  created_at?: string | null;
  attachments?: ApiAttachment[];
}

export interface ChatResponse {
  reply: string;
  memory_created: ChatCreatedMemory | null;
  related_memories: ChatRelatedMemory[];
  /* files found among the related memories — what makes "where is the X doc"
     able to hand the document back */
  attachments?: ApiAttachment[];
}

export function sendChatMessage(message: string) {
  return request<ChatResponse>("/api/second-brain/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export interface VoiceStatus {
  /** server can transcribe speech */
  available: boolean;
  /** server can also synthesise the reply; when false the browser speaks it */
  tts?: boolean;
  reason?: string | null;
}

/* Whether the server can run the ElevenLabs voice pipeline. When it can't, the
   client falls back to the browser's own speech engine. */
export function getVoiceStatus() {
  return request<VoiceStatus>("/api/second-brain/voice/status");
}

export interface VoiceTurn extends ChatResponse {
  transcript: string;
  audio_base64?: string | null;
  audio_error?: string | null;
}

export function sendVoiceTurn(audio: Blob, filename = "fala.webm") {
  const form = new FormData();
  form.append("audio", audio, filename);
  return request<VoiceTurn>("/api/second-brain/voice", { method: "POST", body: form });
}

export interface UploadedMemory extends ApiMemory {
  attachment: ApiAttachment;
}

export function uploadMemoryFile(file: File, caption?: string) {
  const form = new FormData();
  form.append("file", file);
  if (caption?.trim()) form.append("caption", caption.trim());
  return request<UploadedMemory>("/api/second-brain/memories/upload", {
    method: "POST",
    body: form,
  });
}

/* The download needs the bearer token, which a plain <a href> can't carry, so
   the bytes are fetched and handed to the browser as an object URL. */
async function fetchAttachmentBlob(id: string): Promise<Blob> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api/second-brain/attachments/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new ApiError("Não foi possível baixar o arquivo.", res.status);
  }
  return res.blob();
}

/* Only the id and filename are needed, so both the API shape and the UI's own
   attachment type satisfy this. */
export async function downloadAttachment(att: { id: string; filename: string }) {
  const blob = await fetchAttachmentBlob(att.id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = att.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* Object URL for previewing an image attachment inline. Callers must revoke it. */
export async function attachmentObjectUrl(att: { id: string }): Promise<string> {
  return URL.createObjectURL(await fetchAttachmentBlob(att.id));
}
