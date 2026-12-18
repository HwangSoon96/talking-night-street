export const START_OVER_LABEL = "처음으로 돌아가기";

const START_OVER_REQUEST = "night-street.start-over";

export const isInsideShow = () => window.parent !== window;

export function askShowToStartOver(): void {
  window.parent.postMessage(START_OVER_REQUEST, window.location.origin);
}

export function isStartOverRequest(event: MessageEvent): boolean {
  return event.origin === window.location.origin && event.data === START_OVER_REQUEST;
}
