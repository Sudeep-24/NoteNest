const fs = require('fs');
const path = require('path');
const { neon } = require('@neondatabase/serverless');

function loadEnvLocal() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set. Add it to .env.local or your environment.');
  process.exit(1);
}

const sql = neon(DATABASE_URL);

async function initDB() {
  console.log('⚡ Initializing NoteNest database schema on Neon...');

  try {
    // Try enabling vector extension if supported
    try {
      await sql.query('CREATE EXTENSION IF NOT EXISTS vector;');
      console.log('✅ Extension: pgvector enabled');
    } catch (e) {
      console.log('ℹ️ Note on pgvector:', e.message);
    }

    // 1. Users Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        password_hash VARCHAR(255),
        avatar_url TEXT,
        is_demo BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: users');

    // 2. Sessions Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        token VARCHAR(255) UNIQUE NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: sessions');

    // 3. Subjects Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS subjects (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        color VARCHAR(32) DEFAULT '#6366f1',
        icon VARCHAR(64) DEFAULT 'book',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: subjects');

    // 4. Documents Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        subject_id VARCHAR(64) REFERENCES subjects(id) ON DELETE SET NULL,
        title VARCHAR(255) NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        file_size INTEGER NOT NULL,
        mime_type VARCHAR(128) DEFAULT 'application/pdf',
        page_count INTEGER DEFAULT 1,
        extracted_text TEXT,
        status VARCHAR(32) DEFAULT 'ready',
        failure_reason TEXT,
        storage_type VARCHAR(32) DEFAULT 'text_only',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: documents');

    // 5. Document Passages Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS document_passages (
        id VARCHAR(64) PRIMARY KEY,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
        page_number INTEGER NOT NULL DEFAULT 1,
        passage_index INTEGER NOT NULL DEFAULT 0,
        content TEXT NOT NULL,
        embedding JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: document_passages');

    // 6. Study Notes Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS study_notes (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        style VARCHAR(64) DEFAULT 'detailed',
        length VARCHAR(32) DEFAULT 'medium',
        difficulty VARCHAR(32) DEFAULT 'intermediate',
        content_markdown TEXT NOT NULL,
        key_concepts JSONB DEFAULT '[]'::jsonb,
        page_references JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: study_notes');

    // 7. Presentations Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS presentations (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
        topic VARCHAR(255) NOT NULL,
        slide_count INTEGER DEFAULT 6,
        audience VARCHAR(64) DEFAULT 'students',
        style VARCHAR(64) DEFAULT 'modern',
        theme VARCHAR(64) DEFAULT 'purple',
        slides JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: presentations');

    // 8. Flashcard Decks Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS flashcard_decks (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        card_count INTEGER DEFAULT 0,
        cards JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: flashcard_decks');

    // 9. Quizzes Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS quizzes (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        difficulty VARCHAR(32) DEFAULT 'medium',
        question_count INTEGER DEFAULT 5,
        questions JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: quizzes');

    // 10. Quiz Attempts Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS quiz_attempts (
        id VARCHAR(64) PRIMARY KEY,
        quiz_id VARCHAR(64) REFERENCES quizzes(id) ON DELETE CASCADE,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        score INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        selected_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
        completed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: quiz_attempts');

    // 11. Chat Conversations Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS chat_conversations (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        document_id VARCHAR(64) REFERENCES documents(id) ON DELETE SET NULL,
        title VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: chat_conversations');

    // 12. Chat Messages Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR(64) PRIMARY KEY,
        conversation_id VARCHAR(64) REFERENCES chat_conversations(id) ON DELETE CASCADE,
        role VARCHAR(32) NOT NULL,
        content TEXT NOT NULL,
        citations JSONB DEFAULT '[]'::jsonb,
        model_used VARCHAR(128),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: chat_messages');

    // 13. Study Activity Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS study_activity (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        activity_type VARCHAR(64) NOT NULL,
        title VARCHAR(255) NOT NULL,
        details JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Table: study_activity');

    // 14. AI Usage Table
    await sql.query(`
      CREATE TABLE IF NOT EXISTS ai_usage (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
        usage_date DATE DEFAULT CURRENT_DATE,
        gemini_requests INTEGER DEFAULT 0,
        nvidia_requests INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_user_date UNIQUE(user_id, usage_date)
      );
    `);
    console.log('✅ Table: ai_usage');

    console.log('🎉 NoteNest database initialized successfully!');
  } catch (err) {
    console.error('❌ Database initialization error:', err);
  }
}

initDB();
