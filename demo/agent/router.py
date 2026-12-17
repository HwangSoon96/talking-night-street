"""A · 공간 및 에이전트 — replace each sample with its service call."""
from fastapi import APIRouter, Depends, Query

from core import schemas as s
from core.samples import sample, session_headers

router = APIRouter(tags=["agent"])
protected = [Depends(session_headers)]
stale = {409: {"model": s.Error, "description": "STALE_VERSION"}}


@router.post("/demo/spaces", status_code=201)
def demo_spaces(body: s.Model) -> s.Envelope[s.Space]:
    return sample("POST /demo/spaces")


@router.post("/demo/join")
def demo_join(body: s.Join) -> s.Envelope[s.Joined]:
    return sample("POST /demo/join")


@router.get("/demo/state", dependencies=protected)
def demo_state() -> s.Envelope[s.Snapshot]:
    return sample("GET /demo/state")


@router.post("/demo/step", dependencies=protected)
def demo_step(body: s.Step) -> s.Envelope[s.Progress]:
    return sample("POST /demo/step")


@router.post("/demo/reset", dependencies=protected)
def demo_reset(body: s.Write) -> s.Envelope[s.Reset]:
    return sample("POST /demo/reset")


@router.get("/owner", dependencies=protected)
def owner() -> s.Envelope[s.Owner]:
    return sample("GET /owner")


@router.post("/pledge/preview", dependencies=protected)
def pledge_preview(body: s.Pledge) -> s.Envelope[s.Estimate]:
    return sample("POST /pledge/preview")


@router.post("/pledge", dependencies=protected, responses=stale)
def pledge(body: s.Save) -> s.Envelope[s.Estimate]:
    return sample("POST /pledge")


@router.post("/agent/chat", dependencies=protected)
def agent_chat(body: s.Chat) -> s.Envelope[s.Reply]:
    return sample("POST /agent/chat")


@router.get("/agent/messages", dependencies=protected)
def agent_messages(after: int = Query(0, ge=0)) -> s.Envelope[s.Messages]:
    return sample("GET /agent/messages")


@router.post("/agent/respond", dependencies=protected)
def agent_respond(body: s.Respond) -> s.Envelope[s.Answer]:
    return sample("POST /agent/respond")
