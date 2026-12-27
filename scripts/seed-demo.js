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
const DEMO_USER_ID = 'usr_demo_notenest';

async function seedDemo() {
  console.log('🌱 Seeding NoteNest demo workspace...');

  // 1. Demo user
  await sql.query(
    `INSERT INTO users (id, email, name, is_demo)
     VALUES ($1, $2, $3, TRUE)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
    [DEMO_USER_ID, 'demo@notenest.app', 'Alex Rivera (Demo)']
  );

  // 2. Demo subjects
  const subjects = [
    { id: 'sub_demo_dbms', name: 'Database Systems', color: '#6C47FF', icon: 'database' },
    { id: 'sub_demo_ml', name: 'Machine Learning', color: '#10B981', icon: 'brain' },
    { id: 'sub_demo_os', name: 'Operating Systems', color: '#F59E0B', icon: 'cpu' },
    { id: 'sub_demo_cn', name: 'Computer Networks', color: '#3B82F6', icon: 'network' },
  ];

  for (const s of subjects) {
    await sql.query(
      `INSERT INTO subjects (id, user_id, name, color, icon)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, color = EXCLUDED.color`,
      [s.id, DEMO_USER_ID, s.name, s.color, s.icon]
    );
  }

  // 3. Demo document: DBMS Transactions & Indexing
  const dbmsDocId = 'doc_demo_dbms_tx';
  const dbmsPages = [
    {
      page: 1,
      text: 'Relational Database Management Systems (RDBMS) organize data into structured tables consisting of rows and columns. Primary keys uniquely identify every record, while foreign keys establish referential integrity across related tables. Database normalization eliminates redundant data through progressive normal forms: First Normal Form (1NF) enforces atomic column values, Second Normal Form (2NF) removes partial dependencies on composite keys, and Third Normal Form (3NF) eliminates transitive dependencies between non-key attributes.',
    },
    {
      page: 2,
      text: 'Transactions are logical units of database work that must satisfy the ACID properties. Atomicity ensures all operations inside a transaction succeed together or roll back completely. Consistency preserves database invariants before and after execution. Isolation prevents concurrent transactions from observing inconsistent intermediate states. Durability guarantees that once a transaction is committed, its changes survive system crashes through Write-Ahead Logging (WAL).',
    },
    {
      page: 3,
      text: 'Indexing accelerates read queries without scanning entire tables sequentially. A B+ Tree index maintains sorted keys in balanced multi-level nodes, storing actual row pointers in doubly-linked leaf pages for efficient equality lookups and range scans in O(log n) time. Hash indexes support O(1) exact equality lookups but cannot accelerate range queries. Composite indexes follow the leftmost prefix rule, meaning an index on (last_name, first_name) accelerates queries filtering by last_name alone or both columns, but not first_name alone.',
    },
    {
      page: 4,
      text: 'Concurrency control prevents anomalies such as dirty reads, non-repeatable reads, and phantom reads. SQL defines four isolation levels: Read Uncommitted, Read Committed, Repeatable Read, and Serializable. PostgreSQL implements Multi-Version Concurrency Control (MVCC), allowing readers to view consistent snapshots without blocking writers. Deadlocks occur when two transactions wait cyclically for locks held by each other; DBMS engines resolve them via wait-for graph detection and aborting a victim transaction.',
    },
  ];
  const dbmsFullText = dbmsPages.map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n');

  await sql.query(
    `INSERT INTO documents (id, user_id, subject_id, title, original_name, file_size, mime_type, page_count, extracted_text, status, storage_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ready', 'demo_sample')
     ON CONFLICT (id) DO UPDATE SET extracted_text = EXCLUDED.extracted_text, status = 'ready'`,
    [
      dbmsDocId,
      DEMO_USER_ID,
      'sub_demo_dbms',
      'DBMS Transactions, ACID & Indexing',
      'DBMS_Lecture_04_Transactions_Indexing.pdf',
      384200,
      'application/pdf',
      4,
      dbmsFullText,
    ]
  );

  // 4. Demo document: Neural Networks Basics
  const mlDocId = 'doc_demo_ml_nn';
  const mlPages = [
    {
      page: 1,
      text: 'Supervised learning maps labeled input vectors x to target outputs y using regression for continuous values and classification for discrete categories. The empirical risk minimization principle trains model parameters by minimizing a loss function such as Mean Squared Error (MSE) or Cross-Entropy Loss across a training dataset.',
    },
    {
      page: 2,
      text: 'Gradient descent iteratively updates model weights in the opposite direction of the loss gradient scaled by a learning rate eta. Stochastic Gradient Descent (SGD) computes gradients from mini-batches rather than the full dataset, introducing beneficial noise that speeds convergence. Adam combines momentum with adaptive per-parameter learning rates for robust optimization.',
    },
    {
      page: 3,
      text: 'Overfitting occurs when a high-capacity model memorizes training noise and fails to generalize to unseen test data. Common regularization remedies include L2 weight decay, Dropout (randomly zeroing activations during training), data augmentation, and early stopping based on validation loss. The bias-variance tradeoff captures the balance between underfitting and overfitting.',
    },
  ];
  const mlFullText = mlPages.map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n');

  await sql.query(
    `INSERT INTO documents (id, user_id, subject_id, title, original_name, file_size, mime_type, page_count, extracted_text, status, storage_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ready', 'demo_sample')
     ON CONFLICT (id) DO UPDATE SET extracted_text = EXCLUDED.extracted_text, status = 'ready'`,
    [
      mlDocId,
      DEMO_USER_ID,
      'sub_demo_ml',
      'Intro to Optimization & Regularization',
      'ML_Week_03_Gradient_Descent.pdf',
      291400,
      'application/pdf',
      3,
      mlFullText,
    ]
  );

  // 5. Passages for both demo documents
  await sql.query(`DELETE FROM document_passages WHERE document_id IN ($1, $2)`, [dbmsDocId, mlDocId]);
  let idx = 0;
  for (const p of dbmsPages) {
    await sql.query(
      `INSERT INTO document_passages (id, document_id, page_number, passage_index, content)
       VALUES ($1, $2, $3, $4, $5)`,
      [`psg_demo_dbms_${p.page}`, dbmsDocId, p.page, idx++, p.text]
    );
  }
  idx = 0;
  for (const p of mlPages) {
    await sql.query(
      `INSERT INTO document_passages (id, document_id, page_number, passage_index, content)
       VALUES ($1, $2, $3, $4, $5)`,
      [`psg_demo_ml_${p.page}`, mlDocId, p.page, idx++, p.text]
    );
  }

  // 6. Demo Study Note
  const noteMarkdown = `## Overview
This lecture covers relational normalization, **ACID transactions**, **B+ Tree / Hash indexing**, and **concurrency control** using MVCC (p. 1–4).

## 1. Normalization Forms (p. 1)
- **1NF (First Normal Form):** Every column must contain atomic values.
- **2NF (Second Normal Form):** Eliminates partial dependencies on composite primary keys.
- **3NF (Third Normal Form):** Eliminates transitive dependencies between non-key attributes.

## 2. ACID Transaction Guarantees (p. 2)
- **Atomicity:** All-or-nothing execution with automatic rollback on failure.
- **Consistency:** Preserves database invariants before and after the transaction.
- **Isolation:** Hides uncommitted intermediate states from concurrent transactions.
- **Durability:** Survives crashes via **Write-Ahead Logging (WAL)**.

## 3. Indexing Strategies (p. 3)
| Index Type | Lookup Time | Range Queries | Notes |
| --- | --- | --- | --- |
| **B+ Tree** | O(log n) | Yes (doubly-linked leaves) | Best general-purpose index |
| **Hash** | O(1) | No | Exact equality lookups only |
| **Composite** | O(log n) | Leftmost prefix | Order of columns matters |

## 4. Concurrency Control & MVCC (p. 4)
- Isolation levels: *Read Uncommitted*, *Read Committed*, *Repeatable Read*, *Serializable*.
- **MVCC** lets readers inspect consistent snapshots without blocking writers.
- **Deadlocks** are resolved via wait-for graph detection and aborting a victim transaction.`;

  await sql.query(
    `INSERT INTO study_notes (id, user_id, document_id, title, style, length, difficulty, content_markdown, key_concepts, page_references)
     VALUES ($1, $2, $3, $4, 'detailed', 'medium', 'intermediate', $5, $6::jsonb, $7::jsonb)
     ON CONFLICT (id) DO UPDATE SET content_markdown = EXCLUDED.content_markdown`,
    [
      'note_demo_dbms',
      DEMO_USER_ID,
      dbmsDocId,
      'DBMS Transactions, ACID & Indexing — Revision Sheet',
      noteMarkdown,
      JSON.stringify(['1NF / 2NF / 3NF', 'ACID Properties', 'Write-Ahead Logging', 'B+ Tree Index', 'MVCC & Deadlocks']),
      JSON.stringify([1, 2, 3, 4]),
    ]
  );

  // 7. Demo Presentation
  const demoSlides = [
    {
      id: 'sld_demo_1',
      title: 'DBMS Transactions, ACID & Indexing',
      bullets: ['Core Reliability & Performance Principles', 'NoteNest Demo Study Deck'],
      speakerNotes: 'Welcome everyone. Today we break down how relational databases keep data safe and fast.',
      sourceRef: 'p. 1–4',
      layout: 'title',
    },
    {
      id: 'sld_demo_2',
      title: 'Database Normalization',
      bullets: [
        '1NF enforces atomic values inside every table cell',
        '2NF removes partial dependencies on composite keys',
        '3NF removes transitive dependencies between non-key fields',
      ],
      speakerNotes: 'Normalization reduces update anomalies and redundancy.',
      sourceRef: 'p. 1',
      layout: 'bullets',
    },
    {
      id: 'sld_demo_3',
      title: 'ACID Properties Explained',
      bullets: [
        'Atomicity: All operations succeed or all roll back',
        'Consistency: Valid database invariants always hold',
        'Isolation: Concurrent work avoids leaking intermediate states',
        'Durability: Write-Ahead Logging protects committed data',
      ],
      speakerNotes: 'ACID is the gold standard for transactional correctness.',
      sourceRef: 'p. 2',
      layout: 'two-column',
    },
    {
      id: 'sld_demo_4',
      title: 'B+ Tree vs Hash Indexing',
      bullets: [
        'B+ Tree delivers O(log n) lookups and fast range scans',
        'Doubly-linked leaf pages enable ordered traversal',
        'Hash indexes offer O(1) equality lookup without range support',
        'Composite indexes follow the leftmost prefix rule',
      ],
      speakerNotes: 'Choose the index structure that matches your query workload.',
      sourceRef: 'p. 3',
      layout: 'bullets',
    },
    {
      id: 'sld_demo_5',
      title: 'Concurrency Control & Summary',
      bullets: [
        'Four SQL isolation levels guard against read anomalies',
        'MVCC allows non-blocking snapshot reads alongside writers',
        'Wait-for graphs detect and break cyclic deadlocks',
      ],
      speakerNotes: 'Key exam takeaway: know MVCC and how isolation levels prevent anomalies.',
      sourceRef: 'p. 4',
      layout: 'summary',
    },
  ];

  await sql.query(
    `INSERT INTO presentations (id, user_id, document_id, topic, slide_count, audience, style, theme, slides)
     VALUES ($1, $2, $3, $4, 5, 'CS Undergraduates', 'academic', 'violet', $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET slides = EXCLUDED.slides`,
    ['pres_demo_dbms', DEMO_USER_ID, dbmsDocId, 'DBMS Transactions, ACID & Indexing', JSON.stringify(demoSlides)]
  );

  // 8. Demo Flashcard Deck
  const demoCards = [
    {
      id: 'crd_demo_1',
      front: 'What does Durability guarantee in ACID transactions, and how is it implemented?',
      back: 'Once committed, transaction changes survive system crashes—implemented using Write-Ahead Logging (WAL).',
      sourcePage: 2,
      confidence: 'easy',
      reviewCount: 3,
    },
    {
      id: 'crd_demo_2',
      front: 'Why can a Hash index NOT efficiently execute range queries?',
      back: 'Hash functions scatter keys uniformly across buckets without preserving sorted order, so range scans must fall back to full scans.',
      sourcePage: 3,
      confidence: 'medium',
      reviewCount: 2,
    },
    {
      id: 'crd_demo_3',
      front: 'Explain the leftmost prefix rule for a composite index on (last_name, first_name).',
      back: 'It accelerates queries filtering on last_name alone or (last_name, first_name), but cannot efficiently filter on first_name alone.',
      sourcePage: 3,
      confidence: 'hard',
      reviewCount: 1,
    },
    {
      id: 'crd_demo_4',
      front: 'How does PostgreSQL MVCC improve concurrency?',
      back: 'Multi-Version Concurrency Control lets readers view consistent snapshots without blocking concurrent writers.',
      sourcePage: 4,
      confidence: 'new',
      reviewCount: 0,
    },
    {
      id: 'crd_demo_5',
      front: 'What dependency does Third Normal Form (3NF) eliminate?',
      back: '3NF eliminates transitive dependencies between non-key attributes.',
      sourcePage: 1,
      confidence: 'easy',
      reviewCount: 2,
    },
  ];

  await sql.query(
    `INSERT INTO flashcard_decks (id, user_id, document_id, title, description, card_count, cards)
     VALUES ($1, $2, $3, $4, $5, 5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET cards = EXCLUDED.cards`,
    [
      'deck_demo_dbms',
      DEMO_USER_ID,
      dbmsDocId,
      'DBMS Exam Essentials',
      'Pre-generated demo flashcards covering ACID, indexing, and MVCC.',
      JSON.stringify(demoCards),
    ]
  );

  // 9. Demo Quiz + Attempt
  const demoQuestions = [
    {
      id: 'q_demo_1',
      question: 'Which mechanism allows PostgreSQL to let readers access consistent snapshots without blocking writers?',
      options: ['Two-Phase Locking', 'Multi-Version Concurrency Control (MVCC)', 'Hash Bucketing', 'Strict Serial Execution'],
      correctIndex: 1,
      explanation: 'Page 4 states PostgreSQL implements MVCC so readers view consistent snapshots without blocking writers.',
      sourcePage: 4,
    },
    {
      id: 'q_demo_2',
      question: 'What is the lookup time complexity of a B+ Tree index for equality and range queries?',
      options: ['O(1)', 'O(n)', 'O(log n)', 'O(n log n)'],
      correctIndex: 2,
      explanation: 'Page 3 explains B+ Trees store sorted keys in balanced multi-level nodes for O(log n) lookups and range scans.',
      sourcePage: 3,
    },
    {
      id: 'q_demo_3',
      question: 'Which mechanism guarantees Durability after a transaction commits?',
      options: ['Composite Prefixing', 'Write-Ahead Logging (WAL)', 'Foreign Keys', 'Dropout Regularization'],
      correctIndex: 1,
      explanation: 'Page 2 specifies that Durability survives crashes through Write-Ahead Logging (WAL).',
      sourcePage: 2,
    },
    {
      id: 'q_demo_4',
      question: 'What does Second Normal Form (2NF) eliminate?',
      options: ['Atomic values', 'Deadlocks', 'Partial dependencies on composite keys', 'Phantom reads'],
      correctIndex: 2,
      explanation: 'Page 1 defines 2NF as removing partial dependencies on composite primary keys.',
      sourcePage: 1,
    },
  ];

  await sql.query(
    `INSERT INTO quizzes (id, user_id, document_id, title, difficulty, question_count, questions)
     VALUES ($1, $2, $3, $4, 'medium', 4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET questions = EXCLUDED.questions`,
    ['quiz_demo_dbms', DEMO_USER_ID, dbmsDocId, 'DBMS Transactions & Indexing Quiz', JSON.stringify(demoQuestions)]
  );

  await sql.query(
    `INSERT INTO quiz_attempts (id, quiz_id, user_id, score, total_questions, selected_answers)
     VALUES ($1, $2, $3, 3, 4, $4::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    ['att_demo_1', 'quiz_demo_dbms', DEMO_USER_ID, JSON.stringify([1, 2, 1, 0])]
  );

  // 10. Demo Chat Conversation with real citations
  const convId = 'conv_demo_dbms';
  await sql.query(
    `INSERT INTO chat_conversations (id, user_id, document_id, title)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title`,
    [convId, DEMO_USER_ID, dbmsDocId, 'ACID vs MVCC explained']
  );

  await sql.query(`DELETE FROM chat_messages WHERE conversation_id = $1`, [convId]);
  await sql.query(
    `INSERT INTO chat_messages (id, conversation_id, role, content, citations, model_used)
     VALUES ($1, $2, 'user', $3, '[]'::jsonb, NULL)`,
    ['msg_demo_1', convId, 'Compare B+ Tree and Hash indexes and explain how MVCC helps concurrency.']
  );
  await sql.query(
    `INSERT INTO chat_messages (id, conversation_id, role, content, citations, model_used)
     VALUES ($1, $2, 'assistant', $3, $4::jsonb, $5)`,
    [
      'msg_demo_2',
      convId,
      `Great exam question! *(Pre-generated demo answer grounded in the sample PDF)*

### B+ Tree vs. Hash Indexing
- **B+ Tree Index** keeps keys sorted in balanced multi-level nodes with **doubly-linked leaf pages**, supporting both equality lookups and **range scans** in \`O(log n)\` time **[p. 3]**.
- **Hash Index** provides faster \`O(1)\` exact equality lookups, **but cannot accelerate range queries** **[p. 3]**.

### How MVCC Helps Concurrency
PostgreSQL uses **Multi-Version Concurrency Control (MVCC)** so readers always see consistent snapshots **without blocking writers** **[p. 4]**. This works alongside SQL isolation levels to prevent anomalies like dirty reads and non-repeatable reads **[p. 4]**.`,
      JSON.stringify([
        {
          passageId: 'psg_demo_dbms_3',
          pageNumber: 3,
          excerpt:
            'A B+ Tree index maintains sorted keys in balanced multi-level nodes, storing actual row pointers in doubly-linked leaf pages for efficient equality lookups and range scans in O(log n) time. Hash indexes support O(1) exact equality lookups but cannot accelerate range queries.',
          documentId: dbmsDocId,
          documentTitle: 'DBMS Transactions, ACID & Indexing',
          score: 6.4,
        },
        {
          passageId: 'psg_demo_dbms_4',
          pageNumber: 4,
          excerpt:
            'PostgreSQL implements Multi-Version Concurrency Control (MVCC), allowing readers to view consistent snapshots without blocking writers.',
          documentId: dbmsDocId,
          documentTitle: 'DBMS Transactions, ACID & Indexing',
          score: 4.8,
        },
      ]),
      'Demo Sample (Pre-generated)',
    ]
  );

  // 11. Study Activity entries across the past 7 days for rich analytics chart
  await sql.query(`DELETE FROM study_activity WHERE user_id = $1`, [DEMO_USER_ID]);
  const now = Date.now();
  const dayMs = 86400000;
  const activities = [
    { id: 'act_d1', type: 'document_upload', title: 'Uploaded DBMS_Lecture_04_Transactions_Indexing.pdf', offset: 6 },
    { id: 'act_d2', type: 'note_generated', title: 'Generated DBMS Revision Sheet', offset: 5 },
    { id: 'act_d3', type: 'flashcard_created', title: 'Created DBMS Exam Essentials (5 cards)', offset: 4 },
    { id: 'act_d4', type: 'document_upload', title: 'Uploaded ML_Week_03_Gradient_Descent.pdf', offset: 3 },
    { id: 'act_d5', type: 'chat_message', title: 'Asked about B+ Tree vs Hash indexes', offset: 2 },
    { id: 'act_d6', type: 'presentation_created', title: 'Created 5-slide DBMS Study Deck', offset: 1 },
    { id: 'act_d7', type: 'quiz_completed', title: 'Scored 75% on DBMS Transactions Quiz', offset: 0 },
  ];

  for (const a of activities) {
    const ts = new Date(now - a.offset * dayMs).toISOString();
    await sql.query(
      `INSERT INTO study_activity (id, user_id, activity_type, title, details, created_at)
       VALUES ($1, $2, $3, $4, '{}'::jsonb, $5)`,
      [a.id, DEMO_USER_ID, a.type, a.title, ts]
    );
  }

  console.log('✅ NoteNest demo workspace seeded successfully!');
}

seedDemo().catch((err) => {
  console.error('❌ Demo seed error:', err);
  process.exit(1);
});
