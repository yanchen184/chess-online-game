"""對電腦：從遊戲王大廳的西洋棋卡片進入，桌機 1440 與手機 390 各打一局「簡單」到結果畫面，
再用桌機打「普通」至少 20 步，記錄每步電腦回應時間、錯誤與畫面量測。

用法：python e2e/ai_match.py <輸出目錄>
環境變數：
  CHESS_BASE_URL      西洋棋網址（預設 https://chess.yanchen.app/）
  LOBBY_ORIGIN        大廳網址（預設 https://game.yanchen.app）
  LIVE_ACCOUNTS_FILE  JSON 帳號檔 {"a": {email,password}, ...}，用 a 帳號登入，不註冊
  LOCAL_BUILD         設成 build 目錄時，網頁靜態檔改由本機 build 提供，/api 仍走 CHESS_BASE_URL
  ADVISOR_BUNDLE      e2e/advisor.js 打包後的檔案（見該檔說明），替玩家方選步
  AI_SCENARIOS        只跑部分情境，逗號分隔：desk-easy、phone-easy、desk-normal
  AI_VIDEO_DIR        設定時每個情境另開錄影 context，影片（webm）存到這個目錄
截圖遮蓋暱稱、玩家代碼與 email；results.json 不記帳號資料。
"""
import json
import mimetypes
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("CHESS_BASE_URL", "https://chess.yanchen.app/")
LOBBY = os.environ.get("LOBBY_ORIGIN", "https://game.yanchen.app").rstrip("/")
LOCAL_BUILD = os.environ.get("LOCAL_BUILD")
ADVISOR = Path(os.environ["ADVISOR_BUNDLE"]).read_text(encoding="utf-8")
ACCOUNT = json.loads(Path(os.environ["LIVE_ACCOUNTS_FILE"]).read_text(encoding="utf-8"))["a"]
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "ai-output")
OUT.mkdir(parents=True, exist_ok=True)
MASK = "#7a6a5a"
PRIVATE = ["nav li span", "[data-testid=player-code]", "input[type=email]", "#avatar"]
MAX_PLIES = 300
PROMOTION_ORDER = ["queen", "rook", "bishop", "knight"]

SCENARIOS = {
    "desk-easy": {"viewport": "desk", "level": "easy", "color": "white", "time": "10 分", "until": "result"},
    "phone-easy": {"viewport": "phone", "level": "easy", "color": "black", "time": "5+3", "until": "result"},
    "desk-normal": {"viewport": "desk", "level": "normal", "color": "white", "time": "無限", "until": 20},
}
LEVEL_LABEL = {"easy": "簡單", "normal": "普通"}
COLOR_LABEL = {"white": "執白（先走）", "black": "執黑"}
VIDEO_DIR = os.environ.get("AI_VIDEO_DIR")
HIDE_NAME_CSS = "nav li span{visibility:hidden!important}"
selected = [s for s in os.environ.get("AI_SCENARIOS", ",".join(SCENARIOS)).split(",") if s]


def serve_local(route):
    path = urlparse(route.request.url).path
    if path.startswith("/api") or path.startswith("/media"):
        return route.continue_()
    file = Path(LOCAL_BUILD) / path.lstrip("/")
    if not file.is_file():
        file = Path(LOCAL_BUILD) / "index.html"
    route.fulfill(status=200, body=file.read_bytes(),
                  content_type=mimetypes.guess_type(str(file))[0] or "application/octet-stream")


def shot(page, name, delay=0.6):
    time.sleep(delay)
    page.screenshot(path=str(OUT / f"{name}.png"), mask=[page.locator(s) for s in PRIVATE], mask_color=MASK)
    print("shot", name, flush=True)


