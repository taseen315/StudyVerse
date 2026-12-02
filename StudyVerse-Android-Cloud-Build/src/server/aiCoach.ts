import { GoogleGenAI, Type } from '@google/genai';
import type { Language } from '../shared/types.ts';

export type StudyRuleKey =
  | 'repeated_pauses'
  | 'session_interrupted'
  | 'planned_end_near'
  | 'revision_due'
  | 'goal_completed'
  | 'long_uninterrupted_session';

export interface RuleEvaluationInput {
  eventType: StudyRuleKey;
  pauseCount?: number;
  elapsedMinutes?: number;
  dueCardsCount?: number;
  goalCompleted?: boolean;
}

// Layer 1: Deterministic Event / Rules Engine
export function evaluateStudyRule(input: RuleEvaluationInput): { triggered: boolean; ruleKey: StudyRuleKey } {
  switch (input.eventType) {
    case 'repeated_pauses':
      return { triggered: (input.pauseCount ?? 0) >= 2, ruleKey: 'repeated_pauses' };
    case 'long_uninterrupted_session':
      return { triggered: (input.elapsedMinutes ?? 0) >= 75, ruleKey: 'long_uninterrupted_session' };
    case 'revision_due':
      return { triggered: (input.dueCardsCount ?? 0) > 0, ruleKey: 'revision_due' };
    case 'goal_completed':
      return { triggered: Boolean(input.goalCompleted ?? true), ruleKey: 'goal_completed' };
    case 'session_interrupted':
    case 'planned_end_near':
      return { triggered: true, ruleKey: input.eventType };
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Layer 2: Supportive Focus Coach Message Generator
export async function generateCoachNotice(params: {
  ruleKey: StudyRuleKey;
  language: Language;
  displayName: string;
  subjectName?: string;
  elapsedMinutes?: number;
  dueCardsCount?: number;
}): Promise<{ title: string; message: string; suggestedAction: string }> {
  const ai = getAiClient();
  const langLabel = params.language === 'bn' ? 'Bangla (বাংলা)' : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      `Generate a concise, calm, non-judgmental focus coach nudge in ${langLabel} for a learner.`,
      `Learner name: ${params.displayName}`,
      `Trigger event: ${params.ruleKey}`,
      params.subjectName ? `Current focus area: ${params.subjectName}` : '',
      typeof params.elapsedMinutes === 'number' ? `Elapsed study minutes: ${params.elapsedMinutes}` : '',
      typeof params.dueCardsCount === 'number' ? `Flashcards due today: ${params.dueCardsCount}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    config: {
      systemInstruction:
        'You are the StudyVerse AI Focus Coach for learners of any age or subject. ' +
        'Be warm, calm, concise, and encouraging. Never shame, compare with peers, push competition, or encourage skipping rest. ' +
        'Title must be under 45 characters. Message must be 1-2 short sentences. SuggestedAction must be a brief 3-6 word practical step.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short supportive heading' },
          message: { type: Type.STRING, description: '1-2 sentence supportive focus nudge' },
          suggestedAction: { type: Type.STRING, description: 'Short practical next action' },
        },
        required: ['title', 'message', 'suggestedAction'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as { title?: string; message?: string; suggestedAction?: string };
  if (!parsed.title || !parsed.message || !parsed.suggestedAction) {
    throw new Error('AI Coach returned an incomplete notice payload.');
  }
  return {
    title: parsed.title,
    message: parsed.message,
    suggestedAction: parsed.suggestedAction,
  };
}

export async function askStudyCoach(params: {
  question: string;
  language: Language;
  focusLabel?: string;
  subjectName?: string;
  recentMinutesToday: number;
}): Promise<{ reply: string; recommendedMethodSlug: string }> {
  const ai = getAiClient();
  const langLabel = params.language === 'bn' ? 'Bangla (বাংলা)' : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      `Learner question (${langLabel}): ${params.question}`,
      params.focusLabel ? `Study context: ${params.focusLabel}` : '',
      params.subjectName ? `Focus topic: ${params.subjectName}` : '',
      `Personal study minutes today: ${params.recentMinutesToday}`,
    ]
      .filter(Boolean)
      .join('\n'),
    config: {
      systemInstruction:
        'You are the StudyVerse AI Focus Coach helping a learner stay focused and measure their own steady progress without comparing against others. ' +
        'Reply in the requested language with calm, practical study focus advice (3-5 sentences max). ' +
        'Also pick the single best study method slug from: active-recall, spaced-repetition, practice-testing, interleaving, elaborative-interrogation, feynman-technique, blurting, cornell-notes, sq3r, mind-mapping, worked-examples, error-based-revision. ' +
        'Never push competition, leaderboards, or extreme hours.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING, description: 'Helpful, calm focus guidance' },
          recommendedMethodSlug: { type: Type.STRING, description: 'One valid study method slug' },
        },
        required: ['reply', 'recommendedMethodSlug'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as { reply?: string; recommendedMethodSlug?: string };
  if (!parsed.reply) {
    throw new Error('AI Coach returned an empty response.');
  }
  return {
    reply: parsed.reply,
    recommendedMethodSlug: parsed.recommendedMethodSlug || 'active-recall',
  };
}
