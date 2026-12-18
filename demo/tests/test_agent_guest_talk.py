import pytest

from agent.guest_talk import KIND_WORDS, KINDS, TAG_WORDS, closest_shop, matching_shops, read_wish
from core.samples import NIGHT


@pytest.mark.parametrize("text, query", [
    ("커피 마시고 싶어", "cafe"), ("떡볶이 먹고 싶어", "snack"), ("국밥 땡긴다", "korean"),
    ("밤골국수 열었어?", "noodle"), ("달밤한식당 갈래", "korean"), ("매콤한 거 먹고 싶어", "매콤한 음식"),
    ("달달한 거 있어?", "디저트"), ("뜨끈한 거", "따뜻한 국물"), ("배고파", "any"), ("아무거나 추천해 줘", "any"),
    ("국수 좋아해요", "noodle"),
])
def test_everyday_words_find_the_matching_kind_or_tag(text, query):
    assert read_wish(text).query == query


def test_t4_wish_remembers_the_soup_and_the_refused_kind():
    wish = read_wish("술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야")
    assert (wish.preferred, wish.rejected, wish.query) == ({"따뜻한 국물"}, {"snack"}, "따뜻한 국물")


@pytest.mark.parametrize("text", ["분식은 별로야", "분식집 말고", "골목분식점은 별로야", "떡볶이는 좀 싫어", "분식 안 먹을래"])
def test_a_refused_kind_is_excluded(text):
    wish = read_wish(text)
    assert wish.rejected == {"snack"} and wish.query == "any"


@pytest.mark.parametrize("text", ["매콤한 건 싫어", "매운 거 말고"])
def test_a_refused_taste_is_not_searched(text):
    wish = read_wish(text)
    assert not wish.preferred and wish.query == "any"


def test_refusing_one_kind_keeps_the_other_wanted():
    wish = read_wish("분식 말고 국수 먹고 싶어")
    assert wish.rejected == {"snack"} and wish.query == "noodle"


def test_allowing_a_kind_again_keeps_the_remaining_taste():
    wish = read_wish("분식도 괜찮아요", ["따뜻한 국물"], ["snack"])
    assert (wish.preferred, wish.rejected, wish.query) == ({"따뜻한 국물"}, set(), "따뜻한 국물")


def test_dropping_a_taste_keeps_the_refused_kind():
    wish = read_wish("따뜻한 국물은 상관없어요", ["따뜻한 국물"], ["snack"])
    assert (wish.preferred, wish.rejected, wish.query) == (set(), {"snack"}, "any")


def test_starting_over_forgets_everything():
    wish = read_wish("다시 처음부터 찾을게요", ["따뜻한 국물"], ["snack"])
    assert (wish.preferred, wish.rejected, wish.query) == (set(), set(), "any")


def test_asking_for_a_refused_kind_allows_it():
    assert not read_wish("떡볶이 먹고 싶어", [], ["snack"]).rejected


def test_noise_is_not_understood():
    assert not read_wish("ㅁㄴㅇㄹ").understood
    assert read_wish("커피").understood


@pytest.mark.parametrize("tag", sorted({tag for shop in NIGHT["shops"] for tag in shop["tags"]}))
def test_every_shop_tag_can_be_said_and_dropped(tag):
    assert tag in TAG_WORDS
    assert tag in read_wish(tag).preferred
    assert tag not in read_wish(f"{tag}은 상관없어요", [tag]).preferred


def test_every_shop_kind_has_words():
    assert set(KIND_WORDS) == set(KINDS.values()) == {shop["kind"] for shop in NIGHT["shops"]}


@pytest.mark.parametrize("text", ["김밥 가격은 얼마야?", "떡볶이 얼마예요?", "분식집 메뉴가 뭐야?"])
def test_A_03_asking_a_price_or_menu_keeps_the_refused_kind(text):
    wish = read_wish(text, ["따뜻한 국물"], ["snack"])
    assert (wish.preferred, wish.rejected, wish.query) == ({"따뜻한 국물"}, {"snack"}, "any")


@pytest.mark.parametrize("text", ["김밥 먹고 싶은데 얼마야?", "분식도 괜찮아요, 얼마예요?"])
def test_wanting_a_refused_kind_allows_it_even_with_a_price_question(text):
    assert not read_wish(text, [], ["snack"]).rejected


def test_asking_a_price_without_a_refusal_still_finds_the_kind():
    assert read_wish("김밥 가격은 얼마야?").query == "snack"


SHOPS = {s["id"]: s for s in NIGHT["shops"]}


def closest(text, open_ids, kind="any", preferred=()):
    return closest_shop(text, [SHOPS[sid] for sid in open_ids], kind, preferred, SHOPS)


@pytest.mark.parametrize("text", ["달밤", "달밤한식당 어때요", "달밤 한식당"])
def test_a_shop_name_points_to_that_shop(text):
    assert closest(text, "NCHS") == "H"


def test_without_the_wanted_kind_the_shop_sharing_most_tags_is_closest():
    assert closest("한식 먹고 싶어", "CNS", kind="korean") == "N"


def test_more_shared_tastes_are_closer():
    assert closest("든든한 국물", "NH", preferred=["따뜻한 국물", "든든한 식사"]) == "H"


def test_without_anything_in_common_the_first_shop_is_closest():
    assert closest("치킨", "NCHS") == "N"
    assert closest("치킨", "") is None


@pytest.mark.parametrize("text,expected", [
    ("골", "SN"), ("밤", "NCH"), ("골목", "S"), ("국", "N"), ("카", "C"), ("분", "S"), ("한", "H"),
    ("매콤", "S"), ("달밤 어때요", "H"), ("치", ""), ("ㅁㄴㅇㄹ", ""), ("이 골목 뭐 있어요", ""), (" ", ""),
])
def test_a_partial_word_keeps_only_the_shops_it_matches(text, expected):
    found = matching_shops(text, [SHOPS[sid] for sid in "NCHS"], SHOPS)
    assert [shop["id"] for shop in found] == list(expected)


def test_shops_named_equally_well_keep_the_one_the_word_starts():
    found = matching_shops("골", [SHOPS[sid] for sid in "NCHS"], SHOPS)
    assert closest_shop("골", found, "any", [], SHOPS) == "S"
