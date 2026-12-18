import argparse
import asyncio
import json
import re
from getpass import getpass
from pathlib import Path

from agent import claude
from agent.trace import fingerprint


def read(path):
    blocks = re.findall(r"^```json\n(.*?)\n```$", path.read_text("utf8"), re.M | re.S)
    return [json.loads(block) for block in blocks]


def review(entries):
    by_stage = {item["stage"]: item for item in entries}
    prepared = by_stage.get("prepared", {})
    answer = by_stage.get("model_response", {}).get("text")
    final = by_stage.get("final", {}).get("result", {}).get("data", {})
    return {
        "question": by_stage["input"]["question"],
        "search": by_stage.get("search", by_stage.get("simulation")),
        "evidence": prepared.get("evidence"),
        "sent": [item for item in entries if item["stage"] in ("model_request", "tool_result")],
        "original": answer,
        "validation_then": by_stage.get("validation"),
        "validation_now": claude.validation(answer, prepared["template"], prepared.get("allowed", ())) if answer is not None else None,
        "failure_or_skip": by_stage.get("model_error") or by_stage.get("skip") or by_stage.get("error"),
        "final": final.get("text"),
        "fallback": final.get("fallback"),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("trace", type=Path)
    parser.add_argument("--live", action="store_true", help="저장된 자료로 Claude 재호출 (유료)")
    args = parser.parse_args()
    entries = read(args.trace)
    print(json.dumps(review(entries), ensure_ascii=False, indent=2))
    if not args.live:
        return
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    by_stage = {item["stage"]: item for item in entries}
    if "model_request" not in by_stage:
        parser.error("모델 호출이 없었던 기록입니다.")
    saved = by_stage["prepared"]
    if saved["alternative"]:
        question = "다른 가게를 알려 주세요."
    else:
        question = by_stage["input"]["question"] or getpass("원래 질문 입력 (저장하지 않음) ")
        if fingerprint(question) != by_stage["input"]["sha256"]:
            parser.error("원래 질문과 다릅니다.")
    if "[가림]" in json.dumps(saved, ensure_ascii=False):
        parser.error("가려진 자료가 있어 원본 요청을 재현할 수 없습니다.")
    model = claude.rewriter() if saved.get("route") != "tools" else claude.briefer()
    if not model or model.model != saved["model"]:
        parser.error("모델 설정을 원래 기록과 맞춰 주세요.")
    from core.schemas import Reply
    reply = Reply(text=saved["template"], fallback=True, facts=[], actions=[], extracted_intent={})
    new = asyncio.run(claude.render(question, reply, saved["evidence"], saved["alternative"],
                                    topics=saved.get("topics")))
    print(json.dumps({"replay": new.text, "fallback": new.fallback}, ensure_ascii=False))


if __name__ == "__main__":
    main()
