import html
from datetime import datetime

import streamlit as st

PRIMARY = "#0F766E"
INK = "#0B1220"
MUTED = "#667085"
LINE = "#E6EBF2"

STATUS_LABEL = {
    "exceeded": "Vượt hạn mức",
    "warning": "Sắp vượt",
    "ok": "Trong hạn mức",
}

INSIGHT_TONE = {
    "danger": "danger",
    "warning": "warning",
    "info": "info",
    "success": "success",
}

CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap');

:root {
  --ink: #0B1220;
  --muted: #667085;
  --line: #E6EBF2;
  --brand: #0F766E;
  --brand-2: #14B8A6;
  --danger: #E11D48;
  --warning: #D97706;
  --success: #059669;
  --info: #4F46E5;
  --bg: #F4F7FB;
}

html, body, [class*="css"] {
  font-family: 'Be Vietnam Pro', 'Inter', 'Segoe UI', sans-serif;
}

.stApp {
  background:
    radial-gradient(1100px 520px at 88% -12%, #DDF4EF 0%, rgba(221,244,239,0) 62%),
    radial-gradient(900px 480px at -8% 4%, #E8ECFF 0%, rgba(232,236,255,0) 55%),
    var(--bg);
  color: var(--ink);
}

.block-container {
  padding: 1.25rem 2.1rem 3.2rem 2.1rem;
  max-width: 1280px;
}

header[data-testid="stHeader"] { background: transparent; }
[data-testid="stToolbar"] { right: 0.6rem; }
#MainMenu, footer { visibility: hidden; }

/* ---------- sidebar ---------- */
[data-testid="stSidebar"] {
  background: linear-gradient(180deg, #0A1222 0%, #101C31 62%, #0E2A2A 100%);
  border-right: 1px solid rgba(255,255,255,0.06);
}
[data-testid="stSidebar"] * { color: #E6EEF8; }
[data-testid="stSidebar"] label,
[data-testid="stSidebar"] .stCaptionContainer,
[data-testid="stSidebar"] [data-testid="stCaptionContainer"] {
  color: #93A4BF !important;
}
[data-testid="stSidebar"] input {
  background: rgba(255,255,255,0.96) !important;
  color: #0B1220 !important;
  border-radius: 10px !important;
}
[data-testid="stSidebar"] [data-baseweb="select"] > div {
  background: rgba(255,255,255,0.96) !important;
  color: #0B1220 !important;
  border-radius: 10px !important;
}
[data-testid="stSidebar"] [data-baseweb="select"] * { color: #0B1220 !important; }
[data-testid="stSidebar"] .stButton > button {
  background: rgba(255,255,255,0.08);
  color: #E6EEF8;
  border: 1px solid rgba(255,255,255,0.14);
}
[data-testid="stSidebar"] .stButton > button:hover {
  background: rgba(20,184,166,0.22);
  border-color: rgba(20,184,166,0.45);
}
[data-testid="stSidebar"] hr { border-color: rgba(255,255,255,0.10); }
[data-testid="stSidebar"] [data-testid="stExpander"] {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 12px;
}
[data-testid="stSidebar"] [data-testid="stExpander"] summary { color: #CBD5E1; }

/* ---------- brand ---------- */
.syn-brand { display: flex; align-items: center; gap: 12px; padding: 4px 0 16px; }
.syn-brand-mark {
  width: 42px; height: 42px; border-radius: 13px;
  display: grid; place-items: center;
  background: linear-gradient(135deg, #14B8A6, #0F766E);
  color: #06221F; font-weight: 800; font-size: 1.15rem;
  box-shadow: 0 8px 22px rgba(20,184,166,0.35);
}
.syn-brand-name { font-size: 1.12rem; font-weight: 800; letter-spacing: -0.02em; color: #fff; }
.syn-brand-sub { font-size: 0.72rem; color: #93A4BF; letter-spacing: 0.08em; text-transform: uppercase; }
.syn-sidecard {
  background: rgba(255,255,255,0.055);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 14px; padding: 12px 14px; margin: 6px 0 14px;
}
.syn-sidecard .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.syn-sidecard .label { font-size: 0.72rem; color: #93A4BF; text-transform: uppercase; letter-spacing: 0.07em; }
.syn-sidecard .value { font-size: 0.92rem; font-weight: 600; color: #F1F5F9; }
.syn-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; }
.syn-dot.on { background: #2DD4BF; box-shadow: 0 0 0 4px rgba(45,212,191,0.18); }
.syn-dot.off { background: #F59E0B; box-shadow: 0 0 0 4px rgba(245,158,11,0.16); }

/* ---------- hero ---------- */
.syn-hero {
  position: relative; overflow: hidden;
  border-radius: 26px; padding: 26px 30px 24px;
  background: linear-gradient(125deg, #0B1220 0%, #12304A 54%, #0F766E 128%);
  color: #fff;
  box-shadow: 0 26px 60px rgba(8,25,45,0.22);
  margin: 4px 0 18px;
}
.syn-hero:after {
  content: ""; position: absolute; width: 360px; height: 360px; border-radius: 50%;
  right: -110px; top: -150px;
  background: radial-gradient(circle, rgba(45,212,191,0.30), rgba(45,212,191,0) 66%);
}
.syn-hero:before {
  content: ""; position: absolute; width: 280px; height: 280px; border-radius: 50%;
  right: 18%; bottom: -190px;
  background: radial-gradient(circle, rgba(99,102,241,0.24), rgba(99,102,241,0) 68%);
}
.syn-hero-top { position: relative; z-index: 1; display: flex; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.syn-eyebrow { font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: #8FE4D8; font-weight: 600; }
.syn-hero-title { font-size: 1.72rem; font-weight: 800; letter-spacing: -0.03em; margin-top: 6px; }
.syn-hero-sub { color: #B9C7DA; font-size: 0.9rem; margin-top: 6px; max-width: 560px; line-height: 1.5; }
.syn-hero-badges { display: flex; gap: 8px; flex-wrap: wrap; align-content: flex-start; }
.syn-chip {
  display: inline-flex; align-items: center; gap: 7px;
  padding: 7px 12px; border-radius: 999px;
  background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.16);
  font-size: 0.76rem; color: #E6EEF8; white-space: nowrap;
}
.syn-chip strong { color: #fff; font-weight: 700; }
.syn-hero-metrics {
  position: relative; z-index: 1;
  display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px; margin-top: 22px;
}
.syn-hero-metric {
  background: rgba(255,255,255,0.065);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 16px; padding: 13px 15px;
}
.syn-hero-metric .label { font-size: 0.72rem; color: #A9B9CE; text-transform: uppercase; letter-spacing: 0.07em; }
.syn-hero-metric .value { font-size: 1.16rem; font-weight: 700; margin-top: 4px; letter-spacing: -0.02em; }
.syn-hero-metric .foot { font-size: 0.74rem; color: #8FA3BC; margin-top: 3px; }

/* ---------- section ---------- */
.syn-section { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin: 10px 0 10px; }
.syn-section h3 { margin: 0; font-size: 1.04rem; font-weight: 800; letter-spacing: -0.02em; color: var(--ink); }
.syn-section p { margin: 0; color: var(--muted); font-size: 0.82rem; }
.syn-section .aside { color: var(--muted); font-size: 0.8rem; white-space: nowrap; }

/* ---------- kpi ---------- */
.syn-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 14px; margin: 4px 0 16px; }
.syn-kpi {
  position: relative; background: #fff; border: 1px solid var(--line);
  border-radius: 18px; padding: 18px 20px 16px 22px;
  box-shadow: 0 12px 28px rgba(15,23,42,0.05);
  min-height: 118px;
}
.syn-kpi:before {
  content: ""; position: absolute; left: 0; top: 18px; bottom: 18px; width: 4px;
  border-radius: 999px; background: #CBD5E1;
}
.syn-kpi.brand:before { background: linear-gradient(180deg, #0F766E, #2DD4BF); }
.syn-kpi.danger:before { background: linear-gradient(180deg, #E11D48, #FB7185); }
.syn-kpi.warning:before { background: linear-gradient(180deg, #D97706, #FBBF24); }
.syn-kpi.success:before { background: linear-gradient(180deg, #059669, #34D399); }
.syn-kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.syn-kpi-label { font-size: 0.76rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.syn-kpi-value { font-size: 1.55rem; font-weight: 800; letter-spacing: -0.035em; margin-top: 8px; color: var(--ink); }
.syn-kpi-foot { font-size: 0.78rem; color: var(--muted); margin-top: 5px; line-height: 1.4; }

.syn-tag {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 9px; border-radius: 999px; font-size: 0.68rem; font-weight: 700;
  letter-spacing: 0.03em; white-space: nowrap;
}
.syn-tag.ok { background: #ECFDF5; color: #047857; }
.syn-tag.warning { background: #FFFBEB; color: #B45309; }
.syn-tag.exceeded { background: #FFF1F2; color: #BE123C; }
.syn-tag.neutral { background: #F1F5F9; color: #475569; }
.syn-tag.brand { background: #ECFDFA; color: #0F766E; }

/* ---------- insights ---------- */
.syn-insights { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; }
.syn-insight {
  display: flex; gap: 12px; background: #fff; border: 1px solid var(--line);
  border-radius: 16px; padding: 14px 16px; box-shadow: 0 8px 22px rgba(15,23,42,0.04);
}
.syn-insight-dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 5px; flex: none; background: #94A3B8; }
.syn-insight.danger .syn-insight-dot { background: #E11D48; box-shadow: 0 0 0 4px #FFE4E6; }
.syn-insight.warning .syn-insight-dot { background: #D97706; box-shadow: 0 0 0 4px #FEF3C7; }
.syn-insight.info .syn-insight-dot { background: #4F46E5; box-shadow: 0 0 0 4px #E0E7FF; }
.syn-insight.success .syn-insight-dot { background: #059669; box-shadow: 0 0 0 4px #D1FAE5; }
.syn-insight-title { font-size: 0.9rem; font-weight: 700; color: var(--ink); }
.syn-insight-body { font-size: 0.79rem; color: var(--muted); line-height: 1.5; margin-top: 3px; }

/* ---------- budget cards ---------- */
.syn-budgets { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; }
.syn-budget {
  background: #fff; border: 1px solid var(--line); border-radius: 16px;
  padding: 14px 16px; box-shadow: 0 8px 22px rgba(15,23,42,0.04);
}
.syn-budget-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.syn-budget-name { font-size: 0.88rem; font-weight: 700; color: var(--ink); }
.syn-budget-nums { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-top: 9px; }
.syn-budget-spent { font-size: 0.86rem; font-weight: 700; color: var(--ink); }
.syn-budget-pct { font-size: 0.78rem; font-weight: 700; color: var(--muted); }
.syn-bar { height: 8px; border-radius: 999px; background: #EEF2F7; overflow: hidden; margin: 7px 0 6px; }
.syn-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #0F766E, #2DD4BF); }
.syn-bar-fill.warning { background: linear-gradient(90deg, #D97706, #FBBF24); }
.syn-bar-fill.exceeded { background: linear-gradient(90deg, #BE123C, #FB7185); }
.syn-budget-foot { font-size: 0.74rem; color: var(--muted); }
.syn-budget-foot strong { color: var(--ink); font-weight: 600; }

/* ---------- quick add ---------- */
.syn-quick {
  background: linear-gradient(180deg, #FFFFFF 0%, #F8FCFB 100%);
  border: 1px solid #CDEDE7; border-radius: 18px;
  padding: 16px 18px 8px; box-shadow: 0 12px 30px rgba(15,118,110,0.07);
  margin-bottom: 14px;
}
.syn-quick-head { display: flex; justify-content: space-between; gap: 10px; align-items: center; flex-wrap: wrap; }
.syn-quick-title { font-size: 0.95rem; font-weight: 800; color: #0B3B36; }
.syn-quick-sub { font-size: 0.78rem; color: #5F7A76; }
.syn-draft {
  background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 12px;
  padding: 10px 12px; font-size: 0.8rem; color: #475569; margin: 6px 0 10px;
  line-height: 1.5;
}
.syn-draft strong { color: #0B1220; }
.syn-warn {
  background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E;
  border-radius: 10px; padding: 8px 11px; font-size: 0.76rem; margin: 4px 0 8px;
}
.syn-empty {
  border: 1px dashed #CBD5E1; border-radius: 18px; padding: 28px 20px;
  text-align: center; color: #667085; background: #fff; font-size: 0.88rem;
}

/* ---------- streamlit widgets ---------- */
.stTabs [data-baseweb="tab-list"] {
  gap: 6px; background: #fff; border: 1px solid var(--line);
  border-radius: 14px; padding: 6px; box-shadow: 0 8px 20px rgba(15,23,42,0.04);
}
.stTabs [data-baseweb="tab"] {
  height: 38px; padding: 0 16px; border-radius: 10px;
  color: #475467; font-weight: 600; font-size: 0.85rem;
}
.stTabs [aria-selected="true"] { background: #0F766E !important; color: #fff !important; }
.stTabs [data-baseweb="tab-highlight"], .stTabs [data-baseweb="tab-border"] { display: none; }

[role="tablist"] {
  gap: 6px; background: #fff; border: 1px solid var(--line);
  border-radius: 14px; padding: 6px; box-shadow: 0 8px 20px rgba(15,23,42,0.04);
}
[role="tab"] {
  height: 38px; padding: 8px 16px !important; border-radius: 10px !important;
  color: #475467; font-weight: 600; font-size: 0.85rem;
}
[role="tab"] p { color: inherit !important; font-weight: 600 !important; margin: 0 !important; }
[role="tab"][aria-selected="true"] { background: #0F766E !important; color: #fff !important; }
[role="tab"] [class*="SelectionIndicator"] { display: none !important; }
[role="tab"] [data-testid="stMarkdownContainer"] { color: inherit !important; }

.stButton > button, .stFormSubmitButton > button {
  border-radius: 11px; font-weight: 600; border: 1px solid #D8E0EA;
  transition: all 0.15s ease;
}
.stButton > button:hover, .stFormSubmitButton > button:hover { border-color: #0F766E; color: #0F766E; }
.stButton > button[kind="primary"],
.stFormSubmitButton > button[kind="primary"],
button[kind="primaryFormSubmit"] {
  background: linear-gradient(135deg, #0F766E, #0D9488) !important;
  border: 0 !important; color: #fff !important;
  box-shadow: 0 8px 18px rgba(13,148,136,0.22);
}
.stButton > button[kind="primary"]:hover,
.stFormSubmitButton > button[kind="primary"]:hover,
button[kind="primaryFormSubmit"]:hover {
  color: #fff !important; filter: brightness(1.05);
}

.stTextInput input, .stNumberInput input, .stDateInput input, .stTextArea textarea {
  border-radius: 11px !important;
}
[data-baseweb="select"] > div { border-radius: 11px !important; }
[data-baseweb="base-input"] { border-radius: 11px !important; }

[data-testid="stVerticalBlockBorderWrapper"] {
  background: #fff; border: 1px solid var(--line) !important;
  border-radius: 18px; box-shadow: 0 10px 26px rgba(15,23,42,0.04);
}
[data-testid="stForm"] {
  background: #fff; border: 1px solid var(--line); border-radius: 16px;
  padding: 14px 16px 6px;
}
[data-testid="stChatMessage"] {
  background: #fff; border: 1px solid var(--line); border-radius: 16px;
  padding: 12px 14px; box-shadow: 0 8px 22px rgba(15,23,42,0.04);
}
[data-testid="stChatInput"] {
  border-radius: 14px; border: 1px solid var(--line); background: #fff;
}
.stProgress > div > div > div > div {
  background: linear-gradient(90deg, #14B8A6, #0F766E);
}
[data-testid="stDataFrame"] {
  border: 1px solid var(--line); border-radius: 14px; overflow: hidden;
}
[data-testid="stExpander"] {
  border: 1px solid var(--line); border-radius: 14px; background: #fff;
}

@media (max-width: 1100px) {
  .syn-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 720px) {
  .block-container { padding: 1rem 1rem 2.4rem; }
  .syn-hero { padding: 20px 18px; border-radius: 20px; }
  .syn-hero-title { font-size: 1.35rem; }
  .syn-kpi-value { font-size: 1.35rem; }
}

@media (max-width: 560px) {
  .syn-grid { grid-template-columns: 1fr; }
}
</style>
"""


def inject_theme() -> None:
    st.html(CSS)


def greeting() -> str:
    hour = datetime.now().hour
    if hour < 11:
        return "Chào buổi sáng"
    if hour < 14:
        return "Chào buổi trưa"
    if hour < 18:
        return "Chào buổi chiều"
    return "Chào buổi tối"


def _e(value) -> str:
    return html.escape(str(value))


def brand() -> None:
    st.html(
        """
        <div class="syn-brand">
          <div class="syn-brand-mark">S</div>
          <div>
            <div class="syn-brand-name">SynBot</div>
            <div class="syn-brand-sub">Personal finance</div>
          </div>
        </div>
        """,
    )


def side_status(ai_mode: str, model: str | None, month_label: str) -> None:
    if ai_mode == "cohere":
        label = f"Cohere · {model}" if model else "Cohere"
        dot = "on"
    else:
        label = "Phân tích nội bộ"
        dot = "off"
    st.html(
        f"""
        <div class="syn-sidecard">
          <div class="row"><span class="label">Kỳ dữ liệu</span><span class="value">{_e(month_label)}</span></div>
          <div class="row" style="margin-top:8px;"><span class="label">SynBot</span>
            <span class="value"><span class="syn-dot {dot}"></span>{_e(label)}</span></div>
        </div>
        """,
    )


def hero(
    *,
    month_label: str,
    balance: str,
    income: str,
    expense: str,
    savings_rate: str,
    ai_mode: str,
    days_left: int | None,
) -> None:
    ai_text = "AI trực tuyến" if ai_mode == "cohere" else "AI nội bộ"
    day_text = f"{days_left} ngày còn lại" if days_left else "Đã kết thúc kỳ"
    st.html(
        f"""
        <div class="syn-hero">
          <div class="syn-hero-top">
            <div>
              <div class="syn-eyebrow">{_e(month_label)} · SynBot</div>
              <div class="syn-hero-title">{_e(greeting())}, bạn</div>
              <div class="syn-hero-sub">Số dư hiện tại của bạn là <strong>{_e(balance)}</strong>.
              Đây là bức tranh tài chính tháng này và những việc nên làm tiếp theo.</div>
            </div>
            <div class="syn-hero-badges">
              <div class="syn-chip"><strong>{_e(ai_text)}</strong></div>
              <div class="syn-chip">{_e(day_text)}</div>
            </div>
          </div>
          <div class="syn-hero-metrics">
            <div class="syn-hero-metric">
              <div class="label">Thu nhập</div>
              <div class="value">{_e(income)}</div>
              <div class="foot">trong {_e(month_label.lower())}</div>
            </div>
            <div class="syn-hero-metric">
              <div class="label">Chi tiêu</div>
              <div class="value">{_e(expense)}</div>
              <div class="foot">đã ghi nhận</div>
            </div>
            <div class="syn-hero-metric">
              <div class="label">Tỷ lệ tiết kiệm</div>
              <div class="value">{_e(savings_rate)}</div>
              <div class="foot">(Thu - Chi) / Thu</div>
            </div>
          </div>
        </div>
        """,
    )


def section(title: str, subtitle: str | None = None, aside: str | None = None) -> None:
    right = f'<div class="aside">{_e(aside)}</div>' if aside else ""
    sub = f"<p>{_e(subtitle)}</p>" if subtitle else ""
    st.html(
        f'<div class="syn-section"><div><h3>{_e(title)}</h3>{sub}</div>{right}</div>',
    )


def kpi_cards(cards: list[dict]) -> None:
    blocks = []
    for card in cards:
        tone = card.get("tone", "neutral")
        tag = card.get("tag")
        tag_html = (
            f'<span class="syn-tag {card.get("tag_tone", "neutral")}">{_e(tag)}</span>'
            if tag
            else ""
        )
        blocks.append(
            f"""
            <div class="syn-kpi {tone}">
              <div class="syn-kpi-head"><span class="syn-kpi-label">{_e(card["label"])}</span>{tag_html}</div>
              <div class="syn-kpi-value">{_e(card["value"])}</div>
              <div class="syn-kpi-foot">{_e(card["foot"])}</div>
            </div>
            """
        )
    st.html(f'<div class="syn-grid">{"".join(blocks)}</div>')


def insight_cards(insights: list[dict]) -> None:
    blocks = []
    for item in insights:
        tone = INSIGHT_TONE.get(item.get("kind"), "info")
        blocks.append(
            f"""
            <div class="syn-insight {tone}">
              <div class="syn-insight-dot"></div>
              <div>
                <div class="syn-insight-title">{_e(item.get("title", ""))}</div>
                <div class="syn-insight-body">{_e(item.get("body", ""))}</div>
              </div>
            </div>
            """
        )
    st.html(f'<div class="syn-insights">{"".join(blocks)}</div>')


def budget_cards(items: list[dict], money_fn) -> None:
    blocks = []
    for item in items:
        status = item.get("status", "ok")
        width = max(0, min(item.get("percent", 0), 100))
        if status == "exceeded":
            foot = f"Vượt <strong>{_e(money_fn(item['spent'] - item['limit']))}</strong>"
        elif status == "warning":
            foot = f"Còn lại <strong>{_e(money_fn(item['remaining']))}</strong>"
        else:
            foot = f"Còn lại <strong>{_e(money_fn(item['remaining']))}</strong>"
        blocks.append(
            f"""
            <div class="syn-budget">
              <div class="syn-budget-top">
                <span class="syn-budget-name">{_e(item["category"])}</span>
                <span class="syn-tag {status}">{_e(STATUS_LABEL.get(status, status))}</span>
              </div>
              <div class="syn-budget-nums">
                <span class="syn-budget-spent">{_e(money_fn(item["spent"]))} / {_e(money_fn(item["limit"]))}</span>
                <span class="syn-budget-pct">{_e(item["percent"])}%</span>
              </div>
              <div class="syn-bar"><div class="syn-bar-fill {status}" style="width:{width}%"></div></div>
              <div class="syn-budget-foot">{foot}</div>
            </div>
            """
        )
    st.html(f'<div class="syn-budgets">{"".join(blocks)}</div>')


def quick_header() -> None:
    st.html(
        """
        <div class="syn-quick-head">
          <div>
            <div class="syn-quick-title">Ghi chi tiêu trong một câu</div>
            <div class="syn-quick-sub">Ví dụ: “ăn trưa 45k hôm qua”, “nhận lương 15tr”, “grab 32k”.</div>
          </div>
          <span class="syn-tag brand">Nhập nhanh</span>
        </div>
        """,
    )


def draft_box(draft: dict, money_fn) -> None:
    amount = draft.get("amount")
    amount_text = money_fn(amount) if amount else "chưa rõ"
    type_text = "Thu nhập" if draft.get("type") == "income" else "Chi tiêu"
    matched = draft.get("matched") or {}
    hints = []
    if matched.get("date"):
        hints.append(f"ngày: {matched['date']}")
    hint_text = " · ".join(hints)
    confidence = draft.get("confidence")
    conf_text = f"{round((confidence or 0) * 100)}%" if confidence is not None else "—"
    hint_suffix = f" · {_e(hint_text)}" if hint_text else ""
    st.html(
        f"""
        <div class="syn-draft">
          Mình hiểu là <strong>{_e(type_text)} · {_e(amount_text)} · {_e(draft.get("category", ""))}</strong>
          cho ngày <strong>{_e(draft.get("dateLabel", draft.get("date", "")))}</strong>.
          Độ chắc chắn {_e(conf_text)}{hint_suffix}.
        </div>
        """,
    )
    for warning in draft.get("warnings") or []:
        st.html(f'<div class="syn-warn">{_e(warning)}</div>')


def empty_state(message: str) -> None:
    st.html(f'<div class="syn-empty">{_e(message)}</div>')
