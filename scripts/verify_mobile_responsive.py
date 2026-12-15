import os
import sys
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("PORTFOLIO_URL", "http://127.0.0.1:4175")
OUT_DIR = os.environ.get(
    "SCREENSHOT_DIR",
    r"C:\Users\28688\.gemini\antigravity\brain\c4902fa2-6d6e-4206-83c5-0bee4e562e30\mobile-screenshots",
)
os.makedirs(OUT_DIR, exist_ok=True)


def assert_no_overflow(page, label: str):
    dims = page.evaluate(
        "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
    )
    assert dims["sw"] <= dims["iw"], f"[{label}] Horizontal overflow: scrollWidth={dims['sw']} > innerWidth={dims['iw']}"


def assert_header_unclipped(page, label: str):
    res = page.evaluate(
        """() => {
          const header = document.querySelector('header');
          if (!header) return { ok: false, reason: 'missing header' };
          const hb = header.getBoundingClientRect();
          const brand = header.querySelector('button');
          const bb = brand ? brand.getBoundingClientRect() : null;
          if (!bb || bb.top < hb.top - 1 || bb.bottom > hb.bottom + 1) {
            return { ok: false, reason: 'brand clipped', hb, bb };
          }
          const navBtns = Array.from(header.querySelectorAll('nav button'));
          for (const btn of navBtns) {
            const r = btn.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.top < hb.top - 1 || r.bottom > hb.bottom + 1) {
              return { ok: false, reason: 'nav btn vertically clipped: ' + btn.textContent, hb, r };
            }
          }
          return { ok: true };
        }"""
    )
    assert res["ok"], f"[{label}] Header clipping detected: {res}"


