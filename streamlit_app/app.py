from datetime import date

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from dotenv import load_dotenv

import theme
from api_client import ApiError, FinanceApi, default_base_url

load_dotenv()

st.set_page_config(
    page_title="SynBot — Quản lý tài chính cá nhân",
    layout="wide",
    initial_sidebar_state="expanded",
)
theme.inject_theme()

if "messages" not in st.session_state:
    st.session_state["messages"] = []
if "last_chat" not in st.session_state:
    st.session_state["last_chat"] = None

EXPENSE_CATEGORIES = [
    "Ăn uống",
    "Đi lại",
    "Nhà ở",
    "Hóa đơn",
    "Mua sắm",
    "Giải trí",
    "Sức khỏe",
    "Giáo dục",
    "Khác",
]
INCOME_CATEGORIES = ["Lương", "Freelance", "Thưởng", "Lãi tiết kiệm", "Thu nhập khác"]
ALL_CATEGORIES = list(dict.fromkeys(EXPENSE_CATEGORIES + INCOME_CATEGORIES))

EXPENSE_COLOR = "#E11D48"
INCOME_COLOR = "#059669"
CHART_COLORS = [
    "#0F766E",
    "#14B8A6",
    "#4F46E5",
    "#F59E0B",
    "#E11D48",
    "#0EA5E9",
    "#84CC16",
    "#A855F7",
    "#64748B",
]
CHART_FONT = "'Be Vietnam Pro', 'Inter', 'Segoe UI', sans-serif"


def vnd(value) -> str:
    if value is None:
        return "—"
    return f"{value:,.0f}đ".replace(",", ".")


def percent(value) -> str:
    if value is None:
        return "—"
    return f"{value}%"


def month_display(month: str) -> str:
    return f"Tháng {month[5:7]}/{month[:4]}"


def current_month() -> str:
    return date.today().strftime("%Y-%m")


def iso_to_vn(iso_text: str) -> str:
    return (
        pd.to_datetime(iso_text, utc=True)
        .tz_convert("Asia/Ho_Chi_Minh")
        .strftime("%d/%m/%Y")
    )


def set_flash(kind: str, message: str) -> None:
    st.session_state["flash"] = (kind, message)


def show_flash() -> None:
    flash = st.session_state.pop("flash", None)
    if flash:
        kind, message = flash
        getattr(st, kind)(message)


def base_layout(height: int = 320) -> dict:
    return {
        "font": {"family": CHART_FONT, "color": "#475467", "size": 12},
        "paper_bgcolor": "rgba(0,0,0,0)",
        "plot_bgcolor": "rgba(0,0,0,0)",
        "margin": {"l": 6, "r": 6, "t": 10, "b": 6},
        "height": height,
        "hoverlabel": {
            "bgcolor": "#0B1220",
            "font": {"color": "#FFFFFF", "family": CHART_FONT},
            "bordercolor": "#0B1220",
        },
    }


def count_label(value: int, unit: str = "giao dịch") -> str:
    return f"{value} {unit}"


def make_donut(expenses: list[dict], total: int) -> go.Figure:
    df = pd.DataFrame(expenses)
    fig = px.pie(
        df,
        names="category",
        values="total",
        hole=0.62,
        color_discrete_sequence=CHART_COLORS,
    )
    fig.update_traces(
        textinfo="none",
        marker={"line": {"color": "#FFFFFF", "width": 2}},
        hovertemplate="<b>%{label}</b><br>%{value:,.0f}đ · %{percent}<extra></extra>",
    )
    fig.update_layout(
        **base_layout(332),
        showlegend=True,
        legend={
            "orientation": "h",
            "yanchor": "top",
            "y": -0.02,
            "x": 0,
            "font": {"size": 11},
        },
    )
    fig.add_annotation(
        text=(
            f"<b>{vnd(total)}</b><br>"
            "<span style='font-size:11px;color:#667085'>Tổng chi</span>"
        ),
        x=0.5,
        y=0.5,
        showarrow=False,
        font={"size": 15, "color": "#0B1220"},
    )
    return fig


