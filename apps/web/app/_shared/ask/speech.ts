export const SPEECH_PACE_MS = 50;

export function wordCount(text: string): number {
  return text.split(" ").length;
}

export function factsDelayWords(text: string, hasFacts: boolean): number {
  return wordCount(text) + (hasFacts ? 10 : 5);
}