def open_from_lobby(context, prefix):
    page = context.new_page()
    page.goto(LOBBY + "/")
    card = page.locator("a.btn-play[data-game=chess]")
    expect(card).to_have_attribute("href", BASE)
    card.scroll_into_view_if_needed()
    shot(page, f"{prefix}-00-lobby-card")
    with context.expect_page() as popup:
        card.click()
    chess = popup.value
    page.close()
    expect(chess.get_by_role("heading", name="登入西洋棋對戰")).to_be_visible(timeout=20000)
    chess.get_by_role("button", name="用遊戲王大廳帳號登入").click()
    chess.wait_for_url(re.compile(re.escape(LOBBY) + r"/login"), timeout=20000)
    form = chess.locator("#form-login")
    form.locator("input[name=email]").fill(ACCOUNT["email"])
    form.locator("input[name=password]").fill(ACCOUNT["password"])
    form.locator("button[type=submit]").click()
    chess.wait_for_url(lambda url: "/login" not in url, timeout=20000)
    expect(chess.get_by_role("heading", name="我的對局")).to_be_visible(timeout=20000)
    return chess


def start_ai_game(page, prefix, sc):
    page.goto(BASE + "#/games")
    expect(page.get_by_role("heading", name="我的對局")).to_be_visible(timeout=20000)
    shot(page, f"{prefix}-01-dashboard")
    page.get_by_test_id("play-ai-link").click()
    page.get_by_test_id("choice-level").get_by_role("button", name=LEVEL_LABEL[sc["level"]]).click()
    page.get_by_test_id("choice-color").get_by_role("button", name=COLOR_LABEL[sc["color"]]).click()
    page.get_by_test_id("choice-time").get_by_role("button", name=sc["time"], exact=True).click()
    shot(page, f"{prefix}-02-setup")
    page.get_by_role("button", name="開始對局").click()
    expect(page.get_by_test_id("chess-board")).to_be_visible(timeout=10000)
    page.evaluate(ADVISOR + "\nwindow.Advisor = Advisor; Advisor.reset();")


def notation_count(page):
    return page.locator(".notation-item").count()


def square(page, name):
    return page.locator(f".chess-square[data-square={name}]")


def play_my_move(page):
    move = page.evaluate("Advisor.best('normal')")
    square(page, move["from"]).click()
    square(page, move["to"]).click()
    if page.locator(".promotion-option").count():
        piece = move["promotionPiece"] or "queen"
        page.locator(".promotion-option").nth(PROMOTION_ORDER.index(piece)).click()
    page.evaluate("(m) => Advisor.apply(m)", move)
    return move


def observe_ai_move(page):
    frm = page.locator(".last-move-from").get_attribute("data-square")
    to = page.locator(".last-move-to").get_attribute("data-square")
    promotion = None
    if page.evaluate("(s) => Advisor.pieceTypeAt(s)", frm) == "pawn" and to[1] in "18":
        promotion = square(page, to).locator("[data-piece]").get_attribute("data-piece").split("-")[1]
    move = {"from": frm, "to": to, "promotionPiece": promotion}
    page.evaluate("(m) => Advisor.apply(m)", move)
    return move


def measure(page):
    sizes = page.evaluate("""() => [...document.querySelectorAll('.chess-square')]
        .map((el) => el.getBoundingClientRect()).map((r) => Math.min(r.width, r.height))""")
    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    return {"minSquarePx": round(min(sizes), 1), "horizontalOverflowPx": overflow}