def make_daily_chart(daily: list[dict]) -> go.Figure:
    df = pd.DataFrame(daily)
    df["label"] = pd.to_datetime(df["date"]).dt.strftime("%d/%m")
    fig = go.Figure()
    fig.add_bar(
        x=df["label"],
        y=df["income"],
        name="Thu",
        marker_color=INCOME_COLOR,
        hovertemplate="%{x}<br>Thu %{y:,.0f}đ<extra></extra>",
    )
    fig.add_bar(
        x=df["label"],
        y=df["expense"],
        name="Chi",
        marker_color=EXPENSE_COLOR,
        hovertemplate="%{x}<br>Chi %{y:,.0f}đ<extra></extra>",
    )
    fig.update_layout(
        **base_layout(332),
        barmode="group",
        bargap=0.26,
        bargroupgap=0.08,
        legend={
            "orientation": "h",
            "yanchor": "bottom",
            "y": 1.02,
            "x": 0,
            "font": {"size": 11},
        },
        xaxis={"showgrid": False, "tickfont": {"size": 10}},
        yaxis={
            "showgrid": True,
            "gridcolor": "#EEF2F7",
            "zeroline": False,
            "tickformat": "~s",
        },
    )
    return fig


def make_trend_chart(trend: list[dict]) -> go.Figure:
    frames = [row for row in trend if row["income"] or row["expense"]] or trend
    labels = [f"T{row['month'][5:7]}" for row in frames]
    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=labels,
            y=[row["income"] for row in frames],
            mode="lines+markers",
            name="Thu nhập",
            line={"color": INCOME_COLOR, "width": 3, "shape": "spline"},
            marker={"size": 7},
            fill="tozeroy",
            fillcolor="rgba(5,150,105,0.07)",
            hovertemplate="%{x}<br>Thu %{y:,.0f}đ<extra></extra>",
        )
    )
    fig.add_trace(
        go.Scatter(
            x=labels,
            y=[row["expense"] for row in frames],
            mode="lines+markers",
            name="Chi tiêu",
            line={"color": EXPENSE_COLOR, "width": 3, "shape": "spline"},
            marker={"size": 7},
            fill="tozeroy",
            fillcolor="rgba(225,29,72,0.06)",
            hovertemplate="%{x}<br>Chi %{y:,.0f}đ<extra></extra>",
        )
    )
    fig.update_layout(
        **base_layout(286),
        legend={
            "orientation": "h",
            "yanchor": "bottom",
            "y": 1.03,
            "x": 0,
            "font": {"size": 11},
        },
        xaxis={"showgrid": False},
        yaxis={
            "showgrid": True,
            "gridcolor": "#EEF2F7",
            "zeroline": False,
            "tickformat": "~s",
        },
    )
    return fig


