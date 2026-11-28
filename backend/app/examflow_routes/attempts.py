"""Student admission, exam attempts, answers, and recording routes."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Request
from pymongo import ReturnDocument
from . import common
from ..exam_questions import attempt_questions

router = APIRouter()
@router.get("/attempt/{attempt_id}/status")
def attempt_status(attempt_id: str, request: Request):
    user = common.current(request, "student")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id, "student": user["_id"]})
    if not attempt:
        common.fail("ไม่พบการสอบหรือไม่มีสิทธิ์", 403)
    exam = db.exam_exams.find_one({"_id": attempt["exam"]})
    if exam["body"].get("acceptingAttempts", True) is False and attempt.get("submitted") is None:
        attempt = common.finalize_attempt(db, attempt_id, exam["body"], forced=True)
    return {"submitted": attempt.get("submitted"),
            **(common.attempt_result(attempt, exam["body"]) if attempt.get("submitted") is not None else {})}


@router.post("/join")
async def join(request: Request):
    user = common.current(request, "student")
    body = await request.json()
    exam = common.database().exam_exams.find_one({"code": str(body.get("code", "")).strip().upper()})
    if not exam:
        common.fail("ไม่พบรหัสข้อสอบ", 404)
    common.check_exam_window(exam["body"])
    common.check_admission(common.database(), exam, user)
    return {"opensAt": exam["body"].get("opensAt"), "closesAt": exam["body"].get("closesAt"), "id": exam["_id"], "title": exam["body"]["title"], "minutes": exam["body"]["minutes"], "count": exam["body"].get("questionCount", len(exam["body"]["questions"])), "deviceMode": "pc"}


@router.post("/start")
async def start(request: Request):
    user = common.current(request, "student")
    body = await request.json()
    mode = "pc"
    if body.get("cameraConsent") is not True or not str(body.get("name", "")).strip():
        common.fail("กรอกชื่อและยืนยันความยินยอม")
    db = common.database()
    exam = db.exam_exams.find_one({"_id": body.get("exam")})
    if not exam:
        common.fail("ไม่พบข้อสอบ", 404)
    common.check_exam_window(exam["body"])
    common.check_admission(db, exam, user)
    attempt_id = common.digest(exam["_id"] + ":" + user["_id"])
    attempt = db.exam_attempts.find_one_and_update({"_id": attempt_id}, {"$setOnInsert": {"exam": exam["_id"], "student": user["_id"], "name": str(body["name"])[:120], "deviceMode": mode, "started": common.now_ms(), "answers": {}, "questions": attempt_questions(exam["body"]), "events": [], "recordings": [], "cameraRecordings": [], "proctoringEvents": [], "submitted": None}}, upsert=True, return_document=ReturnDocument.AFTER)
    latest_exam = db.exam_exams.find_one({"_id": exam["_id"]})
    if latest_exam["body"].get("acceptingAttempts", True) is False:
        common.finalize_attempt(db, attempt_id, latest_exam["body"], forced=True)
        common.fail("อาจารย์ปิดสอบแล้ว", 403)
    if attempt["submitted"]:
        common.fail("คุณส่งข้อสอบนี้แล้ว", 409)
    if attempt.get("deviceMode", "pc") != mode:
        common.fail("การสอบนี้เริ่มด้วยอุปกรณ์อีกโหมด กรุณาเลือกโหมดเดิม", 409)
    return {"id": attempt_id, "deviceMode": attempt.get("deviceMode", "pc"), "deadline": common.exam_deadline(attempt, exam["body"]), "answers": attempt["answers"], "answerDurationsSec": attempt.get("answerDurationsSec", {}), "questions": [{k: v for k, v in q.items() if k != "correct"} for q in attempt.get("questions", exam["body"]["questions"])]}


def student_attempt(request: Request, attempt_id: str, allow_recent_submission: bool = False, allow_submitted: bool = False):
    user = common.current(request, "student")
    db = common.database()
    attempt = db.exam_attempts.find_one({"_id": attempt_id, "student": user["_id"]})
    if not attempt or (not allow_submitted and attempt.get("submitted") is not None and
                       (not allow_recent_submission or common.now_ms() - attempt["submitted"] > 120000)):
        common.fail("ไม่พบการสอบหรือไม่มีสิทธิ์", 403)
    return db, attempt, db.exam_exams.find_one({"_id": attempt["exam"]})


def store_screen_clip(db, attempt_id: str, data: bytes, content_type: str, timing: dict | None = None) -> str:
    bucket = common.GridFSBucket(db, bucket_name="screen_clips")
    file_id = bucket.upload_from_stream("screen-clip", data, metadata={"attempt_id": attempt_id, "content_type": content_type, "created_at": common.now_ms()})
    try:
        push = {"recordings": str(file_id)}
        if timing:
            push["recordingTimings"] = {"id": str(file_id), **timing}
        result = db.exam_attempts.update_one({"_id": attempt_id}, {"$push": push})
        if result.matched_count != 1:
            raise RuntimeError("Attempt no longer exists")
    except Exception:
        bucket.delete(file_id)
        raise
    return str(file_id)


@router.post("/attempt/{attempt_id}/{action}")
async def attempt_action(attempt_id: str, action: str, request: Request):
    db, attempt, exam = student_attempt(request, attempt_id, allow_recent_submission=action in ("camera", "camera-failure", "record", "record-failure"), allow_submitted=action == "submit")
    if action == "record-failure":
        db.exam_attempts.update_one({"_id": attempt_id}, {"$push": {"events": {"type": "อัปโหลดคลิปหน้าจอไม่สำเร็จ", "time": common.now_ms()}}})
        return {"ok": True}
    if action == "camera-failure":
        db.exam_attempts.update_one({"_id": attempt_id}, {"$push": {"proctoringEvents": {"status": "analysis_failed", "reviewFlags": [], "segment": -1}}})
        return {"ok": True}
    if action == "camera" and attempt.get("deviceMode", "pc") != "pc":
        common.fail("โหมดมือถือไม่ใช้กล้อง", 403)
    if action in ("camera", "record"):
        content_type = request.headers.get("content-type", "").split(";", 1)[0]
        if content_type not in ("video/webm", "video/mp4"):
            common.fail("ชนิดวิดีโอไม่รองรับ", 415)
        data = bytearray()
        async for chunk in request.stream():
            data.extend(chunk)
            if len(data) > common.MAX_BYTES:
                common.fail("คลิปมีขนาดใหญ่เกินไป", 413)
        if not data:
            common.fail("คลิปว่าง")
        if action == "record":
            try:
                timing = None
                start_header = request.headers.get("x-clip-start")
                end_header = request.headers.get("x-clip-end")
                if start_header and end_header:
                    try:
                        start, end = int(start_header), int(end_header)
                    except ValueError:
                        common.fail("Invalid clip timing")
                    if not 0 < start <= end <= common.now_ms() + 60000:
                        common.fail("Invalid clip timing")
                    timing = {"start": start, "end": end}
                await common.run_in_threadpool(store_screen_clip, db, attempt_id, bytes(data), content_type, timing)
            except (common.PyMongoError, RuntimeError) as exc:
                common.logger.exception("Screen clip storage failed for attempt %s", attempt_id)
                raise HTTPException(status_code=503, detail="บันทึกคลิปหน้าจอไม่สำเร็จ") from exc
            return {"ok": True}
        if not common.clip_capacity.acquire(blocking=False):
            common.fail("คิววิเคราะห์เต็ม กรุณาลองส่งคลิปใหม่", 503)
        event_id = uuid.uuid4().hex
        try:
            db.exam_attempts.update_one({"_id": attempt_id}, {"$push": {"proctoringEvents": {"id": event_id, "status": "processing", "reviewFlags": [], "segment": -1}}})
            common.clip_executor.submit(common.process_camera_clip, db, attempt_id, event_id, bytes(data), content_type)
        except Exception:
            common.clip_capacity.release()
            db.exam_attempts.update_one({"_id": attempt_id, "proctoringEvents.id": event_id}, {"$set": {"proctoringEvents.$.status": "analysis_failed"}})
            raise
        return {"ok": True, "status": "processing"}
    body = await request.json()
    if action == "event":
        db.exam_attempts.update_one({"_id": attempt_id}, {"$push": {"events": {"type": str(body.get("type", ""))[:120], "time": common.now_ms()}}})
        return {"ok": True}
    if action == "answers":
        if exam["body"].get("acceptingAttempts", True) is False:
            common.finalize_attempt(db, attempt_id, exam["body"], forced=True)
            common.fail("อาจารย์ปิดสอบแล้ว", 409)
        if common.now_ms() >= common.exam_deadline(attempt, exam["body"]):
            common.fail("หมดเวลาสอบแล้ว", 409)
        answers = body.get("answers", {})
        if not isinstance(answers, dict) or any(not str(k).isdigit() or int(k) >= len(attempt.get("questions", exam["body"]["questions"])) or type(v) is not int or not 0 <= v <= 3 for k, v in answers.items()):
            common.fail("คำตอบไม่ถูกต้อง")
        answer_durations = body.get("answerDurationsSec", {})
        question_count = len(attempt.get("questions", exam["body"]["questions"]))
        if not isinstance(answer_durations, dict) or any(
            not str(k).isdigit()
            or int(k) >= question_count
            or not isinstance(v, (int, float))
            or isinstance(v, bool)
            or v < 0
            for k, v in answer_durations.items()
        ):
            common.fail("เวลาตอบไม่ถูกต้อง")
        saved = db.exam_attempts.update_one(
            {"_id": attempt_id, "submitted": None},
            {"$set": {"answers": answers, "answerDurationsSec": answer_durations}},
        )
        if not saved.matched_count:
            common.fail("การสอบสิ้นสุดแล้ว", 409)
        return {"ok": True}
    if action == "submit":
        result = common.finalize_attempt(db, attempt_id, exam["body"], forced=exam["body"].get("acceptingAttempts", True) is False)
        if body.get("analysisIncomplete") is True:
            db.exam_attempts.update_one({"_id": attempt_id}, {"$push": {"proctoringEvents": {"status": "analysis_failed", "reviewFlags": [], "segment": -1}}})
        return common.attempt_result(result, exam["body"])
    common.fail("ไม่พบรายการ", 404)



