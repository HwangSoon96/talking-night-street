import re
from dataclasses import dataclass

KINDS = {"분식": "snack", "한식": "korean", "국수": "noodle", "카페": "cafe"}
KIND_WORDS = {
    "snack": "분식|떡볶이|순대|튀김|김밥",
    "korean": "한식|찌개|국밥|밥집|백반",
    "noodle": "국수|라면|우동",
    "cafe": "카페|커피|케이크",
}
TAG_WORDS = {
    "따뜻한 국물": r"국물|뜨끈|뜨거운|따뜻한\s*(?:거|것|음식)",
    "해장": r"해장|속\s*풀",
    "든든한 식사": "든든",
    "가벼운 식사": "가벼운|가볍게",
    "간단한 야식": "야식|간단",
    "매콤한 음식": "매콤|매운",
    "디저트": "디저트|달달|달콤|케이크",
    "조용한 자리": "조용",
    "따뜻한 음료": r"따뜻한\s*(?:차|음료|커피)",
}
ENDING = r"(?:집|점|당)?\s*(?:한|은|는)?\s*(?:음식|거|것|건|자리|식사)?\s*(?:은|는|이|가|을|를|도)?\s*(?:좀|너무|진짜|정말|오늘은)?\s*"
TURNED_DOWN = r"(?:별로|싫|빼|말고|제외|안\s*(?:먹|땡|당))"
ALLOWED = r"(?:괜찮|좋아|좋죠|상관\s*없)"
NOT_NEEDED = r"(?:상관\s*없|필요\s*없|안\s*따져)"
ASKS_FACTS = "메뉴|가격|얼마|원짜리"
WANTS = r"싶|땡기|땡긴|당기|당긴|갈래|먹을래|먹자|주세요"
RESTART = r"다시\s*처음|처음부터|처음으로|초기화"
PLACE_WORDS = {"골목", "가게", "식당"}


def named_length(text, shop):
    plain = re.sub(r"\s+", "", text)
    if not plain:
        return 0
    if shop["name"] in plain:
        return len(shop["name"])
    label = next(word for word, kind in KINDS.items() if kind == shop["kind"])
    starts_a_tag = any(tag.replace(" ", "").startswith(plain) for tag in shop["tags"])
    if plain in shop["name"] or plain in label or starts_a_tag:
        return len(plain)
    words = [w for w in re.split(r"[\s,.?!]+", text) if len(w) >= 2 and w not in PLACE_WORDS]
    return max((len(w) for w in words if w in shop["name"]), default=0)


def matching_shops(text, items, shops):
    plain = re.sub(r"\s+", "", text)
    found = [item for item in items if named_length(text, shops[item["id"]])]
    return sorted(found, key=lambda item: not item["name"].startswith(plain))


def closest_shop(text, items, kind, preferred, shops):
    wanted = set(preferred).union(*(s["tags"] for s in shops.values()
                                    if s["kind"] == kind or named_length(text, s)))

    def closeness(item):
        shop = shops[item["id"]]
        named = named_length(text, shop)
        return named, 0 if named else len(wanted.intersection(shop["tags"]))

    return max(items, key=closeness)["id"] if items else None


def followed_by(words, answer, text):
    return re.search(f"(?:{words}){ENDING}{answer}", text) is not None


@dataclass(frozen=True)
class Wish:
    preferred: frozenset
    rejected: frozenset
    query: str
    understood: bool


def read_wish(text, preferred=(), rejected=()):
    restart = re.search(RESTART, text) is not None
    tags = set() if restart else set(preferred)
    refused = set() if restart else set(rejected)
    only_asking = re.search(ASKS_FACTS, text) and not re.search(WANTS, text)
    wanted, allowed, spoken, dropped = None, False, [], False
    for kind, words in KIND_WORDS.items():
        if followed_by(words, TURNED_DOWN, text):
            refused.add(kind)
        elif re.search(words, text):
            if kind in refused and followed_by(words, ALLOWED, text):
                allowed = True
            elif kind in refused and only_asking:
                continue
            else:
                wanted = kind
            refused.discard(kind)
    for tag, words in TAG_WORDS.items():
        if followed_by(words, f"(?:{TURNED_DOWN}|{NOT_NEEDED})", text):
            tags.discard(tag)
            dropped = True
        elif re.search(words, text):
            tags.add(tag)
            spoken.append(tag)
    remaining = sorted(tags) if allowed or dropped else []
    query = wanted or next(iter(sorted(spoken) or remaining), "any")
    return Wish(frozenset(tags), frozenset(refused), query,
                bool(restart or wanted or allowed or spoken or dropped or refused - set(rejected)))
