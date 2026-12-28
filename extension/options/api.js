// Default settings
const isMac = navigator.userAgent.toLowerCase().includes("mac");
const DEFAULT_SETTINGS = {
  active: true,
  enableNudge: true,
  enableQuickActions: true,
  enableSelectionTranslate: true,
  keyUp: "w",
  keyDown: "s",
  keyLeft: "a",
  keyRight: "d",
  keyCopy: "c",
  keySpeak1: "1",
  keySpeak2: "2",
  keySpeak3: "3",
  keySpeak4: "4",
  keyToggleActive: "q",
  fontFamily: "system",
  fontSize: "medium",
  theme: "light",
  toggleActiveModifier: "alt",
  strokeModifier: "alt",
  strokeSpeed: "1",
  memoryMode: "db",
  showDecompStroke: true,
  showPinyinInSentence: false,
  preferredLang: "vi",
  sentenceTargetLang: "vi",
  ttsVoice: "zh-CN-XiaoxiaoNeural",
  ttsRate: "1",
};

function normalizeTtsRate(value) {
  const parsed = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(parsed)) return 1;
  const clamped = Math.min(2, Math.max(0.5, parsed));
  return Math.round(clamped * 100) / 100;
}

function formatTtsRate(value) {
  return `${normalizeTtsRate(value).toFixed(2)}x`;
}

const keys = [
  "keyUp",
  "keyDown",
  "keyLeft",
  "keyRight",
  "keyCopy",
  "keySpeak1",
  "keySpeak2",
  "keySpeak3",
  "keySpeak4",
  "keyToggleActive",
];

const dropdowns = ["fontFamily", "fontSize", "strokeSpeed", "memoryMode", "ttsVoice"];
