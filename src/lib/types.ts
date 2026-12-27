export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatar_url?: string | null;
  is_demo: boolean;
  created_at?: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  document_count?: number;
  created_at?: string;
}

export interface DocumentItem {
  id: string;
  user_id: string;
  subject_id: string | null;
  subject_name?: string | null;
  subject_color?: string | null;
  title: string;
  original_name: string;
  file_size: number;
  mime_type: string;
  page_count: number;
  extracted_text?: string | null;
  status: 'processing' | 'ready' | 'failed';
  failure_reason?: string | null;
  storage_type: 'text_only' | 'demo_sample';
  passage_count?: number;
  notes_count?: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentPassage {
  id: string;
  document_id: string;
  page_number: number;
  passage_index: number;
  content: string;
  score?: number;
}

export interface StudyNote {
  id: string;
  user_id: string;
  document_id: string;
  document_title?: string;
  title: string;
  style:
    | 'quick_revision'
    | 'detailed'
    | 'exam_prep'
    | 'key_concepts'
    | 'definitions'
    | 'chapter_summary';
  length: 'short' | 'medium' | 'comprehensive';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  content_markdown: string;
  key_concepts: string[];
  page_references: number[];
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SlideData {
  id: string;
  title: string;
  bullets: string[];
  speakerNotes: string;
  sourceRef?: string;
  layout?: 'title' | 'bullets' | 'two-column' | 'summary';
}

export interface PresentationItem {
  id: string;
  user_id: string;
  document_id: string;
  document_title?: string;
  topic: string;
  slide_count: number;
  audience: string;
  style: string;
  theme: 'violet' | 'navy' | 'emerald' | 'minimal' | 'amber';
  slides: SlideData[];
  created_at: string;
  updated_at: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  sourcePage?: number;
  confidence?: 'new' | 'hard' | 'medium' | 'easy';
  nextReview?: string;
  reviewCount?: number;
}

export interface FlashcardDeck {
  id: string;
  user_id: string;
  document_id: string;
  document_title?: string;
  title: string;
  description?: string | null;
  card_count: number;
  cards: Flashcard[];
  created_at: string;
  updated_at: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourcePage?: number;
}

export interface QuizItem {
  id: string;
  user_id: string;
  document_id: string;
  document_title?: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question_count: number;
  questions: QuizQuestion[];
  best_score?: number | null;
  attempt_count?: number;
  created_at: string;
  updated_at: string;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  quiz_title?: string;
  score: number;
  total_questions: number;
  selected_answers: number[];
  completed_at: string;
}

export interface Citation {
  passageId: string;
  pageNumber: number;
  excerpt: string;
  documentId?: string;
  documentTitle?: string;
  score?: number;
}

export interface ChatConversation {
  id: string;
  user_id: string;
  document_id: string | null;
  document_title?: string | null;
  title: string;
  last_message?: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  model_used?: string | null;
  created_at: string;
}

export interface StudyActivity {
  id: string;
  user_id: string;
  activity_type:
    | 'document_upload'
    | 'note_generated'
    | 'presentation_created'
    | 'flashcard_created'
    | 'flashcard_reviewed'
    | 'quiz_completed'
    | 'chat_message';
  title: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AiUsageSummary {
  date: string;
  gemini_requests: number;
  gemini_limit: number;
  nvidia_requests: number;
  nvidia_limit: number;
  gemini_model: string;
  nvidia_model: string;
}
