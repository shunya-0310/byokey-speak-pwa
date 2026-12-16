import ttsConfig from "./tts-config.json";

export type ThemeMode = "dark" | "light";
export type EnglishLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
/** When enabled, the coach reply is read aloud and then the English mic starts. */
export type VoiceMode = "off" | "manual";
export type VoiceGender = "female" | "male";
export type SpeechOutputProvider = "device" | "geminiTts";
export type MessageRole = "user" | "coach" | "system";
export type MessageInputSource = "TYPED" | "VOICE" | "QUICK_ASSIST" | "MIXED" | "NONE" | "UNKNOWN";
export type ConversationOrigin = "FREE_CHAT" | "TOPIC" | "DAILY_NEWS" | "MIGRATED_COACH";
export type VocabSource = "Coach" | "Chats" | "QuickAssist" | "Manual";

export const GEMINI_MODELS = [
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite", recommended: true },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", recommended: false },
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", recommended: false }
] as const;

export const DEFAULT_GEMINI_TTS_MODEL = ttsConfig.model;
export const GEMINI_TTS_MODELS = [
  { id: DEFAULT_GEMINI_TTS_MODEL, label: "Gemini 3.8 Flash-Lite TTS（ストリーミング）", recommended: true }
] as const;

export const LIVE_ACCENTS = {
  "ja": "日本語",
  "en-US": "英語（アメリカ）",
  "en-GB": "英語（イギリス）",
  "en-AU": "英語（オーストラリア）"
} as const;

export const GEMINI_TTS_VOICES = [
  "Kore",
  "Puck",
  "Charon",
  "Fenrir",
  "Aoede",
  "Leda",
  "Orus",
  "Zephyr",
  "Callirrhoe",
  "Autonoe",
  "Enceladus",
  "Iapetus",
  "Umbriel",
  "Algieba",
  "Despina",
  "Erinome",
  "Algenib",
  "Rasalgethi",
  "Laomedeia",
  "Achernar",
  "Alnilam",
  "Schedar",
  "Gacrux",
  "Pulcherrima",
  "Achird",
  "Zubenelgenubi",
  "Vindemiatrix",
  "Sadachbia",
  "Sadaltager",
  "Sulafat"
] as const;

export const GEMINI_TTS_VOICE_STYLES: Record<(typeof GEMINI_TTS_VOICES)[number], string> = {
  Zephyr: "Bright",
  Puck: "Upbeat",
  Charon: "Informative",
  Kore: "Firm",
  Fenrir: "Excitable",
  Aoede: "Breezy",
  Leda: "Youthful",
  Orus: "Firm",
  Callirrhoe: "Easy-going",
  Autonoe: "Bright",
  Enceladus: "Breathy",
  Iapetus: "Clear",
  Umbriel: "Easy-going",
  Algieba: "Smooth",
  Despina: "Smooth",
  Erinome: "Clear",
  Algenib: "Gravelly",
  Rasalgethi: "Informative",
  Laomedeia: "Upbeat",
  Achernar: "Soft",
  Alnilam: "Firm",
  Schedar: "Even",
  Gacrux: "Mature",
  Pulcherrima: "Forward",
  Achird: "Friendly",
  Zubenelgenubi: "Casual",
  Vindemiatrix: "Gentle",
  Sadachbia: "Lively",
  Sadaltager: "Knowledgeable",
  Sulafat: "Warm"
};

/** A bundled, one-time-generated sample. Playing it never uses a user's API key. */
export function geminiTtsVoicePreviewPath(voice: string) {
  return `/voice-previews/${voice.trim().toLowerCase()}.wav`;
}

export const DEFAULT_COACH_SKILLS = `# Coach Skills

## 目的
- ビジネスではなく日常会話を強化したい。

## 性格・口調
- かしこまった話し方ではなく、フランクに話す。
- スラングや気の利いた言い回しをよく使う。

## 添削方針
- 通じるけどネイティブは使わない表現も、「ネイティブではこうだよ」と細かく指摘する。

## 解説の言語
- 解説部分だけは英語だけでなく日本語も併記する。`;

