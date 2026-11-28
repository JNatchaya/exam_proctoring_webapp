"""Login, registration, logout, and current-user routes."""
from __future__ import annotations

import hmac
import re
import secrets

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, RedirectResponse
from pymongo.errors import DuplicateKeyError
from . import common

router = APIRouter()
# Accounts and sessions


@router.post("/auth/{action}")
async def auth(action: str, request: Request):
    if action == "logout":
        return logout(request)
    db = common.database()
    body = await request.json()
    email = str(body.get("email", "")).strip().lower()
    password = body.get("password", "")
    min_password_length = 8 if action == "register" else 1
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254 or not isinstance(password, str) or not min_password_length <= len(password) <= 128:
        common.fail("กรุณากรอกอีเมลและรหัสผ่านให้ถูกต้อง")
    if action == "register":
        role = body.get("role")
        if role not in ("student", "teacher"):
            common.fail("กรุณาเลือกบทบาท")
        default_name = email.split("@", 1)[0]
        salt = secrets.token_hex(16)
        user = {
            "_id": email,
            "name": default_name,
            "role": role,
            "salt": salt,
            "password_hash": common.password_hash(password, salt),
        }
        try:
            db.exam_users.insert_one(user)
        except DuplicateKeyError:
            common.fail("อีเมลนี้มีบัญชีแล้ว", 409)
    elif action == "login":
        user = db.exam_users.find_one({"_id": email})
        if not user or not hmac.compare_digest(common.password_hash(password, user["salt"]), user["password_hash"]):
            common.fail("อีเมลหรือรหัสผ่านไม่ถูกต้อง", 401)
    else:
        common.fail("ไม่พบรายการ", 404)
    token = secrets.token_urlsafe(32)
    db.exam_sessions.insert_one({"_id": common.digest(
        token), "user_id": email, "expires": common.now_ms() + 86400000})
    response = JSONResponse({"user": {"email": user["_id"], "name": user.get(
        "name", email.split("@", 1)[0]), "role": user["role"]}})
    response.set_cookie("examflow_session", token, httponly=True,
                        samesite="lax", max_age=86400, secure=request.url.scheme == "https")
    return response


@router.get("/auth/logout")
@router.post("/auth/logout")
def logout(request: Request):
    token = request.cookies.get("examflow_session", "")
    if token:
        common.database().exam_sessions.delete_one(
            {"_id": common.digest(token)})
    response = RedirectResponse(
        "/login", status_code=303) if request.method == "GET" else JSONResponse({"ok": True})
    response.delete_cookie("examflow_session")
    return response


@router.get("/me")
def me(request: Request):
    user = common.current(request)
    return {"id": user["_id"], "name": user["name"], "role": user["role"]}
