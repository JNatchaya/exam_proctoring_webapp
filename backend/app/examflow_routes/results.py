"""Student history, teacher results, reviews, and video routes."""
from __future__ import annotations

import re

from bson import ObjectId
from fastapi import APIRouter, Request, Response
from . import common

router = APIRouter()
# Student history, teacher results, and video playback
@router.get("/student/history")
def student_history(request: Request):
    user = common.current(request, "student")
    db = common.database()
    attempts = list(db.exam_attempts.find({"student": user["_id"]},
                    {"exam": 1, "started": 1, "submitted": 1, "score": 1, "questions": 1}).sort("started", -1))
    exam_ids = list({a["exam"] for a in attempts})
    exams = {e["_id"]: e["body"] for e in db.exam_exams.find({"_id": {"$in": exam_ids}}, {"body": 1})}
    history = []
    for a in attempts:
        exam = exams.get(a["exam"])
        submitted = a.get("submitted")
        expired = exam and common.now_ms() >= common.exam_deadline(a, exam)
        history.append({"id": a["_id"], "title": exam["title"] if exam else "ข้อสอบที่ไม่พร้อมใช้งาน",
                        "subject": exam.get("subject", "ทั่วไป") if exam else "",
                        "total": len(a["questions"]) if "questions" in a else exam.get("questionCount", len(exam["questions"])) if exam else None,
                        "started": a["started"], "submitted": submitted, "score": a.get("score") if submitted else None,
                        "status": "submitted" if submitted else "expired" if expired else "in_progress"})
    return history


@router.get("/results/{exam_id}")
def results(exam_id: str, request: Request):
    user = common.current(request, "teacher")
    db = common.database()
    if not db.exam_exams.find_one({"_id": exam_id, "owner": user["_id"]}):
        common.fail("ไม่มีสิทธิ์", 403)
    return [{"id": a["_id"], "name": a["name"], "email": a.get("student", ""), "total": len(a["questions"]) if "questions" in a else None, "questions": a.get("questions", []), "answers": a.get("answers", {}), "answerDurationsSec": a.get("answerDurationsSec", {}), "deviceMode": a.get("deviceMode", "pc"), "started": a["started"], "submitted": a["submitted"], "score": a.get("score"), "events": a["events"], "recordings": a.get("recordings", []), "recordingTimings": a.get("recordingTimings", []), "cameraRecordings": a["cameraRecordings"], "proctoringEvents": a["proctoringEvents"], "review": a.get("review", {"status": "pending"}), "reviews": a.get("reviews", {})} for a in db.exam_attempts.find({"exam": exam_id}).sort("started", -1)]


def video_response(obj, request: Request):
    """Serve a single byte range so browsers can seek in stored recordings."""
    headers = {"Cache-Control": "private, no-store", "Accept-Ranges": "bytes"}
    media_type = (obj.metadata or {}).get("content_type", "video/webm")
    try:
        size = obj.length
        requested = request.headers.get("range")
        if not requested:
            return Response(obj.read(), media_type=media_type, headers=headers)
        match = re.fullmatch(r"bytes=([0-9]*)-([0-9]*)", requested.strip())
        if not match or not any(match.groups()):
            return Response(status_code=416, headers={**headers, "Content-Range": f"bytes */{size}"})
        first, last = match.groups()
        if first:
            start = int(first)
            end = min(int(last), size - 1) if last else size - 1
        else:
            start, end = max(0, size - int(last)), size - 1
        if start > end or start >= size:
            return Response(status_code=416, headers={**headers, "Content-Range": f"bytes */{size}"})
        obj.seek(start)
        headers["Content-Range"] = f"bytes {start}-{end}/{size}"
        return Response(obj.read(end - start + 1), status_code=206, media_type=media_type, headers=headers)
    finally:
        obj.close()


@router.get("/video/{attempt_id}/{index}")
def screen_video(attempt_id: str, index: int, request: Request):
    user = common.current(request, "teacher")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id})
    if not attempt or not db.exam_exams.find_one({"_id": attempt["exam"], "owner": user["_id"]}):
        common.fail("ไม่มีสิทธิ์", 403)
    recordings = attempt.get("recordings", [])
    if index < 0 or index >= len(recordings):
        common.fail("ไม่พบคลิป", 404)
    obj = common.GridFSBucket(db, bucket_name="screen_clips").open_download_stream(ObjectId(recordings[index]))
    return video_response(obj, request)


@router.post("/review/{attempt_id}")
async def review_attempt(attempt_id: str, request: Request):
    user = common.current(request, "teacher")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id})
    if not attempt or not db.exam_exams.find_one({"_id": attempt["exam"], "owner": user["_id"]}):
        common.fail("ไม่มีสิทธิ์", 403)
    body = await request.json()
    status = body.get("status")
    if status not in ("pending", "normal", "misconduct"):
        common.fail("สถานะไม่ถูกต้อง")
    result = {"status": status, "updated": common.now_ms(), "reviewer": user["_id"]}
    db.exam_attempts.update_one({"_id": attempt_id}, {"$set": {"review": result}})
    return result


@router.post("/review/{attempt_id}/{clip_id}")
async def review(attempt_id: str, clip_id: str, request: Request):
    user = common.current(request, "teacher")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id})
    if not attempt or not db.exam_exams.find_one({"_id": attempt["exam"], "owner": user["_id"]}):
        common.fail("ไม่มีสิทธิ์", 403)
    is_clip = ObjectId.is_valid(clip_id) and clip_id in attempt.get("cameraRecordings", []) + attempt.get("recordings", [])
    is_event = re.fullmatch(r"event-[0-9]+", clip_id) and int(clip_id[6:]) < len(attempt.get("events", []))
    if not (is_clip or is_event):
        common.fail("ไม่พบคลิป", 404)
    body = await request.json()
    status = body.get("status")
    if status not in ("pending", "normal", "misconduct", "reviewed", "needs_followup"):
        common.fail("สถานะไม่ถูกต้อง")
    db.exam_attempts.update_one({"_id": attempt_id}, {"$set": {"reviews." + clip_id: {"status": status, "updated": common.now_ms()}}})
    return {"ok": True, "status": status}


@router.get("/camera/{attempt_id}/{index}")
def camera(attempt_id: str, index: int, request: Request):
    user = common.current(request, "teacher")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id})
    if not attempt or not db.exam_exams.find_one({"_id": attempt["exam"], "owner": user["_id"]}):
        common.fail("ไม่มีสิทธิ์", 403)
    if index < 0 or index >= len(attempt["cameraRecordings"]):
        common.fail("ไม่พบคลิป", 404)
    obj = common.GridFSBucket(db, bucket_name="review_clips").open_download_stream(ObjectId(attempt["cameraRecordings"][index]))
    return video_response(obj, request)