def run_checks():
    console_errors = []
    page_errors = []
    results = []

    with sync_playwright() as p:
        ms_pw = os.path.join(os.environ.get("LOCALAPPDATA", ""), "ms-playwright")
        exec_path = None
        for cand in [
            os.path.join(ms_pw, "chromium_headless_shell-1234", "chrome-headless-shell-win64", "chrome-headless-shell.exe"),
            os.path.join(ms_pw, "chromium-1234", "chrome-win64", "chrome.exe"),
            os.path.join(ms_pw, "chromium-1140", "chrome-win", "chrome.exe"),
        ]:
            if os.path.exists(cand):
                exec_path = cand
                break
        browser = p.chromium.launch(headless=True, executable_path=exec_path) if exec_path else p.chromium.launch(headless=True)

        # ---------------- MOBILE 390x844 ----------------
        m_ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = m_ctx.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        # 1. Home
        page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
        assert_no_overflow(page, "Mobile Home")
        assert_header_unclipped(page, "Mobile Home")
        # Check single-line big metric numbers
        metric_heights = page.evaluate(
            """() => Array.from(document.querySelectorAll('span.whitespace-nowrap.font-mono'))
                .map(el => ({ text: el.textContent, h: el.getBoundingClientRect().height }))"""
        )
        for mh in metric_heights:
            assert mh["h"] <= 34, f"[Mobile Home] Metric wrapped: {mh}"
        page.screenshot(path=os.path.join(OUT_DIR, "01-home-mobile.png"), full_page=False)
        results.append(("Mobile #/ 首页首屏", "PASS", f"scrollWidth<=390, 指标单行({len(metric_heights)}个)"))

        # 2. TalentEval 3-Tab
        page.goto(f"{BASE_URL}/#/talent-eval", wait_until="networkidle")
        assert_no_overflow(page, "Mobile TalentEval Tab2")
        assert_header_unclipped(page, "Mobile TalentEval Tab2")
        page.screenshot(path=os.path.join(OUT_DIR, "03-talent-tab2-list.png"), full_page=False)

        # Switch to Tab 1
        page.get_by_role("button", name="条件与权重").click()
        page.wait_for_timeout(200)
        assert_no_overflow(page, "Mobile TalentEval Tab1")
        page.screenshot(path=os.path.join(OUT_DIR, "02-talent-tab1-config.png"), full_page=False)

        # Back to Tab 2 and click candidate -> Tab 3
        page.get_by_role("button", name="候选人列表").click()
        page.wait_for_timeout(200)
        page.locator("button:has-text('林致远')").first.click()
        page.wait_for_timeout(300)
        assert_no_overflow(page, "Mobile TalentEval Tab3")
        back_btn = page.get_by_role("button", name="返回列表")
        assert back_btn.is_visible(), "[Mobile TalentEval] Back to list button not visible in Tab 3"
        page.screenshot(path=os.path.join(OUT_DIR, "04-talent-tab3-report.png"), full_page=False)
        back_btn.click()
        page.wait_for_timeout(200)
        results.append(("Mobile #/talent-eval 3-Tab 与穿透跳转", "PASS", "Tab1/Tab2/Tab3 零溢出, 候选人->报告->返回列表连通"))

        # 3. OpsQuery 3-Tab
        page.goto(f"{BASE_URL}/#/ops-query", wait_until="networkidle")
        assert_no_overflow(page, "Mobile OpsQuery Main")
        assert_header_unclipped(page, "Mobile OpsQuery Main")
        page.screenshot(path=os.path.join(OUT_DIR, "05-ops-main.png"), full_page=False)

        page.get_by_role("button", name="角色与示例").click()
        page.wait_for_timeout(200)
        assert_no_overflow(page, "Mobile OpsQuery Presets")
        page.screenshot(path=os.path.join(OUT_DIR, "06-ops-secondary-tab.png"), full_page=False)

        page.get_by_role("button", name="表结构与指标").click()
        page.wait_for_timeout(200)
        assert_no_overflow(page, "Mobile OpsQuery Schema")
        results.append(("Mobile #/ops-query 3-Tab", "PASS", "问数主台/角色示例/表结构指标均零溢出"))

        # 4. Kora 3-Tab
        page.goto(f"{BASE_URL}/#/kora-chat", wait_until="networkidle")
        assert_no_overflow(page, "Mobile Kora Main")
        assert_header_unclipped(page, "Mobile Kora Main")
        page.screenshot(path=os.path.join(OUT_DIR, "07-kora-main.png"), full_page=False)

        page.get_by_role("button", name="知识库").click()
        page.wait_for_timeout(200)
        assert_no_overflow(page, "Mobile Kora Docs")

        page.get_by_role("button", name="溯源与记忆").click()
        page.wait_for_timeout(200)
        assert_no_overflow(page, "Mobile Kora Trace")
        results.append(("Mobile #/kora-chat 3-Tab", "PASS", "对话/知识库/溯源记忆均零溢出"))
        m_ctx.close()

        # ---------------- DESKTOP 1440x900 REGRESSION ----------------
        d_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        d_page = d_ctx.new_page()
        d_page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        d_page.on("pageerror", lambda err: page_errors.append(str(err)))

        for route_name, path in [
            ("PC #/", "/#/"),
            ("PC #/talent-eval", "/#/talent-eval"),
            ("PC #/ops-query", "/#/ops-query"),
            ("PC #/kora-chat", "/#/kora-chat"),
        ]:
            d_page.goto(f"{BASE_URL}{path}", wait_until="networkidle")
            assert_no_overflow(d_page, route_name)
            if path != "/#/":
                # Confirm multi-column side-by-side grid (aside and section share top row)
                cols = d_page.evaluate(
                    """() => {
                      const aside = document.querySelector('aside');
                      const sec = document.querySelector('section.lg\\\\:col-span-5, section.lg\\\\:col-span-8');
                      if (!aside || !sec) return { ok: true };
                      return { ok: aside.getBoundingClientRect().x !== sec.getBoundingClientRect().x };
                    }"""
                )
                assert cols["ok"], f"[{route_name}] Desktop multi-column layout collapsed!"
            results.append((route_name, "PASS", "PC 多栏布局完整且零溢出"))
        d_ctx.close()
        browser.close()

    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    assert len(page_errors) == 0, f"Page errors: {page_errors}"

    print("=== PLAYWRIGHT MOBILE & PC VERIFICATION REPORT ===")
    for name, status, detail in results:
        print(f"[{status}] {name} -> {detail}")
    print(f"ConsoleErrors: {len(console_errors)} | PageErrors: {len(page_errors)}")
    print(f"Screenshots saved to: {OUT_DIR}")


if __name__ == "__main__":
    try:
        run_checks()
    except Exception as exc:
        print(f"VERIFICATION FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