def render_quick_add(api: FinanceApi, prefix: str) -> None:
    draft_key = f"quick_draft_{prefix}"
    input_key = f"quick_text_{prefix}"

    with st.container(border=True):
        theme.quick_header()
        with st.form(f"quick_form_{prefix}", clear_on_submit=False):
            input_col, button_col = st.columns([4.2, 1])
            text = input_col.text_input(
                "Nhập nhanh",
                key=input_key,
                placeholder="ăn trưa 45k hôm qua",
                label_visibility="collapsed",
            )
            submitted = button_col.form_submit_button("Phân tích", type="primary")
        if submitted:
            if not text.strip():
                st.warning("Nhập một câu trước đã, ví dụ: cà phê 35k.")
            else:
                try:
                    st.session_state[draft_key] = api.parse_quick(text.strip())
                except ApiError as exc:
                    st.error(str(exc))

        chip_cols = st.columns(4)
        chips = [
            ("Cà phê 35k", "cà phê 35k sáng nay"),
            ("Ăn trưa 45k", "ăn trưa 45k hôm qua"),
            ("Grab 32k", "grab đi làm 32k"),
            ("Nhận lương 15tr", "nhận lương 15tr"),
        ]
        for column, (label, phrase) in zip(chip_cols, chips):
            if column.button(label, key=f"chip_{prefix}_{label}", width="stretch"):
                try:
                    st.session_state[draft_key] = api.parse_quick(phrase)
                except ApiError as exc:
                    st.error(str(exc))

        draft = st.session_state.get(draft_key)
        if not draft:
            return

        theme.draft_box(draft, vnd)
        options = list(ALL_CATEGORIES)
        if draft.get("category") and draft["category"] not in options:
            options.append(draft["category"])

        with st.form(f"draft_form_{prefix}"):
            row1, row2 = st.columns([1.15, 1])
            type_label = row1.radio(
                "Loại",
                ["Chi tiêu", "Thu nhập"],
                index=0 if draft.get("type") == "expense" else 1,
                horizontal=True,
            )
            amount = row2.number_input(
                "Số tiền (VNĐ)",
                min_value=0.0,
                max_value=1_000_000_000_000.0,
                value=float(draft.get("amount") or 0),
                step=1_000.0,
                format="%.0f",
            )

            row3, row4 = st.columns([1.15, 1])
            category = row3.selectbox(
                "Danh mục",
                options,
                index=options.index(draft.get("category", options[0]))
                if draft.get("category") in options
                else 0,
            )
            try:
                parsed_date = date.fromisoformat(draft.get("date", ""))
            except ValueError:
                parsed_date = date.today()
            tx_date = row4.date_input("Ngày", value=parsed_date)
            note = st.text_input("Ghi chú", value=draft.get("note", ""))

            action_col, cancel_col = st.columns([1, 1])
            saved = action_col.form_submit_button("Lưu giao dịch", type="primary")
            cancelled = cancel_col.form_submit_button("Bỏ")

        if cancelled:
            st.session_state.pop(draft_key, None)
            st.rerun()

        if saved:
            if amount <= 0:
                st.error("Số tiền phải lớn hơn 0.")
            else:
                payload = {
                    "type": "expense" if type_label == "Chi tiêu" else "income",
                    "amount": float(amount),
                    "category": category,
                    "note": note.strip(),
                    "date": tx_date.isoformat(),
                }
                try:
                    api.add_transaction(payload)
                    st.session_state.pop(draft_key, None)
                    set_flash(
                        "success",
                        f"Đã ghi {type_label.lower()} {vnd(amount)} cho {category}.",
                    )
                    st.rerun()
                except ApiError as exc:
                    st.error(str(exc))


with st.sidebar:
    theme.brand()
    st.caption("Ghi chi tiêu trong vài giây và hiểu tiền của mình đang đi đâu.")
    with st.expander("Kết nối API", expanded=False):
        api_url = st.text_input("API URL", value=default_base_url())

    api = FinanceApi(api_url)
    try:
        health = api.health()
    except ApiError as exc:
        st.error(str(exc))
        st.stop()

    try:
        months = api.months()
    except ApiError:
        months = []
    if not months:
        months = [current_month()]
    default_index = months.index(current_month()) if current_month() in months else 0
    selected_month = st.selectbox(
        "Kỳ báo cáo",
        options=months,
        index=default_index,
        format_func=month_display,
    )
    theme.side_status(
        health.get("aiMode", "local"),
        health.get("model"),
        month_display(selected_month),
    )

    if st.button("Tải lại dữ liệu", width="stretch"):
        st.rerun()

    st.divider()
    st.caption(
        "Mẹo: nhập “ăn trưa 45k hôm qua” ở tab Tổng quan. "
        "Hạn mức chi tiêu đặt ở tab Ngân sách."
    )

show_flash()

try:
    summary = api.summary(selected_month)
except ApiError as exc:
    st.error(str(exc))
    st.stop()

try:
    insights = api.insights(selected_month)
except ApiError:
    insights = None

budget_error = None
try:
    budget_data = api.budgets(selected_month)
except ApiError as exc:
    budget_data = None
    budget_error = str(exc)

totals = summary["totals"]
savings_rate = totals["savingsRate"]
theme.hero(
    month_label=summary["label"],
    balance=vnd(totals["balance"]),
    income=vnd(totals["income"]),
    expense=vnd(totals["expense"]),
    savings_rate="—" if savings_rate is None else f"{savings_rate}%",
    ai_mode=health.get("aiMode", "local"),
    days_left=insights.get("daysLeft") if insights and insights.get("isCurrentMonth") else None,
)

