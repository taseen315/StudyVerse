import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'studyverse.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      password_salt TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      focus_label TEXT NOT NULL DEFAULT 'Independent Study',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      profile_visibility TEXT NOT NULL DEFAULT 'cohort',
      daily_goal_minutes INTEGER NOT NULL DEFAULT 120,
      share_subject_in_presence INTEGER NOT NULL DEFAULT 1,
      ai_nudges_enabled INTEGER NOT NULL DEFAULT 1,
      focus_dnd_preferred INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name_bn TEXT NOT NULL,
      name_en TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id),
      topic_note TEXT,
      study_mode TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      planned_duration_seconds INTEGER NOT NULL,
      planned_end_at TEXT NOT NULL,
      ended_at TEXT,
      verified_duration_seconds INTEGER NOT NULL DEFAULT 0,
      client_elapsed_seconds INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      focus_mode_used INTEGER NOT NULL DEFAULT 0,
      dnd_active INTEGER NOT NULL DEFAULT 0,
      cycle_count INTEGER NOT NULL DEFAULT 1,
      last_event_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_events (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      event_at TEXT NOT NULL,
      source TEXT NOT NULL,
      idempotency_key TEXT UNIQUE,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_presence (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      session_id TEXT REFERENCES study_sessions(id) ON DELETE SET NULL,
      presence_status TEXT NOT NULL DEFAULT 'offline',
      subject_id TEXT REFERENCES subjects(id),
      share_subject INTEGER NOT NULL DEFAULT 1,
      last_heartbeat_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_methods (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title_bn TEXT NOT NULL,
      title_en TEXT NOT NULL,
      summary_bn TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      when_to_use_bn TEXT NOT NULL,
      when_to_use_en TEXT NOT NULL,
      steps_json_bn TEXT NOT NULL,
      steps_json_en TEXT NOT NULL,
      example_bn TEXT NOT NULL,
      example_en TEXT NOT NULL,
      try_activity_bn TEXT NOT NULL,
      try_activity_en TEXT NOT NULL,
      reflection_bn TEXT NOT NULL,
      reflection_en TEXT NOT NULL,
      evidence_note TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcard_decks (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subject_id TEXT NOT NULL REFERENCES subjects(id),
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcards (
      id TEXT PRIMARY KEY,
      deck_id TEXT NOT NULL REFERENCES flashcard_decks(id) ON DELETE CASCADE,
      front_content TEXT NOT NULL,
      back_content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcard_reviews (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      flashcard_id TEXT NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
      interval_days INTEGER NOT NULL DEFAULT 1,
      ease_factor REAL NOT NULL DEFAULT 2.5,
      repetitions INTEGER NOT NULL DEFAULT 0,
      next_review_at TEXT NOT NULL,
      last_rating TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, flashcard_id)
    );

    CREATE TABLE IF NOT EXISTS study_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id),
      title TEXT NOT NULL,
      due_date TEXT NOT NULL,
      planned_minutes INTEGER NOT NULL DEFAULT 45,
      status TEXT NOT NULL DEFAULT 'pending',
      completed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_nudge_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_id TEXT,
      rule_key TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      suggested_action TEXT NOT NULL,
      language TEXT NOT NULL,
      is_ai_generated INTEGER NOT NULL DEFAULT 1,
      dismissed INTEGER NOT NULL DEFAULT 0,
      reported INTEGER NOT NULL DEFAULT 0,
      report_reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      notice_type TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'normal',
      target_scope TEXT NOT NULL DEFAULT 'all',
      target_user_id TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notice_deliveries (
      notice_id TEXT NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      delivered_at TEXT NOT NULL,
      opened_at TEXT,
      dismissed_at TEXT,
      PRIMARY KEY (notice_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS user_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      reviewed_by TEXT,
      resolution_note TEXT,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS session_integrity_checks (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
      check_type TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      reason_code TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT,
      review_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id TEXT PRIMARY KEY,
      passcode_hash TEXT NOT NULL,
      passcode_salt TEXT NOT NULL,
      claimed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS account_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      request_type TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_started ON study_sessions(user_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON study_sessions(status, last_event_at DESC);
    CREATE INDEX IF NOT EXISTS idx_presence_expires ON user_presence(expires_at);
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const subjectCount = db.prepare('SELECT COUNT(*) as c FROM subjects').get() as { c: number };
  if (subjectCount.c > 0) return;

  const now = new Date();
  const isoNow = now.toISOString();
  const dayMs = 86400_000;

  // Universal, lightweight focus areas (never a rigid regional curriculum syllabus)
  const subjects = [
    { id: 'sub_gen', code: 'GEN', nameBn: 'সাধারণ অধ্যয়ন', nameEn: 'General Study', sortOrder: 1 },
    { id: 'sub_math', code: 'MATH', nameBn: 'গণিত ও যুক্তি', nameEn: 'Math & Logic', sortOrder: 2 },
    { id: 'sub_sci', code: 'SCI', nameBn: 'বিজ্ঞান', nameEn: 'Science', sortOrder: 3 },
    { id: 'sub_read', code: 'READ', nameBn: 'পড়া ও লেখা', nameEn: 'Reading & Writing', sortOrder: 4 },
    { id: 'sub_lang', code: 'LANG', nameBn: 'ভাষা শিক্ষা', nameEn: 'Languages', sortOrder: 5 },
    { id: 'sub_tech', code: 'TECH', nameBn: 'কোডিং ও প্রযুক্তি', nameEn: 'Tech & Coding', sortOrder: 6 },
  ];

  const insertSubject = db.prepare(
    'INSERT INTO subjects (id, code, name_bn, name_en, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  for (const s of subjects) {
    insertSubject.run(s.id, s.code, s.nameBn, s.nameEn, s.sortOrder);
  }

  // 12 Evidence-Based Focus & Learning Techniques (concise, universal)
  const methods = [
    {
      id: 'm1',
      slug: 'active-recall',
      titleBn: 'সক্রিয় স্মরণ (Active Recall)',
      titleEn: 'Active Recall',
      summaryBn: 'বই বন্ধ রেখে নিজে থেকে উত্তর মনে করার মাধ্যমে স্মৃতিশক্তি দৃঢ় করা।',
      summaryEn: 'Close your notes and actively retrieve what you learned from memory before checking.',
      whenToUseBn: 'যেকোনো নতুন ধারণা, সূত্র বা অধ্যায় শেষ করার পর।',
      whenToUseEn: 'Right after reading notes, watching a lecture, or reviewing a topic.',
      stepsBn: ['বই বা নোট বন্ধ রাখো।', 'মূল প্রশ্ন বা ধারণাগুলো খাতায় লেখো বা মুখে বলো।', 'নোট মিলিয়ে দেখো কোন অংশ বাদ পড়েছে।', 'ভুলে যাওয়া অংশটি আরেকবার স্মরণ করো।'],
      stepsEn: ['Close your textbook or notes.', 'Write down or explain key points purely from memory.', 'Check your notes to spot missing or fuzzy details.', 'Re-test only the parts you missed.'],
      exampleBn: 'একটি পৃষ্ঠা পড়ে বই উল্টে রেখে ৩টি মূল কথা নিজে থেকে লিখুন।',
      exampleEn: 'After reading a chapter section, turn the page face-down and jot down 3 key takeaways.',
      tryActivityBn: 'আজকের পড়া টপিকের ৫টি প্রশ্ন লিখে না দেখে উত্তর দাও।',
      tryActivityEn: 'Write 5 quick questions about today’s session and answer them without peeking.',
      reflectionBn: 'কোন অংশটি স্মরণ করতে বেশি সময় লেগেছে?',
      reflectionEn: 'Which idea felt fuzziest when recalling without notes?',
      evidenceNote: 'Retrieval practice strengthens long-term retention far more than passive re-reading.',
    },
    {
      id: 'm2',
      slug: 'spaced-repetition',
      titleBn: 'বিরতিযুক্ত পুনরাবৃত্তি (Spaced Repetition)',
      titleEn: 'Spaced Repetition',
      summaryBn: 'একদিনে সব মুখস্থ না করে নির্দিষ্ট বিরতিতে (১, ৩, ৭ দিন) রিভিশন।',
      summaryEn: 'Review material at expanding intervals (Day 1, Day 3, Day 7) rather than cramming.',
      whenToUseBn: 'শব্দভাণ্ডার, সূত্র ও দীর্ঘমেয়াদী তথ্য মনে রাখতে।',
      whenToUseEn: 'For concepts, definitions, or vocabulary you want to remember long-term.',
      stepsBn: ['নতুন পড়া ফ্ল্যাশকার্ডে যোগ করো।', '১ দিন পর প্রথম রিভিউ করো।', 'সহজ হলে ৩–৭ দিন পর আবার দেখো।', 'ভুলে গেলে আবার স্বল্প বিরতিতে আনো।'],
      stepsEn: ['Add key ideas to flashcards.', 'Review briefly after 24 hours.', 'Space easy cards out by 3–7+ days.', 'Reset tricky cards to shorter intervals.'],
      exampleBn: 'অল্প সময়ে প্রতিদিন ১০–১৫টি ফ্ল্যাশকার্ড রিভিউ করা।',
      exampleEn: 'Spend 10 minutes at the start of a focus block reviewing due flashcards.',
      tryActivityBn: 'ফ্ল্যাশকার্ড ট্যাবে আজকের কার্ডগুলো মূল্যায়ন করো।',
      tryActivityEn: 'Open the Flashcards tab and rate today’s due cards.',
      reflectionBn: 'নিয়মিত অল্প রিভিশন কি চাপ কমিয়েছে?',
      reflectionEn: 'Did short spaced check-ins make recall feel lighter?',
      evidenceNote: 'Spacing effect reduces forgetting across days and weeks.',
    },
    {
      id: 'm3',
      slug: 'feynman-technique',
      titleBn: 'ফাইনম্যান কৌশল (Feynman Technique)',
      titleEn: 'Feynman Technique',
      summaryBn: 'যেকোনো জটিল বিষয় সহজ ভাষায় অন্য কাউকে বোঝানোর মতো করে ব্যাখ্যা করা।',
      summaryEn: 'Explain a complex idea in plain, simple language as if teaching a beginner.',
      whenToUseBn: 'যখন কোনো ধারণা ভাসা-ভাসা মনে হয় বা জটিল লাগে।',
      whenToUseEn: 'When an idea feels clear while reading, yet hard to explain out loud.',
      stepsBn: ['বিষয়ের নাম কাগজের উপরে লেখো।', 'সহজ ভাষায় তার ব্যাখ্যা লেখো।', 'যেখানে আটকে যাবে, সেখানে মূল উৎসে ফিরে যাও।', 'আরও সহজ উদাহরণ দিয়ে পুনরায় সাজাও।'],
      stepsEn: ['Write the topic name at the top of a blank page.', 'Explain it in everyday words without jargon.', 'Notice where your explanation stalls and revisit your notes.', 'Simplify with a clear everyday analogy.'],
      exampleBn: 'জটিল সংজ্ঞা না বলে ২ লাইনে নিজের ভাষায় ব্যাখ্যা করা।',
      exampleEn: 'Summarize a technical concept in two plain sentences a friend could grasp.',
      tryActivityBn: 'আজকের সবচেয়ে কঠিন টপিকটি সহজ ৩ বাক্যে লেখো।',
      tryActivityEn: 'Write a 3-sentence plain-English explanation of today’s hardest topic.',
      reflectionBn: 'কোন ধাপটি সহজ ভাষায় বলতে সবচেয়ে কঠিন মনে হলো?',
      reflectionEn: 'Which part forced you to slow down and clarify?',
      evidenceNote: 'Self-explanation exposes shallow familiarity and deepens conceptual understanding.',
    },
    {
      id: 'm4',
      slug: 'practice-testing',
      titleBn: 'নিজেকে পরীক্ষা (Self-Testing)',
      titleEn: 'Self-Testing',
      summaryBn: 'সময় ধরে নিজে প্রশ্ন সমাধান করে প্রস্তুতি যাচাই করা।',
      summaryEn: 'Test yourself under realistic conditions without peaking at hints first.',
      whenToUseBn: 'পড়ার শেষে বা কোনো প্রজেক্ট/অধ্যায় গুছিয়ে আনার পর।',
      whenToUseEn: 'After finishing a topic to verify you can apply what you studied.',
      stepsBn: ['কয়েকটি সমস্যা বা প্রশ্ন বেছে নাও।', 'নির্ধারিত সময়ে নোট ছাড়া সমাধান করো।', 'উত্তর মিলিয়ে দুর্বলতা চিহ্নিত করো।'],
      stepsEn: ['Pick a small set of problems or prompts.', 'Attempt them without looking at solutions.', 'Review errors immediately and note why they happened.'],
      exampleBn: 'পড়ার শেষে ১৫ মিনিট নোট বন্ধ করে অনুশীলন করা।',
      exampleEn: 'Spend the final 15 minutes of a session solving 3 problems cold.',
      tryActivityBn: 'একটি ২৫ বা ৫৫ মিনিটের সেশনে শেষ ১০ মিনিট নিজেকে প্রশ্ন করো।',
      tryActivityEn: 'Reserve the last 10 minutes of your next focus block for self-testing.',
      reflectionBn: 'চাপ ছাড়া নিজে পরীক্ষা দিতে কেমন লাগল?',
      reflectionEn: 'What surprised you when solving without notes?',
      evidenceNote: 'Low-stakes testing builds durable recall and reduces test anxiety.',
    },
    {
      id: 'm5',
      slug: 'interleaving',
      titleBn: 'মিশ্র অনুশীলন (Interleaving)',
      titleEn: 'Interleaving',
      summaryBn: 'একই ধরনের কাজের বদলে সম্পর্কিত একাধিক ধরন মিলিয়ে অনুশীলন।',
      summaryEn: 'Mix related problem types or topics instead of drilling one type repeatedly.',
      whenToUseBn: 'সমস্যা সমাধান ও বিশ্লেষণমূলক বিষয়ে।',
      whenToUseEn: 'For math, coding, languages, or analytical problem solving.',
      stepsBn: ['২–৩টি সম্পর্কিত টপিক ঠিক করো।', 'একটির পর একটি মিলিয়ে অনুশীলন করো।', 'প্রতিবার ভাবো কেন এই পদ্ধতি এখানে প্রযোজ্য।'],
      stepsEn: ['Choose 2–3 related topics or problem styles.', 'Alternate between them in a single block.', 'Pause to identify which approach fits each prompt.'],
      exampleBn: 'একই সূত্রের ১০টি সমস্যার বদলে ভিন্ন ভিন্ন ধরনের ৫টি সমস্যা করা।',
      exampleEn: 'Mix three problem types instead of repeating the same template ten times.',
      tryActivityBn: 'পরের সেশনে দুটি সম্পর্কিত টপিক মিলিয়ে কাজ করো।',
      tryActivityEn: 'Pair two complementary topics in one 55-minute session.',
      reflectionBn: 'কোন ধরনটি চিনতে একটু বাড়তি চিন্তা করতে হলো?',
      reflectionEn: 'Did switching types make you think more carefully?',
      evidenceNote: 'Interleaving improves strategy selection when tasks vary.',
    },
    {
      id: 'm6',
      slug: 'blurting',
      titleBn: 'ব্লার্টিং (Blurting)',
      titleEn: 'Blurting',
      summaryBn: 'টাইমার দিয়ে যা মনে আছে দ্রুত সাদা কাগজে লিখে ফেলা, তারপর মিলিয়ে নেওয়া।',
      summaryEn: 'Set a short timer and write everything you remember on a blank sheet before checking.',
      whenToUseBn: 'দ্রুত রিভিশন শুরু করতে বা পড়ার আগে কী মনে আছে বুঝতে।',
      whenToUseEn: 'Great as a quick warm-up to see what already sticks.',
      stepsBn: ['সাদা কাগজ নাও এবং ৫–১০ মিনিট টাইমার দাও।', 'যা মনে আছে সব লিখে ফেলো।', 'মূল নোটের সাথে মিলিয়ে বাকি তথ্য যোগ করো।'],
      stepsEn: ['Set a 5-minute timer with a blank sheet.', 'Write everything you recall about the topic.', 'Compare with your notes and fill gaps in a second color.'],
      exampleBn: 'নতুন সেশন শুরুর আগে ৫ মিনিটে আগের পড়া মনে করে লেখা।',
      exampleEn: 'Spend 5 minutes "blurting" yesterday’s notes before moving on.',
      tryActivityBn: 'এখনই ৫ মিনিট নিয়ে একটি টপিক না দেখে লিখে ফেলো।',
      tryActivityEn: 'Take 5 minutes right now to brain-dump one recent topic.',
      reflectionBn: 'আগের চেয়ে কতটা বেশি মনে ছিল?',
      reflectionEn: 'How much more did you recall than you expected?',
      evidenceNote: 'Free recall activates retrieval pathways rapidly.',
    },
    {
      id: 'm7',
      slug: 'cornell-notes',
      titleBn: 'কর্নেল নোটস (Cornell Notes)',
      titleEn: 'Cornell Notes',
      summaryBn: 'পৃষ্ঠাকে মূল নোট, প্রশ্ন কলাম এবং নিচের সারসংক্ষেপে ভাগ করে গোছানো নোট।',
      summaryEn: 'Divide your page into main notes, cue questions on the left, and a brief summary below.',
      whenToUseBn: 'বই পড়া, লেকচার বা ভিডিও ক্লাসের সময়।',
      whenToUseEn: 'During lectures, videos, or deep reading sessions.',
      stepsBn: ['ডান দিকে মূল নোট লেখো।', 'বাম কলামে মূল প্রশ্ন ও কীওয়ার্ড যোগ করো।', 'শেষে নিচে ২–৩ লাইনের সারসংক্ষেপ লেখো।'],
      stepsEn: ['Take main notes on the right side.', 'Add prompt questions in the left margin.', 'Write a 2-sentence summary at the bottom.'],
      exampleBn: 'নোট নেওয়ার পর বাম দিকের প্রশ্ন দেখে নিজে উত্তর বলা।',
      exampleEn: 'Cover the right column and quiz yourself using the left-column prompts.',
      tryActivityBn: 'তোমার বর্তমান নোটের পাশে ৩টি প্রশ্ন যোগ করো।',
      tryActivityEn: 'Add 3 cue questions in the margin of your latest notes.',
      reflectionBn: 'নিজে লেখা প্রশ্ন কি রিভিশন সহজ করেছে?',
      reflectionEn: 'Did your cue questions make reviewing faster?',
      evidenceNote: 'Structured cue-based notes naturally encourage active retrieval.',
    },
    {
      id: 'm8',
      slug: 'sq3r',
      titleBn: 'SQ3R পাঠ পদ্ধতি',
      titleEn: 'SQ3R Reading Method',
      summaryBn: 'Survey, Question, Read, Recite, Review — গভীর মনোযোগে পড়ার ধাপ।',
      summaryEn: 'Survey, Question, Read, Recite, Review — five calm steps for active reading.',
      whenToUseBn: 'দীর্ঘ বা তথ্যবহুল অধ্যায় পড়ার সময়।',
      whenToUseEn: 'When tackling dense articles, chapters, or research papers.',
      stepsBn: ['শিরোনাম একনজর দেখো।', 'প্রশ্ন তৈরি করো।', 'উত্তর খুঁজতে খুঁজতে পড়ো।', 'নিজের ভাষায় বলো ও মিলিয়ে দেখো।'],
      stepsEn: ['Survey headings and summaries first.', 'Turn headings into questions.', 'Read actively seeking answers.', 'Recite key points and review briefly.'],
      exampleBn: 'পড়া শুরু করার আগে ১ মিনিট শুধু শিরোনামগুলো দেখে নেওয়া।',
      exampleEn: 'Skim headings for 60 seconds before reading paragraph one.',
      tryActivityBn: 'পরের অনুচ্ছেদ পড়ার আগে একটি প্রশ্ন লিখে নাও।',
      tryActivityEn: 'Turn the next section heading into a question before reading.',
      reflectionBn: 'লক্ষ্য ঠিক করে পড়ায় মনোযোগ কেমন ছিল?',
      reflectionEn: 'Did reading with a question in mind keep your focus steadier?',
      evidenceNote: 'Question-guided reading curbs mindless skimming.',
    },
    {
      id: 'm9',
      slug: 'mind-mapping',
      titleBn: 'মাইন্ড ম্যাপিং (Mind Mapping)',
      titleEn: 'Mind Mapping',
      summaryBn: 'মাঝখানে মূল ধারণা রেখে শাখা-প্রশাখায় সম্পর্ক এঁকে বোঝা।',
      summaryEn: 'Connect related ideas visually around one central concept.',
      whenToUseBn: 'বড় অধ্যায়ের সামগ্রিক চিত্র এক নজরে বুঝতে।',
      whenToUseEn: 'To see how subtopics fit together across a big topic.',
      stepsBn: ['মাঝে মূল শিরোনাম লেখো।', 'শাখা বের করে মূল অংশগুলো যোগ করো।', 'সম্পর্কগুলো তীর চিহ্ন দিয়ে দেখাও।'],
      stepsEn: ['Place the core theme in the center.', 'Branch outward into main subtopics.', 'Draw arrows showing cause, contrast, or flow.'],
      exampleBn: 'এক পৃষ্ঠায় পুরো বিষয়ের কাঠামো এঁকে নেওয়া।',
      exampleEn: 'Fit an entire unit onto one visual page of connected branches.',
      tryActivityBn: 'যেকোনো একটি বিষয়ের ১ পাতার মাইন্ড ম্যাপ আঁকো।',
      tryActivityEn: 'Sketch a 1-page map of the topic you are studying today.',
      reflectionBn: 'ছবি আঁকার পর সম্পর্কগুলো কি স্পষ্ট হয়েছে?',
      reflectionEn: 'Did drawing connections reveal relationships you missed?',
      evidenceNote: 'Dual coding (words + visuals) reinforces mental organization.',
    },
    {
      id: 'm10',
      slug: 'elaborative-interrogation',
      titleBn: 'কেন ও কীভাবে প্রশ্ন (Elaboration)',
      titleEn: 'Elaborative Interrogation',
      summaryBn: 'তথ্যের পেছনের কারণ — "এটা কেন সত্য?" — নিজেকে জিজ্ঞেস করে গভীর বোঝা।',
      summaryEn: 'Ask "Why does this make sense?" and connect new facts to what you already know.',
      whenToUseBn: 'যখন কোনো নিয়ম বা তথ্য কেবল মুখস্থ না করে বুঝতে চাও।',
      whenToUseEn: 'When learning rules, processes, or cause-and-effect ideas.',
      stepsBn: ['মূল বক্তব্যটি পড়ো।', 'জিজ্ঞেস করো: এটি কেন কাজ করে?', 'পুরনো জ্ঞানের সাথে মিল খুঁজে বের করো।'],
      stepsEn: ['Read a core statement or rule.', 'Ask yourself why it holds true.', 'Link it to something familiar you already understand.'],
      exampleBn: '"কেন এই ধাপটি আগে আসে?" — নিজেকে ব্যাখ্যা করা।',
      exampleEn: 'Explain why a formula or rule changes when an input increases.',
      tryActivityBn: 'আজকের একটি তথ্যের পাশে "কেন?" লিখে উত্তর ভাবো।',
      tryActivityEn: 'Pick one rule from today and explain why it works.',
      reflectionBn: 'কারণ জানার পর কি মনে রাখা সহজ হয়েছে?',
      reflectionEn: 'Does knowing "why" make the fact easier to recall?',
      evidenceNote: 'Connecting new knowledge to prior schemas improves retention.',
    },
    {
      id: 'm11',
      slug: 'worked-examples',
      titleBn: 'সমাধানকৃত উদাহরণ ও ধাপে ধাপে অনুশীলন',
      titleEn: 'Worked Examples',
      summaryBn: 'উদাহরণের প্রতিটি ধাপ বুঝে নিয়ে পরের ধাপ নিজে করার চেষ্টা।',
      summaryEn: 'Study a solved example step by step, then solve a fresh one immediately.',
      whenToUseBn: 'নতুন ধরনের গাণিতিক বা প্রোগ্রামিং সমস্যা শেখার শুরুতে।',
      whenToUseEn: 'When starting an unfamiliar problem-solving technique.',
      stepsBn: ['একটি সম্পূর্ণ সমাধানকৃত উদাহরণ মনোযোগ দিয়ে দেখো।', 'প্রতিটি ধাপের উদ্দেশ্য বোঝো।', 'একই ধরনের নতুন একটি সমস্যা নিজে করো।'],
      stepsEn: ['Walk carefully through a solved example.', 'Note why each step is taken.', 'Solve a parallel problem right away without looking.'],
      exampleBn: 'একটি উদাহরণ দেখে সাথে সাথেই অনুরূপ আরেকটি সমস্যা সমাধান।',
      exampleEn: 'Trace one solved problem, then tackle a similar one solo.',
      tryActivityBn: 'একটি উদাহরণ দেখে ধাপগুলো না দেখে পুনরায় লেখো।',
      tryActivityEn: 'Follow a worked example and reproduce the steps on paper.',
      reflectionBn: 'কোন ধাপটি নিজে করতে সবচেয়ে সহজ বা কঠিন লেগেছে?',
      reflectionEn: 'Which step required the most thought when trying solo?',
      evidenceNote: 'Worked examples reduce early cognitive overload.',
    },
    {
      id: 'm12',
      slug: 'pomodoro-deep-cycle',
      titleBn: '২৫/৫ ও ৫৫/৫ ফোকাস সাইকেল',
      titleEn: '25/5 & 55/5 Focus Cycles',
      summaryBn: 'নির্ধারিত সময় পুরো মনোযোগ ও ছোট বিরতি নিয়ে ক্লান্তি ছাড়াই দীর্ঘস্থায়ী অভ্যাস গড়া।',
      summaryEn: 'Alternate clean, distraction-free focus intervals with genuine screen-free breaks.',
      whenToUseBn: 'যখন শুরু করতে আলসেমি লাগে বা মনোযোগ ধরে রাখা কঠিন হয়।',
      whenToUseEn: 'Whenever starting feels heavy or distractions pull your attention away.',
      stepsBn: ['অল্প লক্ষ্য নিয়ে ২৫ বা ৫৫ মিনিট টাইমার দাও।', 'বিজ্ঞপ্তি দূরে রেখে শুধু একটি কাজে থাকো।', 'বিরতির সময় স্ক্রিন থেকে চোখ সরিয়ে বিশ্রাম নাও।'],
      stepsEn: ['Pick one clear task and start a 25m or 55m timer.', 'Keep focus gently on that single task.', 'Take your 5-minute break away from screens.'],
      exampleBn: 'অল্প করে শুরু করে নিয়মিত দৈনিক ফোকাস অভ্যাস গড়া।',
      exampleEn: 'One calm 25-minute block builds more momentum than hours of distracted multitasking.',
      tryActivityBn: 'ফোকাস টাইমার ট্যাবে এখনই একটি সেশন শুরু করো।',
      tryActivityEn: 'Launch a 25/5 or 55/5 session right now in Focus.',
      reflectionBn: 'বিরতির পর ফেরার সময় মন কি সতেজ লেগেছে?',
      reflectionEn: 'Did taking a real break keep your focus sharper?',
      evidenceNote: 'Structured intervals reduce procrastination and cognitive fatigue.',
    },
  ];

  const insertMethod = db.prepare(`
    INSERT INTO study_methods (
      id, slug, title_bn, title_en, summary_bn, summary_en, when_to_use_bn, when_to_use_en,
      steps_json_bn, steps_json_en, example_bn, example_en, try_activity_bn, try_activity_en,
      reflection_bn, reflection_en, evidence_note, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  methods.forEach((m, idx) => {
    insertMethod.run(
      m.id,
      m.slug,
      m.titleBn,
      m.titleEn,
      m.summaryBn,
      m.summaryEn,
      m.whenToUseBn,
      m.whenToUseEn,
      JSON.stringify(m.stepsBn),
      JSON.stringify(m.stepsEn),
      m.exampleBn,
      m.exampleEn,
      m.tryActivityBn,
      m.tryActivityEn,
      m.reflectionBn,
      m.reflectionEn,
      m.evidenceNote,
      idx + 1
    );
  });

  // Production Launch State: Zero pre-created users, zero study sessions, zero tasks, zero presence.
  // Real users start fresh from 0 and populate their own personal focus data.
}