def run_scenario(page, prefix, sc, errors):
    start_ai_game(page, prefix, sc)
    measures = measure(page)
    my_color = sc["color"]
    ai_reply_ms, my_moves, plies, events = [], 0, 0, set()
    pending_shot = check_shot = False
    while plies < MAX_PLIES:
        if page.get_by_test_id("ai-result").count():
            break
        if sc["until"] != "result" and my_moves >= sc["until"]:
            break
        turn = page.evaluate("Advisor.turn()")
        if turn == my_color:
            move = play_my_move(page)
            my_moves += 1
            if move["promotionPiece"]:
                events.add("player-promotion")
        else:
            began = time.time()
            if not pending_shot:
                expect(page.locator(".pending-from")).to_have_count(1, timeout=15000)
                shot(page, f"{prefix}-03-ai-pending", delay=0)
                pending_shot = True
            expect(page.locator(".notation-item")).to_have_count(plies + 1, timeout=15000)
            ai_reply_ms.append(round((time.time() - began) * 1000))
            move = observe_ai_move(page)
            if move["promotionPiece"]:
                events.add("ai-promotion")
        plies += 1
        expect(page.locator(".notation-item")).to_have_count(plies, timeout=15000)
        if not check_shot and page.get_by_test_id("check-alert").count():
            shot(page, f"{prefix}-04-check", delay=0.3)
            check_shot = True
    if page.get_by_test_id("ai-result").count() == 0 and sc["until"] == "result":
        expect(page.get_by_test_id("ai-result")).to_be_visible(timeout=10000)
    notation = page.locator(".notation-item").all_inner_texts()
    if any(san.startswith("O-O") for san in notation):
        events.add("castling")
    if notation and notation[-1].endswith("#"):
        events.add("checkmate")
    result = page.get_by_test_id("ai-result").inner_text() if page.get_by_test_id("ai-result").count() else None
    if result:
        events.add("result")
        shot(page, f"{prefix}-05-result")
        page.get_by_test_id("ai-result").scroll_into_view_if_needed()
        shot(page, f"{prefix}-05-result-panel")
    else:
        shot(page, f"{prefix}-05-after-{my_moves}-moves")
    return {
        "level": sc["level"], "color": my_color, "time": sc["time"], "plies": plies, "myMoves": my_moves,
        "result": result and " ".join(result.split()), "events": sorted(events),
        "aiReplyMs": {"min": min(ai_reply_ms, default=None), "max": max(ai_reply_ms, default=None),
                      "avg": round(sum(ai_reply_ms) / len(ai_reply_ms)) if ai_reply_ms else None},
        "notation": notation,
        **measures, "errors": list(errors),
    }


def record_scenario(browser, logged_in, name, sc, errors):
    """另開錄影 context（沿用已登入的 storage state），只錄對局本身，導覽列名稱隱藏。"""
    size = logged_in.pages[0].viewport_size
    ctx = browser.new_context(viewport=size, storage_state=logged_in.storage_state(),
                              record_video_dir=VIDEO_DIR, record_video_size=size)
    ctx.add_init_script(f"addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML("
                        f"'beforeend', '<style>{HIDE_NAME_CSS}</style>'))")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        result = run_scenario(page, name, sc, errors)
        page.wait_for_timeout(2500)
    finally:
        ctx.close()
    result["video"] = str(page.video.path())
    return result


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    contexts = {
        "desk": browser.new_context(viewport={"width": 1440, "height": 900}),
        "phone": browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True),
    }
    if LOCAL_BUILD:
        host = urlparse(BASE).netloc
        for ctx in contexts.values():
            ctx.route(re.compile(rf"https://{re.escape(host)}/.*"), serve_local)
    pages, errors, results = {}, {}, {}
    try:
        for name in selected:
            sc = SCENARIOS[name]
            view = sc["viewport"]
            if view not in pages:
                pages[view] = open_from_lobby(contexts[view], view)
                errors[view] = []
                pages[view].on("pageerror", lambda e, v=view: errors[v].append(str(e)))
                pages[view].on("console", lambda m, v=view: m.type == "error" and errors[v].append(m.text))
            errors[view].clear()
            if VIDEO_DIR:
                results[name] = record_scenario(browser, contexts[view], name, sc, errors[view])
            else:
                results[name] = run_scenario(pages[view], name, sc, errors[view])
            print(name, json.dumps({k: v for k, v in results[name].items() if k != "notation"}, ensure_ascii=False),
                  flush=True)
    finally:
        (OUT / "results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
        browser.close()