tab_overview, tab_transactions, tab_budgets, tab_chat = st.tabs(
    ["Tổng quan", "Giao dịch", "Ngân sách", "SynBot"]
)

# ---------------------------------------------------------------- Tổng quan
with tab_overview:
    if selected_month == current_month():
        render_quick_add(api, "overview")

    if insights:
        is_current = insights["isCurrentMonth"]
        safe = insights["safeToSpend"]
        forecast = insights["forecast"]
        week = insights["week"]
        budget = insights["budget"]
        today = insights["today"]
        budget_count = budget.get("count", 0)
        per_day = safe.get("perDay")
        week_avg = week["expense"] / 7 if week.get("expense") else 0

        if is_current:
            if per_day == 0:
                safe_tag, safe_tone = "Đã chạm hạn mức", "warning"
            elif per_day and week_avg > per_day * 1.2:
                safe_tag, safe_tone = "Đang chi nhanh", "warning"
            else:
                safe_tag, safe_tone = "Trong tầm kiểm soát", "ok"

            cards = [
                {
                    "label": "Có thể chi mỗi ngày",
                    "value": vnd(per_day),
                    "foot": f"Còn {insights['daysLeft']} ngày · hôm nay đã chi {vnd(today['expense'])}",
                    "tone": "brand",
                    "tag": safe_tag,
                    "tag_tone": safe_tone,
                },
                {
                    "label": "Đã chi tháng này",
                    "value": vnd(totals["expense"]),
                    "foot": (
                        f"{percent(budget.get('percent'))} tổng hạn mức · "
                        f"{budget.get('exceeded', 0)} danh mục vượt"
                        if budget_count
                        else f"{count_label(totals['expenseCount'])} · chưa đặt ngân sách"
                    ),
                    "tone": "danger" if budget.get("exceeded") else "neutral",
                    "tag": "Vượt hạn mức" if budget.get("exceeded") else None,
                    "tag_tone": "exceeded",
                },
                {
                    "label": "Dự báo cuối tháng",
                    "value": vnd(forecast["expense"]),
                    "foot": (
                        f"Dự kiến còn {vnd(forecast['balance'])} sau chi"
                        if forecast["balance"] >= 0
                        else f"Dự kiến vượt {vnd(abs(forecast['balance']))}"
                    ),
                    "tone": "success" if forecast["balance"] >= 0 else "danger",
                    "tag": "Vượt thu" if forecast["balance"] < 0 else "Còn dư",
                    "tag_tone": "exceeded" if forecast["balance"] < 0 else "ok",
                },
                {
                    "label": "7 ngày gần nhất",
                    "value": vnd(week["expense"]),
                    "foot": (
                        f"Tăng {abs(week['changePercent'])}% so với 7 ngày trước"
                        if week.get("changePercent") is not None and week["changePercent"] > 0
                        else (
                            f"Giảm {abs(week['changePercent'])}% so với 7 ngày trước"
                            if week.get("changePercent") is not None
                            else "Chưa đủ dữ liệu tuần trước"
                        )
                    ),
                    "tone": "warning" if (week.get("changePercent") or 0) > 20 else "neutral",
                },
            ]
        else:
            change = insights["monthOverMonth"]["changePercent"]
            top_day = insights.get("topDay")
            cards = [
                {
                    "label": "Tổng chi",
                    "value": vnd(totals["expense"]),
                    "foot": f"{count_label(totals['expenseCount'])} trong tháng",
                    "tone": "danger",
                },
                {
                    "label": "Chi trung bình mỗi ngày",
                    "value": vnd(forecast["dailyAverage"]),
                    "foot": f"{insights['daysInMonth']} ngày",
                    "tone": "neutral",
                },
                {
                    "label": "Ngày chi lớn nhất",
                    "value": vnd(top_day["expense"]) if top_day else "—",
                    "foot": f"Ngày {top_day['label']}" if top_day else "Chưa có dữ liệu",
                    "tone": "warning",
                },
                {
                    "label": "So với tháng trước",
                    "value": "—"
                    if change is None
                    else f"{'+' if change > 0 else ''}{change}%",
                    "foot": f"Tháng trước chi {vnd(insights['monthOverMonth']['previousExpense'])}",
                    "tone": "danger" if (change or 0) > 10 else "success",
                },
            ]

        theme.kpi_cards(cards)

        theme.section(
            "Gợi ý cho bạn" if is_current else "Điểm đáng chú ý",
            "Dựa trên giao dịch và ngân sách thật của bạn.",
            aside=f"Cập nhật {today['label']}",
        )
        theme.insight_cards(insights["insights"])
    else:
        theme.kpi_cards(
            [
                {
                    "label": "Thu nhập",
                    "value": vnd(totals["income"]),
                    "foot": count_label(totals["incomeCount"]),
                    "tone": "success",
                },
                {
                    "label": "Chi tiêu",
                    "value": vnd(totals["expense"]),
                    "foot": count_label(totals["expenseCount"]),
                    "tone": "danger",
                },
                {
                    "label": "Số dư",
                    "value": vnd(totals["balance"]),
                    "foot": count_label(totals["transactionCount"]),
                    "tone": "brand",
                },
                {
                    "label": "Tỷ lệ tiết kiệm",
                    "value": "—" if savings_rate is None else f"{savings_rate}%",
                    "foot": "(Thu - Chi) / Thu",
                    "tone": "neutral",
                },
            ]
        )
        st.info("Chưa tải được phần gợi ý. Bạn vẫn có thể xem biểu đồ bên dưới.")

    if budget_data:
        exceeded = [item for item in budget_data["budgets"] if item["status"] == "exceeded"]
        warning = [item for item in budget_data["budgets"] if item["status"] == "warning"]
        if exceeded:
            detail = ", ".join(
                f"{item['category']} ({item['percent']}% hạn mức)" for item in exceeded
            )
            st.error(f"Vượt ngân sách: {detail}.")
        if warning:
            detail = ", ".join(f"{item['category']} ({item['percent']}%)" for item in warning)
            st.warning(f"Sắp vượt ngân sách (từ 80%): {detail}.")

    theme.section("Dòng tiền tháng này", "Nhìn nhanh khoản nào đang chiếm nhiều nhất.")
    left, right = st.columns([1.05, 1])

    with left:
        with st.container(border=True):
            expenses = [row for row in summary["byCategory"] if row["type"] == "expense"]
            theme.section("Cơ cấu chi tiêu", aside=f"Tổng {vnd(totals['expense'])}")
            if expenses:
                st.plotly_chart(
                    make_donut(expenses, totals["expense"]),
                    width="stretch",
                    config={"displayModeBar": False, "responsive": True},
                )
            else:
                theme.empty_state("Chưa có khoản chi nào trong kỳ này.")

    with right:
        with st.container(border=True):
            theme.section("Thu chi theo ngày", aside=f"{len(summary['daily'])} ngày có dữ liệu")
            if summary["daily"]:
                st.plotly_chart(
                    make_daily_chart(summary["daily"]),
                    width="stretch",
                    config={"displayModeBar": False, "responsive": True},
                )
            else:
                theme.empty_state("Chưa có giao dịch trong kỳ này.")

    if insights and insights.get("trend"):
        with st.container(border=True):
            theme.section(
                "Xu hướng 6 tháng",
                "So sánh thu nhập và chi tiêu để thấy tháng nào đang lệch nhịp.",
            )
            st.plotly_chart(
                make_trend_chart(insights["trend"]),
                width="stretch",
                config={"displayModeBar": False, "responsive": True},
            )

    with st.expander("Xem bảng chi tiết"):
        detail_left, detail_right = st.columns(2)
        with detail_left:
            st.markdown("**Khoản chi lớn nhất**")
            if summary["topExpenses"]:
                rows = [
                    {
                        "Ngày": tx["dateLabel"],
                        "Danh mục": tx["category"],
                        "Số tiền": vnd(tx["amount"]),
                        "Ghi chú": tx["note"],
                    }
                    for tx in summary["topExpenses"]
                ]
                st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch")
            else:
                st.caption("Chưa có dữ liệu.")
        with detail_right:
            st.markdown("**Tổng hợp theo danh mục**")
            if summary["byCategory"]:
                rows = [
                    {
                        "Danh mục": row["category"],
                        "Loại": "Thu" if row["type"] == "income" else "Chi",
                        "Số tiền": vnd(row["total"]),
                        "Số giao dịch": row["count"],
                        "Tỷ trọng": f"{row['share']}%",
                    }
                    for row in summary["byCategory"]
                ]
                st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch")
            else:
                st.caption("Chưa có dữ liệu.")

