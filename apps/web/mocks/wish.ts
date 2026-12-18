const KIND_PATTERNS: Record<string, { label: string; kind: string; pattern: string }> = {
  korean: { label: "한식", kind: "korean", pattern: "한식|찌개|국밥|밥집|백반" },
  noodle: { label: "국수", kind: "noodle", pattern: "국수|라면|우동|면 요리" },
  snack: { label: "분식", kind: "snack", pattern: "분식|떡볶이|순대|튀김|김밥" },
  cafe: { label: "카페", kind: "cafe", pattern: "카페|커피|케이크" },
};

const TAG_PATTERNS: [string, RegExp][] = [
  ["따뜻한 국물", /국물|뜨끈|뜨거운|따뜻한 (거|것|음식)/],
  ["해장", /해장|술 ?(을 |을)?(마시고(?! ?싶)|마셨|먹었|먹고(?! ?싶)|깨)|속 ?풀/],
  ["든든한 식사", /든든|배고|배가 고/],
  ["가벼운 식사", /가벼|가볍/],
  ["간단한 야식", /야식|간단/],
  ["매콤한 음식", /매콤|매운|맵/],
  ["디저트", /디저트|달달|달콤|케이크/],
  ["조용한 자리", /조용|이야기|얘기/],
  ["따뜻한 음료", /따뜻한 (차|음료|커피)|차 한/],
];

const REFUSAL = "(?:별로|말고|빼|싫|안 먹|안 땡|아니|그만)";

const ALLOWANCE = "(?:괜찮|좋아|좋죠|상관없)";
const IRRELEVANT = "(?:상관없|필요 ?없|안 따져)";
const RESTART = /다시 처음|처음부터|처음으로|초기화/;

export type Wish = {
  restart: boolean;
  allowedKinds: string[];
  droppedTags: string[];
  rejectedKinds: string[];
  wantedKinds: string[];
  preferredTags: string[];
  asksMenu: boolean;
  anything: boolean;
};

export function readWish(text: string): Wish {
  const rejectedKinds: string[] = [];
  const allowedKinds: string[] = [];
  const wantedKinds: string[] = [];
  for (const { kind, pattern } of Object.values(KIND_PATTERNS)) {
    if (new RegExp(`(?:${pattern})[^,.]{0,6}?${REFUSAL}`).test(text)) rejectedKinds.push(kind);
    else if (new RegExp(`(?:${pattern})[^,.]{0,4}?${ALLOWANCE}`).test(text))
      allowedKinds.push(kind);
    else if (new RegExp(pattern).test(text)) wantedKinds.push(kind);
  }
  const droppedTags = TAG_PATTERNS.filter(([, pattern]) =>
    new RegExp(`(?:${pattern.source})[^,.]{0,6}?${IRRELEVANT}`).test(text),
  ).map(([tag]) => tag);
  return {
    restart: RESTART.test(text),
    allowedKinds,
    droppedTags,
    rejectedKinds,
    wantedKinds,
    preferredTags: TAG_PATTERNS.filter(
      ([tag, pattern]) => pattern.test(text) && !droppedTags.includes(tag),
    ).map(([tag]) => tag),
    asksMenu: /메뉴|가격|얼마|팔아|파나/.test(text),
    anything: /아무거나|다 괜찮|상관없|추천|출출|밥/.test(text),
  };
}

export function isUnderstood(wish: Wish): boolean {
  return (
    wish.restart ||
    wish.allowedKinds.length > 0 ||
    wish.droppedTags.length > 0 ||
    wish.rejectedKinds.length > 0 ||
    wish.wantedKinds.length > 0 ||
    wish.preferredTags.length > 0 ||
    wish.asksMenu ||
    wish.anything
  );
}
