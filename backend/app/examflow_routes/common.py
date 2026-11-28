"""Shared helpers and resources used by ExamFlow API routes."""
from __future__ import annotations

import hashlib
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from threading import BoundedSemaphore, Lock

from fastapi import HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from gridfs import GridFSBucket
from pymongo import ReturnDocument
from pymongo.errors import PyMongoError
from ..database import database
from ..clip_analysis import MAX_BYTES, analyze_video, store_flagged_clip
logger = logging.getLogger("examflow")
clip_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="examflow-clips")
clip_capacity = BoundedSemaphore(12)
clip_result_lock = Lock()


def process_camera_clip(db, attempt_id: str, event_id: str, data: bytes, content_type: str):
    try:
        result = analyze_video(data, ".webm" if content_type == "video/webm" else ".mp4")
        clip_id = store_flagged_clip(data, content_type, attempt_id, result) if result["review_flags"] else None
        with clip_result_lock:
            attempt = db.exam_attempts.find_one({"_id": attempt_id})
            if not attempt:
                raise RuntimeError("Attempt no longer exists")
            event = {"id": event_id, "status": "analyzed", "reviewFlags": result["review_flags"],
                     "prediction": result["prediction"], "confidence": result["confidence"],
                     "riskFrames": result["risk_frames"],
                     "riskFrameTotal": result["risk_frame_total"],
                     "framesAnalyzed": result["frames_analyzed"],
                     "featureStats": result.get("feature_stats", {"frames": 0, "hits": {}}),
                     "segment": len(attempt.get("cameraRecordings", [])) if clip_id else -1}
            update = {"$set": {"proctoringEvents.$": event}}
            if clip_id:
                update["$push"] = {"cameraRecordings": clip_id}
            db.exam_attempts.update_one({"_id": attempt_id, "proctoringEvents.id": event_id}, update)
    except Exception:
        logger.exception("Camera clip processing failed for attempt %s", attempt_id)
        try:
            db.exam_attempts.update_one({"_id": attempt_id, "proctoringEvents.id": event_id},
                                        {"$set": {"proctoringEvents.$.status": "analysis_failed"}})
        except Exception:
            logger.exception("Could not record clip failure for attempt %s", attempt_id)
    finally:
        clip_capacity.release()


def now_ms():
    return int(time.time() * 1000)


def exam_deadline(attempt, exam_body):
    deadline = attempt["started"] + exam_body["minutes"] * 60000
    return min(deadline, exam_body["closesAt"]) if exam_body.get("closesAt") is not None else deadline


def check_exam_window(body):
    timestamp = now_ms()
    if body.get("opensAt") is not None and timestamp < body["opensAt"]:
        fail("ยังไม่ถึงเวลาเปิดสอบ", 403)
    if body.get("closesAt") is not None and timestamp >= body["closesAt"]:
        fail("ปิดรับการทำข้อสอบแล้ว", 403)


def digest(value: str):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password: str, salt: str):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 210000).hex()


def fail(message: str, status: int = 400):
    raise HTTPException(status_code=status, detail=message)


def current(request: Request, role: str | None = None):
    token = request.cookies.get("examflow_session", "")
    if not token:
        fail("กรุณาเข้าสู่ระบบก่อนใช้งาน", 401)
    db = database()
    session = db.exam_sessions.find_one({"_id": digest(token), "expires": {"$gt": now_ms()}})
    user = db.exam_users.find_one({"_id": session["user_id"]}) if session else None
    if not user:
        fail("กรุณาเข้าสู่ระบบก่อนใช้งาน", 401)
    expected_user = request.headers.get("x-examflow-user")
    if expected_user and expected_user != user["_id"]:
        fail("บัญชีผู้ใช้เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่", 409)
    if role and user["role"] != role:
        fail("บัญชีนี้ไม่มีสิทธิ์", 403)
    return user



def check_admission(db, exam, user):
    if exam["body"].get("acceptingAttempts", True) is False:
        fail("อาจารย์ปิดสอบแล้ว", 403)


def finalize_attempt(db, attempt_id, exam_body, forced=False):
    # Compare the answer snapshot so a concurrent save cannot lose points.
    while True:
        attempt = db.exam_attempts.find_one({"_id": attempt_id})
        if attempt.get("submitted") is not None:
            return attempt
        questions = attempt.get("questions", exam_body["questions"])
        score = sum(attempt.get("answers", {}).get(str(i)) == q["correct"] for i, q in enumerate(questions))
        result = db.exam_attempts.find_one_and_update(
            {"_id": attempt_id, "submitted": None, "answers": attempt.get("answers", {})},
            {"$set": {"submitted": now_ms(), "score": score, "forcedSubmitted": forced}},
            return_document=ReturnDocument.AFTER)
        if result:
            return result


def attempt_result(attempt, exam_body):
    return {"score": attempt["score"], "total": len(attempt.get("questions", exam_body["questions"])),
            "forcedSubmitted": attempt.get("forcedSubmitted", False)}