# ---------------------------------------------------------------- Giao dịch
with tab_transactions:
    theme.section(
        "Giao dịch",
        "Nhập nhanh bằng một câu, hoặc mở form chi tiết khi cần.",
    )
    render_quick_add(api, "transactions")

    with st.expander("Nhập chi tiết bằng form"):
        with st.form("add_transaction_form", clear_on_submit=True):
            col1, col2, col3 = st.columns([1, 1, 1])
            type_label = col1.radio("Loại", ["Chi tiêu", "Thu nhập"], horizontal=True)
            amount = col2.number_input(
                "Số tiền (VNĐ)",
                min_value=1_000,
                max_value=1_000_000_000_000,
                value=50_000,
                step=1_000,
            )
            tx_date = col3.date_input("Ngày", value=date.today())

            col4, col5 = st.columns([1, 2])
            suggested = EXPENSE_CATEGORIES if type_label == "Chi tiêu" else INCOME_CATEGORIES
            category = col4.selectbox("Danh mục", suggested)
            note = col5.text_input("Ghi chú", placeholder="Ví dụ: Cơm trưa")

            submitted = st.form_submit_button("Thêm giao dịch", type="primary")

        if submitted:
            payload = {
                "type": "expense" if type_label == "Chi tiêu" else "income",
                "amount": float(amount),
                "category": category,
                "note": note.strip(),
                "date": tx_date.isoformat(),
            }
            try:
                api.add_transaction(payload)
                set_flash("success", f"Đã thêm {type_label.lower()} {vnd(amount)} cho {category}.")
                st.rerun()
            except ApiError as exc:
                st.error(str(exc))

    theme.section("Danh sách giao dịch", "Tìm kiếm, lọc và xoá giao dịch.")
    try:
        category_rows = api.categories()
        all_categories = sorted({row["category"] for row in category_rows})
    except ApiError as exc:
        st.error(str(exc))
        all_categories = []

    filter1, filter2, filter3 = st.columns([1, 1, 2])
    type_filter = filter1.selectbox("Lọc loại", ["Tất cả", "Thu nhập", "Chi tiêu"])
    category_filter = filter2.selectbox("Lọc danh mục", ["Tất cả"] + all_categories)
    search = filter3.text_input("Tìm kiếm", placeholder="Tìm trong ghi chú hoặc danh mục")

    query = {"limit": 200}
    if type_filter == "Thu nhập":
        query["type"] = "income"
    elif type_filter == "Chi tiêu":
        query["type"] = "expense"
    if category_filter != "Tất cả":
        query["category"] = category_filter
    if search.strip():
        query["q"] = search.strip()

    try:
        result = api.transactions(**query)
    except ApiError as exc:
        st.error(str(exc))
        result = {"items": [], "total": 0}

    items = result["items"]
    st.caption(f"Hiển thị {len(items)} / {result['total']} giao dịch")

    if items:
        view = pd.DataFrame(
            [
                {
                    "Ngày": iso_to_vn(item["date"]),
                    "Loại": "Thu" if item["type"] == "income" else "Chi",
                    "Số tiền": vnd(item["amount"]),
                    "Danh mục": item["category"],
                    "Ghi chú": item["note"],
                }
                for item in items
            ]
        )
        st.dataframe(view, hide_index=True, width="stretch", height=380)

        st.markdown("**Xoá giao dịch**")
        options = {
            item["id"]: (
                f"{iso_to_vn(item['date'])} · "
                f"{'Thu' if item['type'] == 'income' else 'Chi'} · "
                f"{item['category']} · {vnd(item['amount'])}"
            )
            for item in items
        }
        delete_col, button_col = st.columns([4, 1])
        selected_id = delete_col.selectbox(
            "Chọn giao dịch",
            options=list(options.keys()),
            format_func=lambda key: options[key],
            label_visibility="collapsed",
        )
        if button_col.button("Xoá giao dịch", width="stretch"):
            try:
                api.delete_transaction(selected_id)
                set_flash("success", "Đã xoá giao dịch.")
                st.rerun()
            except ApiError as exc:
                st.error(str(exc))
    else:
        theme.empty_state("Không có giao dịch phù hợp với bộ lọc.")

