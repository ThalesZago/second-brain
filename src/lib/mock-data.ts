export type MessageRole = "user" | "assistant";

export interface AttachmentRef {
  id: string;
  filename: string;
  contentType?: string | null;
  sizeBytes: number;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  /* files carried by this message: what the user just uploaded, or what the
     assistant found and is handing back */
  attachments?: AttachmentRef[];
  memories?: MemoryRef[];
  isTyping?: boolean;
}

export interface MemoryRef {
  id: string;
  title: string;
  type: string;
  date: string;
}

export interface Memory {
  id: string;
  type: "fact" | "event" | "preference" | "contact" | "note";
  title: string;
  content: string;
  date: string;
  importance: number;
}

export const MOCK_MEMORIES: Memory[] = [
  { id: "m1", type: "preference", title: "Café preferido", content: "Prefere café preto sem açúcar, especialmente pela manhã.", date: "2025-01-10", importance: 3 },
  { id: "m2", type: "fact",       title: "Idiomas aprendidos", content: "Estudando japonês há 6 meses. Usa o app Anki diariamente.", date: "2025-02-15", importance: 4 },
  { id: "m3", type: "event",      title: "Viagem para Lisboa", content: "Viagem planejada para outubro de 2025, foco em gastronomia e museus.", date: "2025-03-01", importance: 5 },
  { id: "m4", type: "contact",    title: "Dr. Ana Souza", content: "Médica cardiologista. Consulta de acompanhamento marcada para setembro.", date: "2025-04-20", importance: 4 },
  { id: "m5", type: "note",       title: "Livro: Deep Work", content: "Recomendado pelo Pedro. Ler antes de mudar a rotina de trabalho.", date: "2025-05-05", importance: 3 },
];

export const MOCK_MESSAGES: Message[] = [
  {
    id: "1",
    role: "user",
    content: "Qual é o meu café preferido mesmo?",
    timestamp: new Date(Date.now() - 1000 * 60 * 5),
  },
  {
    id: "2",
    role: "assistant",
    content: "Você prefere **café preto sem açúcar**, especialmente pela manhã. Você mencionou isso em uma conversa anterior.",
    timestamp: new Date(Date.now() - 1000 * 60 * 4),
    memories: [{ id: "m1", title: "Café preferido", type: "preference", date: "10 jan 2025" }],
  },
  {
    id: "3",
    role: "user",
    content: "E sobre a minha viagem que estou planejando?",
    timestamp: new Date(Date.now() - 1000 * 60 * 3),
  },
  {
    id: "4",
    role: "assistant",
    content: "Você está planejando uma **viagem para Lisboa** em outubro de 2025. O foco da viagem é gastronomia e museus.",
    timestamp: new Date(Date.now() - 1000 * 60 * 2),
    memories: [{ id: "m3", title: "Viagem para Lisboa", type: "event", date: "01 mar 2025" }],
  },
];
