# AI-Powered Personal Finance Management System

Ứng dụng quản lý tài chính cá nhân có trợ lý AI **SynBot**: thêm/xoá giao dịch, xem dashboard,
và hỏi đáp về chi tiêu bằng tiếng Việt. Dữ liệu giao dịch được hệ thống tổng hợp trước
(Smart Transaction Formatting) rồi mới gửi cho LLM, giúp câu trả lời chính xác và tiết kiệm token.

## Tính năng

| Tính năng | Mô tả | Nơi triển khai |
| --- | --- | --- |
| Thêm / xoá giao dịch | CRUD thu nhập, chi tiêu với validate số tiền, danh mục, ngày | `backend/src/routes/transactions.js`, tab Giao dịch |
| Nhập nhanh bằng câu tự nhiên | Gõ "ăn trưa 45k hôm qua" → tự nhận số tiền, danh mục, ngày, loại; xem trước rồi mới lưu | `backend/src/services/quickParse.js`, `POST /api/transactions/quick-parse` |
| Dashboard hành động | "Có thể chi mỗi ngày", dự báo cuối tháng, so sánh 7 ngày, gợi ý theo dữ liệu thật | `backend/src/services/insights.js`, `GET /api/insights`, tab Tổng quan |
| Dashboard tổng hợp | Thu, chi, số dư, tỷ lệ tiết kiệm, biểu đồ danh mục và theo ngày | `GET /api/summary`, tab Tổng quan |
| SynBot chatbot | Hỏi đáp tài chính dựa trên dữ liệu thật của người dùng | `backend/src/services/synbot.js`, tab SynBot |
| Ngân sách & cảnh báo | Đặt hạn mức theo danh mục/tháng; cảnh báo từ 80% và khi vượt; SynBot tư vấn điều chỉnh | `GET/POST/DELETE /api/budgets`, tab Ngân sách |
| Smart Transaction Formatting | Nén giao dịch thành ngữ cảnh có cấu trúc, tính sẵn số liệu | `backend/src/services/aiContext.js` |
| Streamlit UI | Giao diện tiếng Việt theo phong cách app tài chính, 4 tab | `streamlit_app/app.py`, `streamlit_app/theme.py` |
| Cohere API | LLM trả lời câu hỏi (có fallback phân tích nội bộ) | `cohere-ai` SDK trong backend |


## Kiến trúc

```
┌──────────────────────────────────────┐
│ Streamlit UI (Python) :8501          │
│ Tổng quan | Giao dịch | Ngân sách |  │
│ SynBot · theme.py (CSS, components)  │
└────────────────┬─────────────────────┘
                 │ HTTP JSON (requests)
┌────────────────▼─────────────────────┐
│ Express REST API (Node.js) :5000     │
│ transactions | budgets | insights    │
│ analytics + quickParse + aiContext   │
└────────┬──────────────────┬──────────┘
         │ Mongoose         │ HTTPS
┌────────▼────────┐  ┌──────▼──────────────┐
│ MongoDB         │  │ Cohere API          │
│ transactions    │  │ Command R / A       │
│ budgets         │  └─────────────────────┘
└─────────────────┘
```

Lý do tách lớp: backend Node.js xử lý nghiệp vụ và giữ API key ở server; Streamlit chỉ hiển thị
và gọi API. Cách này giữ đúng yêu cầu "Streamlit Integration" trong báo cáo, đồng thời tận dụng
kinh nghiệm Node.js/MongoDB sẵn có.

## Công nghệ sử dụng

### Backend (Node.js)

| Thư viện | Vai trò |
| --- | --- |
| Node.js 20+ (ESM, đã test 24.19) | Runtime |
| `express` 5 | REST API, async error handling |
| `mongoose` 8 | ODM cho MongoDB, schema, index |
| `zod` 4 | Validate body/query, trả lỗi có cấu trúc |
| `cohere-ai` 7 | SDK gọi Cohere Chat v2 |
| `cors` | Cho phép Streamlit gọi API |
| `dotenv` | Nạp biến môi trường |
| `nodemon` (dev) | Tự khởi động lại khi sửa code |

### UI (Python)

