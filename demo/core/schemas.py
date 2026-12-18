"""PRD 7.1 wire types. JSON uses 'from', Python uses from_code."""
from datetime import date
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import (
    AwareDatetime, BaseModel, ConfigDict, Field, NonNegativeInt, PositiveInt,
    model_validator,
)
from core.ports import Role

T = TypeVar("T")
Phase = Literal["collecting", "confirmed", "operating", "finished"]
State = Literal["unknown", "open", "full", "soldout", "closed", "cancelled"]
Clock = Annotated[str, Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]
Id = Annotated[str, Field(min_length=1)]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Envelope(Model, Generic[T]):
    epoch: PositiveInt
    version: PositiveInt
    now: AwareDatetime
    data: T


class Error(Model):
    code: str
    message: str


class Write(Model):
    request_id: Id
    epoch: PositiveInt


class Join(Model):
    invite: Id
    role: Literal["guest", "office", "owner"]
    shop_id: Id | None = None


class Joined(Model):
    space: Id
    role_token: Id
    role: Role
    shop_id: str | None


class Invites(Model):
    owner_invites: dict[str, Id]
    office_invite: Id


class Reset(Invites):
    epoch: PositiveInt
    phase: Phase
    guest_invite: Id


class Space(Invites):
    space: Id
    host_token: Id
    guest_invite: Id
    night: date
    phase: Phase


class Step(Write):
    step: Literal["settle", "open", "finish", "rain", "stop", "crowd", "wait"]


class Progress(Model):
    phase: Phase
    confirmed_ids: list[str]
    stopped: bool
    rainy: bool
    crowd_level: str


class Cost(Model):
    close: Clock
    staff: NonNegativeInt
    wage: NonNegativeInt
    premium_bp: NonNegativeInt
    food_bp: int = Field(ge=0, lt=10000)
    ticket: PositiveInt | None


class Pledge(Model):
    need: PositiveInt
    last_order: Clock
    cost: Cost
    perk: str | None = None
    expected_version: PositiveInt


class Save(Pledge, Write):
    pass


class Rest(Write):
    expected_version: PositiveInt


class Rested(Model):
    resting: bool


class Estimate(Model):
    eligible: bool
    count: NonNegativeInt
    reason: str | None
    target: NonNegativeInt
    teams: NonNegativeInt | None
    saved: bool


class Store(Model):
    id: Id
    name: str


class Listing(Store):
    kind: str
    dalbit_voucher: bool
    perk: str | None
    last_order: Clock


class Shop(Listing):
    tags: list[str]
    need: PositiveInt
    state: State
    no_show_count: NonNegativeInt


class Snapshot(Progress):
    night: date
    expected_count: NonNegativeInt | None = None
    pledged_ids: list[str]
    shops: list[Shop]
    guide_codes: list[str]
    arrival_codes: dict[str, str]


class Candidate(Model):
    ratio: float | None
    event: bool
    as_of: date
    mode: str
    source: str | None = None


class SalesRange(Model):
    low: NonNegativeInt
    high: NonNegativeInt

    @model_validator(mode="after")
    def ordered(self):
        if self.high < self.low:
            raise ValueError("high must be >= low")
        return self


class History(SalesRange):
    shop: Id
    night: date
    target: NonNegativeInt


class LastNight(Model):
    night: date
    turned_away: NonNegativeInt
    unmet: NonNegativeInt


class Owner(Model):
    shop: Shop
    night: date
    candidate_nights: list[date]
    cost: Cost
    candidate: Candidate
    pledge: Pledge | None
    resting: bool = False
    phase: Phase
    briefing: str
    history: list[History]
    last_night: LastNight | None = None
    opening: Literal["turned_away", "all_served", "short_twice", "no_record"] = "no_record"
    confirmed_ids: list[str]
    rainy: bool
    stopped: bool


class Change(Write):
    state: State
    expected_version: PositiveInt


class Changed(Model):
    shop_id: Id
    state: State
    changed_at: AwareDatetime


class Item(Listing):
    confirmed_at: Clock
    margin_min: int


class Search(Write):
    from_code: str = Field(alias="from")
    kind: str


class Guide(Model):
    status: str
    from_code: str = Field(alias="from")
    kind: str
    walk_min: NonNegativeInt
    crowd: str
    items: list[Item]


class Results(Guide):
    result: Literal["found", "unmet", "unknown", "blocked"]
    reasons: list[str]
    counted: bool


class Chat(Write):
    text: str = Field(min_length=1, max_length=300)


class Content(Model):
    text: str
    facts: list[str]
    actions: list[str]


class Section(Model):
    title: str
    lines: list[str]


class Reply(Content):
    extracted_intent: dict
    guide_items: list[Item] | None = None
    focus_id: Id | None = None
    suggestions: list[str] | None = None
    sections: list[Section] | None = None
    fallback: bool


class Message(Content):
    message_id: Id
    seq: PositiveInt


class Messages(Model):
    items: list[Message]
    next_seq: NonNegativeInt


class Respond(Write):
    message_id: Id
    action: Id


class Answer(Content):
    status: str
    guide: Guide | None = None
    fallback: bool = False


class Link(Write):
    step: Literal["select", "route", "arrive"]
    from_code: str = Field(alias="from")
    to_shop: Id


class Linked(Model):
    counted: bool
    attributed_from: str | None
    to_shop: Id
    map_url: str | None


class Sales(Write, SalesRange):
    pass


class Outcome(Model):
    outcome: Literal["below", "above", "uncertain"]


class Turn(Write):
    delta: Literal[-1, 1]


class Total(Model):
    total: NonNegativeInt


class Crowd(Model):
    crowd_level: str
    subway_ratio: float | None
    as_of: AwareDatetime


class Metrics(Model):
    routes: NonNegativeInt
    arrivals: NonNegativeInt


class ShopSummary(Metrics):
    shop_id: Id


class FinishedNight(Model):
    epoch: PositiveInt
    night: date


class ReportArchive(Model):
    items: list[FinishedNight]


class OpenSpan(Model):
    from_at: AwareDatetime = Field(alias="from")
    to: AwareDatetime | None


class ShopHours(Model):
    id: Id
    last_order: Clock
    open_spans: list[OpenSpan]


class TimelineEvent(Model):
    at: AwareDatetime
    type: Literal["unmet", "route", "arrive", "alternative_arrive"]
    shop_id: Id
    reason: Literal["full", "soldout", "closed"] | None


class Timeline(Model):
    from_at: AwareDatetime = Field(alias="from")
    to: AwareDatetime
    shops: list[ShopHours]
    events: list[TimelineEvent]


class Report(Metrics):
    phase: Phase
    confirmed_shops: list[Store]
    share_url: str | None
    unmet: dict[str, NonNegativeInt]
    unknown: NonNegativeInt
    lost_sessions: NonNegativeInt
    alternative_arrivals: NonNegativeInt
    alternative_rate: float | None
    fulfillment_rate: float | None
    alley_sales_total: SalesRange | None
    night_crowd_summary: Crowd | None
    by_shop: dict[str, NonNegativeInt] | None
    timeline: Timeline | None