# ---------------------------------------------------------------- Ngân sách
with tab_budgets:
    theme.section(
        "Ngân sách theo danh mục",
        "Đặt hạn mức để SynBot biết khi nào bạn nên dừng lại.",
        aside=month_display(selected_month),
    )

    if budget_data is None:
        st.error(budget_error or "Không tải được dữ liệu ngân sách.")
    else:
        budget_totals = budget_data["totals"]
        theme.kpi_cards(
            [
                {
                    "label": "Tổng hạn mức",
                    "value": vnd(budget_totals["limit"]),
                    "foot": f"{budget_totals['budgetCount']} danh mục",
                    "tone": "brand",
                },
                {
                    "label": "Đã chi trong ngân sách",
                    "value": vnd(budget_totals["spent"]),
                    "foot": f"{percent(budget_totals['percent'])} tổng hạn mức",
                    "tone": "danger" if budget_totals["exceededCount"] else "neutral",
                },
                {
                    "label": "Còn lại",
                    "value": vnd(budget_totals["remaining"]),
                    "foot": "Phần ngân sách chưa dùng",
                    "tone": "success" if budget_totals["remaining"] >= 0 else "danger",
                },
                {
                    "label": "Danh mục cần chú ý",
                    "value": f"{budget_totals['exceededCount']}/{budget_totals['budgetCount']}",
                    "foot": f"{budget_totals['warningCount']} danh mục sắp vượt",
                    "tone": "warning",
                },
            ]
        )

        with st.container(border=True):
            theme.section("Đặt hoặc cập nhật hạn mức", "Mỗi danh mục chỉ có một hạn mức mỗi tháng.")
            with st.form("budget_form"):
                col1, col2, col3 = st.columns([1.4, 1.2, 0.9])
                budget_category = col1.selectbox("Danh mục", EXPENSE_CATEGORIES)
                budget_limit = col2.number_input(
                    "Hạn mức (VNĐ)",
                    min_value=10_000,
                    max_value=1_000_000_000,
                    value=1_000_000,
                    step=10_000,
                )
                saved = col3.form_submit_button("Lưu ngân sách", type="primary")
            st.caption(
                "Chọn danh mục đã có để cập nhật hạn mức. "
                "Hạn mức chỉ áp dụng cho chi tiêu trong kỳ đang chọn."
            )

        if saved:
            payload = {
                "month": selected_month,
                "category": budget_category,
                "limit": int(budget_limit),
            }
            try:
                api.save_budget(payload)
                set_flash(
                    "success",
                    f"Đã đặt ngân sách {vnd(budget_limit)} cho {budget_category}.",
                )
                st.rerun()
            except ApiError as exc:
                st.error(str(exc))

        st.divider()
        if not budget_data["budgets"]:
            theme.empty_state(
                "Kỳ này chưa có ngân sách. Đặt hạn mức cho vài danh mục chi lớn để nhận cảnh báo."
            )
        else:
            ordered = sorted(
                budget_data["budgets"], key=lambda item: item["percent"], reverse=True
            )
            theme.budget_cards(ordered, vnd)

            st.markdown("**Xoá ngân sách**")
            budget_options = {
                item["id"]: f"{item['category']} · {vnd(item['limit'])}"
                for item in budget_data["budgets"]
            }
            delete_col, button_col = st.columns([4, 1])
            selected_budget = delete_col.selectbox(
                "Chọn ngân sách",
                options=list(budget_options.keys()),
                format_func=lambda key: budget_options[key],
                label_visibility="collapsed",
            )
            if button_col.button("Xoá ngân sách", width="stretch"):
                try:
                    api.delete_budget(selected_budget)
                    set_flash("success", "Đã xoá ngân sách.")
                    st.rerun()
                except ApiError as exc:
                    st.error(str(exc))