| Thư viện | Vai trò |
| --- | --- |
| `streamlit` | Giao diện web nhanh, chat UI, form |
| `requests` | Gọi REST API |
| `pandas` | Bảng dữ liệu |
| `plotly` | Biểu đồ tròn/cột |
| `python-dotenv` | Đọc `API_BASE_URL` |

### Dữ liệu & AI

- **MongoDB 8**: lưu giao dịch, index theo `date` và `type`.
- **Cohere**: model mặc định `command-r-08-2024`, có thể đổi trong `.env`
  (`command-r-plus-08-2024`, `command-a-03-2025` nếu tài khoản hỗ trợ).

## Cấu trúc thư mục

```
AI-Powered Personal Finance Management System/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                  # Express app, error handler
│       ├── server.js               # Khởi động, graceful shutdown
│       ├── seed.js                 # Dữ liệu mẫu: giao dịch + ngân sách
│       ├── config/{env,db}.js
│       ├── models/{Transaction,Budget}.js
│       ├── routes/{transactions,budgets,stats,chat}.js
│       ├── services/
│       │   ├── analytics.js        # Tổng hợp tháng/ngày/danh mục
│       │   ├── insights.js         # An toàn chi tiêu, dự báo, bất thường, gợi ý
│       │   ├── quickParse.js       # Nhập nhanh câu tiếng Việt -> giao dịch
│       │   ├── budgets.js          # Hạn mức, đã chi, cảnh báo
│       │   ├── aiContext.js        # Smart Transaction Formatting
│       │   └── synbot.js           # Cohere + fallback nội bộ
│       └── utils/dates.js
├── streamlit_app/
│   ├── app.py                      # UI 4 tab, quick-add, dashboard
│   ├── theme.py                    # CSS + component hiển thị
│   ├── api_client.py               # HTTP client
│   ├── requirements.txt
│   ├── .streamlit/config.toml      # Màu chủ đạo, font
│   └── .env.example
├── docs/report-outline.md          # Dàn ý báo cáo + luận điểm
└── README.md
```

## Cài đặt và chạy

### 0. Yêu cầu

- Node.js 20+ và npm (đã test Node 24.19)
- MongoDB đang chạy (mặc định `mongodb://127.0.0.1:27017`, đã test MongoDB 8.3)
- Python 3.12+ (đã test 3.15) và Streamlit >= 1.67

### 1. Backend

```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm install
npm run seed              # 96 giao dịch + 24 ngân sách mẫu cho 3 tháng gần nhất
npm run dev               # http://localhost:5000/api/health
```

Seed không ghi đè dữ liệu đang có. Muốn xoá và tạo lại toàn bộ (giao dịch + ngân sách):

```bash
npm run seed -- --force
```

### 2. Streamlit UI

```bash
cd streamlit_app
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Git Bash:
source .venv/Scripts/activate

pip install -r requirements.txt
streamlit run app.py
```

Mở http://localhost:8501. Sidebar hiển thị trạng thái API và chế độ AI.

### 3. Bật Cohere

1. Lấy API key tại https://dashboard.cohere.com/api-keys
2. Điền vào `backend/.env`:

```env
COHERE_API_KEY=your-key-here
COHERE_MODEL=command-r-08-2024
```

3. Khởi động lại backend. `GET /api/health` phải trả `"aiMode":"cohere"`.

Nếu chưa có key, SynBot vẫn trả lời bằng phân tích nội bộ (rule-based) để demo không bị gián đoạn.

## Biến môi trường

`backend/.env`

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `5000` | Cổng API |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/synbot_finance` | Chuỗi kết nối |
| `COHERE_API_KEY` | rỗng | Key Cohere; rỗng = chế độ local |
| `COHERE_MODEL` | `command-r-08-2024` | Model chat |

`streamlit_app/.env`

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `API_BASE_URL` | `http://localhost:5000` | Địa chỉ backend |

## API

