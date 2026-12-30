const SAME_CUE_COOLDOWN_MS = 5000;
const GLOBAL_CUE_GAP_MS = 2500;
const PRIORITY = { coaching: 0, positioning: 1, critical: 2, safety: 3 };

let lastCueAt = Number.NEGATIVE_INFINITY;
let lastCueTimes = new Map();
let activeUtterance = null;
let activePriority = PRIORITY.coaching;
let positioningAlertActive = false;
let muted = false;

export const isVoiceMuted = () => muted;

export function setVoiceMuted(value) {
  muted = Boolean(value);
  if (muted && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function setPositioningAlertActive(active) {
  positioningAlertActive = Boolean(active);
}

export function cancelVoiceCues() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  activeUtterance = null;
  activePriority = PRIORITY.coaching;
  positioningAlertActive = false;
  lastCueAt = Number.NEGATIVE_INFINITY;
  lastCueTimes = new Map();
}

export function speakCue(message, { priority = "coaching" } = {}) {
  if (
    muted
    || !message
    || typeof window === "undefined"
    || !("speechSynthesis" in window)
    || typeof SpeechSynthesisUtterance === "undefined"
  ) return;
  if (positioningAlertActive && PRIORITY[priority] <= PRIORITY.coaching) return;

  const now = Date.now();
  const synthesis = window.speechSynthesis;
  const cuePriority = PRIORITY[priority] ?? PRIORITY.coaching;
  const urgent = cuePriority === PRIORITY.safety;
  const previousCueAt = lastCueTimes.get(message) ?? Number.NEGATIVE_INFINITY;
  if (now - previousCueAt < SAME_CUE_COOLDOWN_MS) return;
  // Safety cues never wait for the gap between cues.
  if (!urgent && now - lastCueAt < GLOBAL_CUE_GAP_MS) return;

  if (synthesis.speaking || synthesis.pending) {
    const mayInterrupt = cuePriority >= PRIORITY.critical && cuePriority > activePriority;
    if (!mayInterrupt) return;
    synthesis.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(message);
  activeUtterance = utterance;
  activePriority = cuePriority;
  utterance.onend = () => {
    if (activeUtterance === utterance) {
      activeUtterance = null;
      activePriority = PRIORITY.coaching;
    }
  };
  utterance.onerror = utterance.onend;
  synthesis.speak(utterance);
  lastCueAt = now;
  lastCueTimes.set(message, now);
}