# ---------------------------------------------------------------- SynBot
with tab_chat:
    theme.section(
        "SynBot — trợ lý tài chính",
        "Hỏi bằng tiếng Việt. SynBot chỉ đọc số liệu đã được backend tính sẵn.",
    )

    action_col, _ = st.columns([1, 5])
    with action_col:
        if st.session_state["messages"]:
            if st.button("Xoá hội thoại"):
                st.session_state["messages"] = []
                st.session_state["last_chat"] = None
                st.rerun()

    quick1, quick2, quick3, quick4, quick5 = st.columns(5)
    prompt_map = [
        (quick1, "Chi tiêu danh mục?", "Chi tiêu tháng này theo danh mục thế nào?"),
        (quick2, "Khoản chi lớn nhất?", "Khoản chi lớn nhất của tôi là gì?"),
        (quick3, "Tỷ lệ tiết kiệm?", "Tỷ lệ tiết kiệm tháng này của tôi là bao nhiêu?"),
        (quick4, "So tháng trước?", "So sánh chi tiêu tháng này với tháng trước."),
        (quick5, "Ngân sách?", "Ngân sách tháng này của tôi thế nào?"),
    ]
    for column, label, prompt_text in prompt_map:
        if column.button(label, width="stretch"):
            st.session_state["pending_prompt"] = prompt_text

    if not st.session_state["messages"]:
        theme.empty_state(
            "Hỏi SynBot về chi tiêu, thu nhập, tiết kiệm hoặc ngân sách. "
            "Câu trả lời luôn dựa trên dữ liệu thật trong kỳ đang chọn."
        )

    for message in st.session_state["messages"]:
        with st.chat_message(message["role"]):
            st.markdown(message["content"])

    prompt = st.chat_input("Hỏi SynBot về chi tiêu, thu nhập, tiết kiệm, ngân sách...")
    if prompt is None:
        prompt = st.session_state.pop("pending_prompt", None)

    if prompt:
        history = [
            {"role": message["role"], "content": message["content"]}
            for message in st.session_state["messages"]
        ]
        st.session_state["messages"].append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.markdown(prompt)

        with st.chat_message("assistant"):
            data = None
            with st.spinner("SynBot đang phân tích dữ liệu..."):
                try:
                    data = api.chat(prompt, history, selected_month)
                except ApiError as exc:
                    st.error(str(exc))

            if data:
                st.markdown(data["reply"])
                usage = data.get("usage") or {}
                context = data.get("context") or {}
                mode_label = {
                    "cohere": "Cohere",
                    "local": "Phân tích nội bộ",
                    "local-fallback": "Fallback nội bộ",
                }.get(data.get("mode"), data.get("mode"))
                st.caption(
                    f"Chế độ: {mode_label} · Ngữ cảnh ~{context.get('approxTokens', '—')} tokens · "
                    f"Input {usage.get('inputTokens', '—')} / Output {usage.get('outputTokens', '—')}"
                )
                if data.get("notice"):
                    st.info(data["notice"])

                st.session_state["messages"].append(
                    {"role": "assistant", "content": data["reply"]}
                )
                st.session_state["last_chat"] = data

    last_chat = st.session_state.get("last_chat")
    if last_chat and last_chat.get("context"):
        context = last_chat["context"]
        with st.expander("Ngữ cảnh AI — Smart Transaction Formatting"):
            theme.kpi_cards(
                [
                    {
                        "label": "Giao dịch trong ngữ cảnh",
                        "value": context.get("transactionCount", 0),
                        "foot": "Tối đa 40 giao dịch gần nhất",
                        "tone": "brand",
                    },
                    {
                        "label": "Số dòng",
                        "value": context.get("lines", 0),
                        "foot": "Đã tổng hợp và làm sạch",
                        "tone": "neutral",
                    },
                    {
                        "label": "Ước lượng token",
                        "value": context.get("approxTokens", 0),
                        "foot": "chars / 3",
                        "tone": "warning",
                    },
                ]
            )
            st.code(context.get("text", ""), language="text")