| Method | Endpoint | Mô tả |
| --- | --- | --- |
| GET | `/api/health` | Trạng thái API và chế độ AI |
| GET | `/api/transactions` | Danh sách, hỗ trợ `type`, `category`, `q`, `from`, `to`, `limit`, `offset` |
| POST | `/api/transactions` | Thêm giao dịch |
| PUT | `/api/transactions/:id` | Cập nhật giao dịch |
| DELETE | `/api/transactions/:id` | Xoá giao dịch |
| GET | `/api/transactions/categories` | Danh mục đã dùng |
| POST | `/api/transactions/quick-parse` | Phân tích câu nhập nhanh, trả bản xem trước (chưa lưu) |
| GET | `/api/budgets?month=YYYY-MM` | Ngân sách tháng: hạn mức, đã chi, còn lại, % , trạng thái |
| POST | `/api/budgets` | Đặt mới hoặc cập nhật hạn mức `{ month, category, limit }` |
| DELETE | `/api/budgets/:id` | Xoá ngân sách |
| GET | `/api/summary?month=YYYY-MM` | Tổng hợp tháng: totals, byCategory, daily, topExpenses |
| GET | `/api/insights?month=YYYY-MM` | Chỉ số hành động: có thể chi/ngày, dự báo, so sánh tuần, bất thường, gợi ý |
| GET | `/api/months` | Các tháng có dữ liệu |
| POST | `/api/chat` | Hỏi SynBot: `{ "message": "...", "history": [...] }` |

Ví dụ:

```bash
curl -X POST http://localhost:5000/api/transactions \
  -H "Content-Type: application/json" \
  -d "{\"type\":\"expense\",\"amount\":45000,\"category\":\"Ăn uống\",\"note\":\"Cơm trưa\",\"date\":\"2026-11-17\"}"

curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"Tháng này tôi chi tiêu thế nào?\"}"

curl -X POST http://localhost:5000/api/budgets \
  -H "Content-Type: application/json" \
  -d "{\"month\":\"2026-11\",\"category\":\"Ăn uống\",\"limit\":1500000}"

curl -X POST http://localhost:5000/api/transactions/quick-parse \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"ăn trưa 45k hôm qua\"}"

curl "http://localhost:5000/api/insights?month=2026-11"
```

## Nhập nhanh bằng câu tự nhiên

`POST /api/transactions/quick-parse` chỉ trả bản xem trước, **không ghi dữ liệu**. UI hiển thị số tiền,
danh mục, ngày, độ chắc chắn và cảnh báo để người dùng sửa trước khi bấm "Lưu giao dịch".

Parser xử lý được:

- Đơn vị: `45k`, `3tr5`, `1tr rưỡi`, `500k rưỡi`, `2 xị`, `1.500.000`, số trần `< 1000` hiểu là nghìn.
- Ngày: `hôm nay`, `hôm qua`, `hôm kia`, `sáng nay`, `tối qua`, `thứ 2`, `chủ nhật`, `tuần trước`,
  `16/11`, `16/11/2026`.
- Loại & danh mục: từ khoá tiếng Việt có/không dấu (`cà phê`, `cafe`; `nhận lương`, `nhan luong`),
  chấm điểm theo độ dài cụm từ để chọn danh mục đúng.
- Ghi chú: bỏ phần ngày/số tiền/động từ mở đầu ("mình", "đã", "ghi"...) và viết hoa chữ đầu.

Ví dụ: `"đóng tiền trọ 3tr5"` → chi 3.500.000đ, Nhà ở, ghi chú "Đóng tiền trọ";
`"nhận lương tháng 11 15tr"` → thu 15.000.000đ, Lương.

## Dashboard hành động (`/api/insights`)

Ngoài bảng tổng hợp, backend tính thêm các chỉ số giúp ra quyết định ngay:

| Chỉ số | Cách tính |
| --- | --- |
| Có thể chi mỗi ngày | (hạn mức còn lại nếu có ngân sách, ngược lại thu − chi) ÷ số ngày còn lại của tháng |
| Dự báo cuối tháng | chi trung bình/ngày × số ngày trong tháng; số dư dự kiến = thu − dự báo |
| 7 ngày gần nhất | tổng chi 7 ngày so với 7 ngày trước đó, kèm % thay đổi |
| Bất thường danh mục | danh mục chi ≥ 80.000đ và tăng ≥ 50.000đ, hoặc ≥ 1,35 lần tuần trước |
| Gợi ý | tối đa 4 thẻ danger/warning/info/success: vượt ngân sách, nhịp chi nhanh, danh mục tăng, top chi |

