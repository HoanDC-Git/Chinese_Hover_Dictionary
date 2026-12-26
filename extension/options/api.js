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
  sentenceTargetLang: "vi",
  ttsVoice: "zh-CN-XiaoxiaoNeural",
};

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
