export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  OWNER_CHAT_ID: string;
  PUBLIC_URL: string;
  TIMEZONE: string;
  GROQ_MODEL: string;
  IG_USERNAME: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  GROQ_API_KEY: string;
  IG_ACCESS_TOKEN: string;
}

export interface Post {
  id: string;
  video_key: string;
  cover_key: string | null;
  note: string | null;
  caption: string | null;
  scheduled_at: number;
  status: 'draft' | 'scheduled' | 'processing' | 'published' | 'failed' | 'cancelled';
  container_id: string | null;
  media_id: string | null;
  permalink: string | null;
  error: string | null;
  created_at: number;
  updated_at: number;
  published_at: number | null;
}

export interface CommentRow {
  id: string;
  media_id: string | null;
  permalink: string | null;
  text: string | null;
  created: string | null;
  status: 'new' | 'ignored' | 'replied' | 'seen';
  draft: string | null;
}