Tháng đã kết thúc sẽ trả về bộ chỉ số khác (tổng chi, chi trung bình, ngày chi lớn nhất, so tháng trước)
và ẩn ô nhập nhanh trên tab Tổng quan để tránh ghi nhầm kỳ.

## Smart Transaction Formatting hoạt động thế nào

Thay vì gửi toàn bộ giao dịch thô cho LLM, backend:

1. Tính sẵn tổng thu/chi/số dư/tỷ lệ tiết kiệm, theo danh mục, theo ngày, top chi lớn nhất,
   xu hướng các tháng và luỹ kế.
2. Tính trạng thái ngân sách: hạn mức, đã chi, còn lại, % và mức cảnh báo cho từng danh mục.
3. Chỉ gửi tối đa 40 giao dịch gần nhất, mỗi giao dịch một dòng:
   `ngày|loại|số tiền|danh mục|ghi chú`.
4. Làm sạch ghi chú/danh mục (bỏ xuống dòng, ký tự `|`, cắt 40 ký tự) để không phá định dạng.
5. Ước lượng token và trả về cho UI hiển thị trong mục "Ngữ cảnh AI".

Kết quả: LLM chỉ diễn giải, không tự cộng trừ — giảm sai số, giảm token, tăng tốc độ.
Với dữ liệu mẫu, ngữ cảnh khoảng 1.100–1.200 token thay vì gửi hàng trăm giao dịch thô.

## Kịch bản demo / quay video

1. Mở tab **Tổng quan**: chỉ ra thẻ "Có thể chi mỗi ngày", dự báo cuối tháng, so sánh 7 ngày và các gợi ý.
2. Nhập nhanh ngay trên dashboard: gõ `ăn trưa 45k hôm qua` (hoặc bấm chip mẫu) → xem bản xem trước
   → sửa danh mục/ngày nếu muốn → "Lưu giao dịch"; chỉ ra số liệu và cảnh báo ngân sách cập nhật ngay.
3. Tab **Giao dịch**: thêm một khoản chi bằng form chi tiết, lọc/tìm kiếm, xoá một giao dịch, thử validate số tiền âm.
4. Tab **Ngân sách**: chỉ thanh tiến độ theo danh mục; đổi hạn mức "Ăn uống" để thấy trạng thái
   chuyển giữa trong mức, sắp vượt và vượt; xoá một ngân sách.
5. Tab **SynBot**:
   - Hỏi "Chi tiêu tháng này theo danh mục thế nào?"
   - Hỏi "Ngân sách tháng này của tôi thế nào?"
   - Mở **Ngữ cảnh AI — Smart Transaction Formatting** để thấy dữ liệu đã nén, mục NGÂN SÁCH và số token.
6. Đổi kỳ báo cáo sang tháng trước để thấy bộ chỉ số "đã kết thúc kỳ" và so sánh tháng.
7. (Nếu có key) chỉ ra `Chế độ: Cohere` và token input/output.

## Khắc phục sự cố

| Lỗi | Cách xử lý |
| --- | --- |
| `Không kết nối được API` | Backend chưa chạy hoặc sai `API_BASE_URL` |
| `EADDRINUSE :5000` | Cổng bị chiếm: `netstat -ano \| findstr :5000`, kill PID tương ứng |
| MongoDB connection failed | Kiểm tra service MongoDB đang chạy và `MONGODB_URI` |
| Cohere 401/403 | Key sai hoặc model không được cấp quyền; kiểm tra `COHERE_MODEL` |
| Streamlit không có `streamlit` | Kích hoạt đúng venv rồi `pip install -r requirements.txt` |
| 400 khi thêm giao dịch | Xem `details` trong response để biết trường lỗi |

## Ghi chú

- Đây là bản demo một người dùng, chưa có đăng nhập. Ngân sách gắn với tháng + danh mục,
  chưa gắn với tài khoản người dùng. Nếu triển khai công khai, cần thêm xác thực (JWT) và
  phân quyền theo người dùng.
- Không commit `backend/.env` hoặc `streamlit_app/.env` (đã có trong `.gitignore`).
- API key chỉ nằm ở server, không bao giờ gửi xuống UI.
