import type { Item, Message } from "@/app/_shared/api/types";
import { josa } from "@/app/_shared/ui";
import {
  NO_OTHER_HOUSE_TITLE,
  OTHER_HOUSES_LABEL,
  OTHER_HOUSES_TITLE,
  REASON_SHORT,
  REASON_WORDS,
} from "./copy";

export type Alternative = { message: Message; item: Item | undefined; name: string };

export type GoneCard = {
  title: string;
  sub: string | undefined;
  suggested: Item | undefined;
  showLabel: string | null;
  closedLabel: string;
};

const WAIT_TITLE = "자리가 나면\n여기서 알려 드릴게요";
const WAIT_SUB = "이 화면을 켜 두시면 돼요";

export function describeGoneCard(input: {
  goneName: string;
  reason: string | undefined;
  alternative: Alternative;
  dismissed: boolean;
  othersOpen: boolean;
}): GoneCard {
  const { goneName, reason, alternative, dismissed, othersOpen } = input;
  const reasonWord = reason ? REASON_WORDS[reason] : undefined;
  const reasonSentence = reasonWord ? `${josa(goneName, "이", "가")} ${reasonWord}.` : undefined;
  const shortReason = reason ? REASON_SHORT[reason] : undefined;
  const closedLabel = shortReason ? `${goneName} ${shortReason}` : `${goneName} 닫힘`;
  const suggested = alternative.item;
  const showLabel = suggested ? `${alternative.name} 보기` : othersOpen ? OTHER_HOUSES_LABEL : null;
  const askTitle = suggested
    ? alternative.message.text
    : othersOpen
      ? OTHER_HOUSES_TITLE
      : NO_OTHER_HOUSE_TITLE;
  return dismissed
    ? { title: WAIT_TITLE, sub: WAIT_SUB, suggested: undefined, showLabel, closedLabel }
    : { title: askTitle, sub: reasonSentence, suggested, showLabel, closedLabel };
}
