import os
from typing import Any

import requests


class ApiError(RuntimeError):
    pass


class FinanceApi:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.timeout = 60

    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        url = f"{self.base_url}{path}"
        try:
            response = requests.request(method, url, timeout=self.timeout, **kwargs)
        except requests.RequestException as exc:
            raise ApiError(
                f"Không kết nối được API tại {url}. "
                "Kiểm tra backend đã chạy chưa (npm start trong thư mục backend)."
            ) from exc

        if response.status_code >= 400:
            try:
                detail = response.json()
            except ValueError:
                detail = response.text
            raise ApiError(self._format_error(response.status_code, detail))

        if response.status_code == 204 or not response.content:
            return None
        return response.json()

    @staticmethod
    def _format_error(status: int, detail: Any) -> str:
        if isinstance(detail, dict):
            if detail.get("details"):
                parts = [
                    f"{item.get('field')}: {item.get('message')}"
                    for item in detail["details"]
                ]
                return f"Lỗi {status}: " + "; ".join(parts)
            return f"Lỗi {status}: {detail.get('error', detail)}"
        return f"Lỗi {status}: {detail}"

    def health(self) -> dict:
        return self._request("GET", "/api/health")

    def months(self) -> list[str]:
        return self._request("GET", "/api/months")["months"]

    def summary(self, month: str) -> dict:
        return self._request("GET", "/api/summary", params={"month": month})

    def insights(self, month: str) -> dict:
        return self._request("GET", "/api/insights", params={"month": month})

    def parse_quick(self, text: str) -> dict:
        return self._request("POST", "/api/transactions/quick-parse", json={"text": text})

    def transactions(self, **params: Any) -> dict:
        clean = {key: value for key, value in params.items() if value not in (None, "")}
        return self._request("GET", "/api/transactions", params=clean)

    def add_transaction(self, payload: dict) -> dict:
        return self._request("POST", "/api/transactions", json=payload)

    def delete_transaction(self, transaction_id: str) -> None:
        self._request("DELETE", f"/api/transactions/{transaction_id}")

    def categories(self) -> list[dict]:
        return self._request("GET", "/api/transactions/categories")

    def budgets(self, month: str) -> dict:
        return self._request("GET", "/api/budgets", params={"month": month})

    def save_budget(self, payload: dict) -> dict:
        return self._request("POST", "/api/budgets", json=payload)

    def delete_budget(self, budget_id: str) -> None:
        self._request("DELETE", f"/api/budgets/{budget_id}")

    def chat(self, message: str, history: list[dict], month: str | None = None) -> dict:
        payload = {"message": message, "history": history}
        if month:
            payload["month"] = month
        return self._request("POST", "/api/chat", json=payload)


def default_base_url() -> str:
    return os.getenv("API_BASE_URL", "http://localhost:5000")