export interface AppSettings {
  model: string;
  apiKeyMode: "persistent" | "session";
  hasApiKey: boolean;
  englishLevel: EnglishLevel;
  coachSkills: string;
  theme: ThemeMode;
  voiceMode: VoiceMode;
  voiceGender: VoiceGender;
  voiceRate: number;
  speechOutputProvider: SpeechOutputProvider;
  geminiTtsModel: string;
  geminiTtsVoice: string;
  liveCoachVoice: (typeof GEMINI_TTS_VOICES)[number];
  liveAccent: keyof typeof LIVE_ACCENTS;
  soundEffectsEnabled: boolean;
  dailyNewsNotificationsEnabled: boolean;
  onboardingDone: boolean;
  consentVersion: number;
  consentAt?: string;
  analysisConsentDone: boolean;
  lastOpenedChatId?: string;
  persistentStorageGranted?: boolean;
}

export interface Chat {
  id: string;
  title: string;
  origin: ConversationOrigin;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  newsContext?: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  role: MessageRole;
  text: string;
  inputSource: MessageInputSource;
  usedQuickAssist: boolean;
  sources?: LlmSource[];
  createdAt: number;
}

export interface VocabCard {
  id: string;
  expression: string;
  meaning: string;
  source: VocabSource;
  chatId?: string;
  favorite: boolean;
  usageCount: number;
  reviewed: boolean;
  createdAt: number;
}

export interface LearningNote {
  id: string;
  chatId?: string;
  sourceMessage: string;
  coachNotes: string;
  betterOptions: string;
  japaneseNote: string;
  reviewed: boolean;
  createdAt: number;
}

export interface DailyStat {
  epochDay: number;
  turns: number;
  assistUses: number;
  notesSaved: number;
  reviewsDone: number;
}

export interface AnalysisPoint {
  title: string;
  evidence?: string[];
  comment: string;
}

export interface RecurringPattern {
  category: "grammar" | "naturalness" | "vocabulary" | "conversation";
  title: string;
  occurrences: number;
  examples: Array<{ original: string; suggestion: string; explanationJa: string }>;
  nextAction: string;
}

export interface ConversationAnalysisResult {
  summary: string;
  estimatedCefr: EnglishLevel | "判定保留";
  cefrRationale: string;
  strengths: AnalysisPoint[];
  recurringPatterns: RecurringPattern[];
  improvements: AnalysisPoint[];
  nextFocus: string[];
  levelUpPlan: string[];
  practicePrompts: string[];
}

export interface ConversationAnalysis {
  id: string;
  createdAt: number;
  periodStart: number;
  periodEnd: number;
  userMessageCount: number;
  provider: "Gemini";
  model: string;
  result: ConversationAnalysisResult;
}

export interface LlmSource {
  title: string;
  url: string;
}

export interface CoachReply {
  reply: string;
  coachNote?: string;
  japaneseExplanation?: string;
  betterOptions: string[];
  vocabulary: Array<{ expression: string; meaning: string }>;
  sources: LlmSource[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  model: GEMINI_MODELS[0].id,
  apiKeyMode: "persistent",
  hasApiKey: false,
  englishLevel: "A1",
  coachSkills: DEFAULT_COACH_SKILLS,
  theme: "dark",
  voiceMode: "manual",
  voiceGender: "female",
  voiceRate: 1,
  speechOutputProvider: "device",
  geminiTtsModel: GEMINI_TTS_MODELS[0].id,
  geminiTtsVoice: "Kore",
  liveCoachVoice: "Zephyr",
  liveAccent: "en-US",
  soundEffectsEnabled: true,
  dailyNewsNotificationsEnabled: false,
  onboardingDone: false,
  consentVersion: 0,
  analysisConsentDone: false
};
