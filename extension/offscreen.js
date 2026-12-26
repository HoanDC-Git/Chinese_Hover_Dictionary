const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
// Microsoft requires a reasonably recent Edge version in this parameter.
const GEC_VERSION = "2-143.0.3650.75";
// Sec-MS-GEC v2 is "<CS64 checksum>-<SHA-256>" of Edge's copyright line
// followed by the Windows ticks + trusted client token (the old v1 input).
const EDGE_COPYRIGHT = "Copyright (C) Microsoft Corporation. All rights reserved.";

const SWAP_FIRST_WORD = { swappedWord: 0xEF0569FB, swappedSum: 0x76F50F34, swappedProduct: 0xC3EFEA97 };
const SWAP_SECOND_WORD = { swappedWord: 0xC31713DB, swappedSum: 0x1881CE3C, swappedProduct: 0x35BD1EC9 };
const MIX_FIRST_WORD = [0xCF98B111, 0x87085B9F, 0x12CEB96D, 0x257E1D83];
const MIX_SECOND_WORD = [0xA27416F5, 0xD38396FF, 0x7C932B89, 0xBFA49F69];

const OFFSCREEN_TTS_DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural";
const OFFSCREEN_TTS_VOICES = new Set([
  "zh-CN-XiaoxiaoNeural",
  "zh-CN-XiaoyiNeural",
  "zh-CN-YunxiNeural",
  "zh-CN-YunyangNeural",
  "zh-CN-YunjianNeural",
  "zh-CN-YunxiaNeural",
]);
const OFFSCREEN_TTS_TIMEOUT_MS = 10000;
const OFFSCREEN_TTS_DEFAULT_RATE = 1;
const OFFSCREEN_TTS_MIN_RATE = 0.5;
const OFFSCREEN_TTS_MAX_RATE = 2;

function normalizeOffscreenTtsVoice(voice) {
  return OFFSCREEN_TTS_VOICES.has(voice)
    ? voice
    : OFFSCREEN_TTS_DEFAULT_VOICE;
}

function normalizeOffscreenTtsRate(rate) {
  const parsed = typeof rate === "number" ? rate : parseFloat(rate);
  if (!Number.isFinite(parsed)) return OFFSCREEN_TTS_DEFAULT_RATE;
  const clamped = Math.min(OFFSCREEN_TTS_MAX_RATE, Math.max(OFFSCREEN_TTS_MIN_RATE, parsed));
  return Math.round(clamped * 100) / 100;
}

function formatOffscreenEdgeRate(rate) {
  const percent = Math.round((normalizeOffscreenTtsRate(rate) - 1) * 100);
  return `${percent >= 0 ? "+" : ""}${percent}%`;
}

let currentWs = null;
let currentAudio = null;

function swapHalves(value) {
  return ((value << 16) | (value >>> 16)) >>> 0;
}

function swapTerm(word, key, multipliers) {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), multipliers.swappedWord);
  const product = Math.imul(swapHalves(sum), multipliers.swappedSum) >>> 0;
  return (Math.imul(swapHalves(product), multipliers.swappedProduct) + product) >>> 0;
}

function swapAndMultiply(value, multipliers) {
  for (const multiplier of multipliers) {
    value = Math.imul(swapHalves(value), multiplier) >>> 0;
  }
  return value;
}

function cs64(message, digest) {
  const digestView = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const firstKey = (digestView.getUint32(0, true) | 1) >>> 0;
  const secondKey = (digestView.getUint32(4, true) | 1) >>> 0;

  // The message is read as little-endian 32-bit word pairs, zero-padded to a whole pair.
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const words = new DataView(padded.buffer);

  let swapSum = 0;
  let lastSwap = 0;
  let mix = 0;
  let mixSum = 0;

  for (let offset = 0; offset < padded.length; offset += 8) {
    const firstWord = words.getUint32(offset, true);
    const secondWord = words.getUint32(offset + 4, true);

    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST_WORD);
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND_WORD);
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0;

    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST_WORD);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND_WORD);
    mixSum = (mixSum + mix) >>> 0;
  }

  const checksum = new Uint8Array(8);
  const checksumView = new DataView(checksum.buffer);
  checksumView.setUint32(0, lastSwap ^ mix, true);
  checksumView.setUint32(4, swapSum ^ mixSum, true);
  return checksum;
}

function toUpperHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// Function to generate the Sec-MS-GEC v2 token required by the Edge TTS endpoint
async function generateSecMsGec() {
  const unixTime = BigInt(Math.floor(Date.now() / 1000));
  const ticks = (unixTime + 11644473600n) * 10000000n;
  const roundedTicks = ticks - (ticks % 3000000000n);
  const message = new TextEncoder().encode(`${EDGE_COPYRIGHT}${roundedTicks}${TRUSTED_CLIENT_TOKEN}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", message));
  return `${toUpperHex(cs64(message, digest))}-${toUpperHex(digest)}`;
}

// Helper to generate a random 32-character hex ID
function generateHexId() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Warm up the browser AudioContext immediately upon offscreen document load
// This wakes up the OS audio device/output so subsequent playbacks have no delay/cut-offs
function warmUpAudio() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0; // Silent oscillator
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(0);
    osc.stop(0.1); // Play silence for 0.1 seconds
    console.log("AudioContext warmed up successfully.");
  } catch (e) {
    console.warn("Failed to warm up AudioContext:", e);
  }
}

// Warm up audio context on load
warmUpAudio();

// Perform WebSocket synthesis from Edge TTS API
async function connectAndSpeak(text, voice, rate) {
  const voiceName = normalizeOffscreenTtsVoice(voice);
  const rateValue = formatOffscreenEdgeRate(rate);
  const gec = await generateSecMsGec();
  const connId = generateHexId();
  
  const wsUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&ConnectionId=${connId}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${GEC_VERSION}`;
  
  return new Promise((resolve, reject) => {
    console.log("Connecting to Edge TTS WebSocket via offscreen document...");
    const ws = new WebSocket(wsUrl);
    currentWs = ws;
    ws.binaryType = "arraybuffer";
    
    let audioChunks = [];
    let isFinished = false;
    
    ws.onopen = () => {
      if (currentWs !== ws) {
        ws.close();
        return;
      }
      
      console.log("WebSocket connected. Sending speech config...");
      const configPayload = 
        "Content-Type:application/json; charset=utf-8\r\n" +
        "Path:speech.config\r\n\r\n" +
        JSON.stringify({
          context: {
            synthesis: {
              audio: {
                metadataoptions: {
                  sentenceBoundaryEnabled: "false",
                  wordBoundaryEnabled: "true"
                },
                outputFormat: "audio-24khz-48kbitrate-mono-mp3"
              }
            }
          }
        });
      ws.send(configPayload);
      
      console.log("Sending SSML payload for text:", text, "voice:", voiceName, "rate:", rateValue);
      const requestId = generateHexId();
      // Valid SSML for Edge Read Aloud endpoint (only speak, voice, and prosody tags are supported)
      const ssml = 
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>` +
          `<voice name='${voiceName}'>` +
            `<prosody pitch='+0Hz' rate='${rateValue}' volume='+0%'>${text}</prosody>` +
          `</voice>` +
        `</speak>`;
      
      const ssmlPayload = 
        `X-RequestId:${requestId}\r\n` +
        `Content-Type:application/ssml+xml\r\n` +
        `X-Microsoft-OutputFormat:audio-24khz-48kbitrate-mono-mp3\r\n` +
        `Path:ssml\r\n\r\n` +
        ssml;
        
      ws.send(ssmlPayload);
    };
    
    const utf8Decoder = new TextDecoder("utf-8");
    
    ws.onmessage = (event) => {
      if (currentWs !== ws) {
        ws.close();
        return;
      }
      
      if (typeof event.data === "string") {
        if (event.data.includes("Path:turn.end")) {
          console.log("Edge TTS: turn.end received. Audio chunks count:", audioChunks.length);
          isFinished = true;
          ws.close();
          if (currentWs === ws) {
            currentWs = null;
          }
          if (audioChunks.length === 0) {
            reject(new Error("No audio chunks received from Edge TTS"));
          } else {
            resolve(audioChunks);
          }
        }
      } else if (event.data instanceof ArrayBuffer) {
        const dataView = new DataView(event.data);
        const headerLength = dataView.getUint16(0, false);
        const headerBuffer = new Uint8Array(event.data, 2, headerLength);
        const header = utf8Decoder.decode(headerBuffer);
        
        if (header.includes("Path:audio")) {
          const audioData = new Uint8Array(event.data, 2 + headerLength);
          audioChunks.push(audioData);
        }
      }
    };
    
    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      if (currentWs === ws) {
        currentWs = null;
      }
      reject(new Error("WebSocket connection error. Server might have blocked it (403) or network is offline."));
    };
    
    ws.onclose = (event) => {
      console.log(`WebSocket closed with code: ${event.code}, wasClean: ${event.wasClean}`);
      const wasAborted = (currentWs !== ws);
      if (currentWs === ws) {
        currentWs = null;
      }
      if (!isFinished) {
        if (wasAborted) {
          reject(new Error("Aborted"));
        } else if (audioChunks.length > 0) {
          resolve(audioChunks);
        } else {
          reject(new Error(`WebSocket closed unexpectedly with code ${event.code}`));
        }
      }
    };
  });
}

// Fallback to native browser TTS
async function speakNativeFallback(text, rate) {
  return new Promise((resolve, reject) => {
    if (!window.speechSynthesis) {
      return reject(new Error("Native speech synthesis not supported by this browser."));
    }
    
    window.speechSynthesis.cancel(); // Stop any currently playing native audio
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.rate = normalizeOffscreenTtsRate(rate);
    
    // Try to find a Chinese voice
    const voices = window.speechSynthesis.getVoices();
    const zhVoice = voices.find(v => v.lang.startsWith("zh-"));
    if (zhVoice) {
      utterance.voice = zhVoice;
    }
    
    utterance.onend = resolve;
    utterance.onerror = resolve;
    
    if (currentAudioResolve) {
      currentAudioResolve();
    }
    currentAudioResolve = resolve;
    
    utterance.onstart = () => {
      chrome.runtime.sendMessage({ action: "audio_started" });
    };
    
    window.speechSynthesis.speak(utterance);
  });
}

let preloadedAudioBlobUrl = null;
let preloadedText = null;
let preloadedVoice = null;
let preloadedRate = null;
let currentAudioResolve = null;

async function requestEdgeAudio(text, voice, rate) {
  let timeoutId = null;
  try {
    return await Promise.race([
      connectAndSpeak(text, voice, rate),
      new Promise((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error("Edge_TTS_Timeout")),
          OFFSCREEN_TTS_TIMEOUT_MS
        );
      })
    ]);
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

async function synthesizeEdgeAudio(text, requestedVoice, requestedRate) {
  const voice = normalizeOffscreenTtsVoice(requestedVoice);
  const rate = normalizeOffscreenTtsRate(requestedRate);
  try {
    return await requestEdgeAudio(text, voice, rate);
  } catch (err) {
    if (err && err.message === "Aborted") throw err;
    if (voice === OFFSCREEN_TTS_DEFAULT_VOICE) throw err;
    console.warn(
      `Edge TTS voice ${voice} failed; falling back to ${OFFSCREEN_TTS_DEFAULT_VOICE}. Error:`,
      err && err.message ? err.message : err
    );
    return await requestEdgeAudio(text, OFFSCREEN_TTS_DEFAULT_VOICE, rate);
  }
}

async function preloadText(text, voice, rate) {
  const normalizedVoice = normalizeOffscreenTtsVoice(voice);
  const normalizedRate = normalizeOffscreenTtsRate(rate);
  if (
    text === preloadedText &&
    normalizedVoice === preloadedVoice &&
    normalizedRate === preloadedRate
  ) {
    return;
  }
  try {
    const audioChunks = await synthesizeEdgeAudio(text, normalizedVoice, normalizedRate);
    const blob = new Blob(audioChunks, { type: "audio/mpeg" });
    if (preloadedAudioBlobUrl) URL.revokeObjectURL(preloadedAudioBlobUrl);
    preloadedAudioBlobUrl = URL.createObjectURL(blob);
    preloadedText = text;
    preloadedVoice = normalizedVoice;
    preloadedRate = normalizedRate;
    console.log("Preloaded TTS for:", text, "voice:", normalizedVoice, "rate:", normalizedRate);
  } catch (e) {
    console.warn("Preload failed", e);
  }
}

// Function to synthesize and play text
async function playText(text, voice, rate) {
  const normalizedVoice = normalizeOffscreenTtsVoice(voice);
  const normalizedRate = normalizeOffscreenTtsRate(rate);
  console.log("playText called with:", text, "voice:", normalizedVoice, "rate:", normalizedRate);
  
  if (
    text === preloadedText &&
    normalizedVoice === preloadedVoice &&
    normalizedRate === preloadedRate &&
    preloadedAudioBlobUrl
  ) {
    console.log("Playing preloaded audio...");
    if (currentAudio) {
      try { currentAudio.pause(); } catch (e) {}
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    
    if (currentAudioResolve) {
      currentAudioResolve();
      currentAudioResolve = null;
    }
    
    currentAudio = new Audio(preloadedAudioBlobUrl);
    await currentAudio.play();
    chrome.runtime.sendMessage({ action: "audio_started" });
    await new Promise(resolve => {
      currentAudioResolve = resolve;
      currentAudio.onended = () => {
        if (currentAudioResolve === resolve) {
          currentAudioResolve();
          currentAudioResolve = null;
        }
      };
      currentAudio.onerror = currentAudio.onended;
    });
    return;
  }
  
  // Cancel previous WebSocket if any
  if (currentWs) {
    try {
      console.log("Cancelling previous WebSocket connection...");
      currentWs.close();
    } catch (e) {}
    currentWs = null;
  }
  
  // Cancel previous audio if playing
  if (currentAudio) {
    try {
      console.log("Pausing previous audio playback...");
      currentAudio.pause();
    } catch (e) {}
    currentAudio = null;
  }
  
  if (currentAudioResolve) {
    currentAudioResolve();
    currentAudioResolve = null;
  }
  
  // Also cancel native speech if any
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }

  try {
    const audioChunks = await synthesizeEdgeAudio(text, normalizedVoice, normalizedRate);

    console.log("Successfully gathered audio chunks. Assembling Blob...");
    
    const blob = new Blob(audioChunks, { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    
    currentAudio = new Audio(url);
    console.log("Playing audio...");
    await currentAudio.play();
    console.log("Audio started playing successfully.");
    chrome.runtime.sendMessage({ action: "audio_started" });
    
    await new Promise(resolve => {
      currentAudioResolve = resolve;
      currentAudio.onended = () => {
        if (currentAudioResolve === resolve) {
          currentAudioResolve();
          currentAudioResolve = null;
        }
      };
      currentAudio.onerror = currentAudio.onended;
    });
  } catch (err) {
    if (err && err.message === "Aborted") {
      console.log("Speech request aborted due to a new incoming request.");
      return;
    }
    console.warn("Edge TTS failed or timed out. Falling back to native TTS. Error:", err.message);
    await speakNativeFallback(text, normalizedRate);
  }
}

// Listen for play messages from background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Offscreen received message:", message);
  if (message.action === "speak_offscreen") {
    playText(message.text, message.voice, message.rate)
      .then(() => {
        console.log("Speech finished playing, sending success response...");
        sendResponse({ success: true });
      })
      .catch(err => {
        console.error("Speech failed, sending error response:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true; // Keeps the message channel open for async response
  }
  
  if (message.action === "preloadTTS_offscreen") {
    preloadText(message.text, message.voice, message.rate);
    sendResponse({ success: true });
    return false;
  }
  
  if (message.action === "pause_audio_offscreen") {
    if (currentAudio && !currentAudio.paused) currentAudio.pause();
    if (window.speechSynthesis) window.speechSynthesis.pause();
    sendResponse({ success: true });
    return false;
  }
  
  if (message.action === "resume_audio_offscreen") {
    if (currentAudio && currentAudio.paused) currentAudio.play();
    if (window.speechSynthesis) window.speechSynthesis.resume();
    sendResponse({ success: true });
    return false;
  }
  
  if (message.action === "seek_audio_offscreen") {
    if (currentAudio) {
      currentAudio.currentTime = Math.max(0, currentAudio.currentTime + message.seconds);
    }
    sendResponse({ success: true });
    return false;
  }
  
  if (message.action === "stop_audio_offscreen") {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    
    if (currentAudio && !currentAudio.paused) {
      const fadeOut = setInterval(() => {
        if (!currentAudio) {
          clearInterval(fadeOut);
          return;
        }
        if (currentAudio.volume > 0.1) {
          currentAudio.volume -= 0.1;
        } else {
          clearInterval(fadeOut);
          currentAudio.pause();
          currentAudio.volume = 1.0;
        }
      }, 50);
    } else if (currentAudio) {
      currentAudio.pause();
    }
    sendResponse({ success: true });
    return false;
  }
});
