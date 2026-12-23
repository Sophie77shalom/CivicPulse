export const READ_ALOUD_KEY = "civicpulse.readAloud";

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function isReadAloudEnabled(): boolean {
  try {
    return window.localStorage.getItem(READ_ALOUD_KEY) === "1";
  } catch {
    return false;
  }
}

export function setReadAloudPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(READ_ALOUD_KEY, enabled ? "1" : "0");
  } catch {
    /* private mode: preference simply does not persist */
  }
}

export function speakText(text: string): boolean {
  if (!speechSupported() || !text.trim()) return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = document.documentElement.lang || "en-US";
    utterance.rate = 0.95;
    utterance.pitch = 1;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}

export function autoSpeak(text: string): void {
  if (speechSupported() && isReadAloudEnabled()) speakText(text);
}
