"""Course setup and teacher exam-management routes."""
from __future__ import annotations

import re
import secrets
import uuid

from fastapi import APIRouter, Request
from pymongo.errors import DuplicateKeyError
from . import common

router = APIRouter()
# Teacher routes: courses and exam setup
@router.get("/courses")
def courses(request: Request):
    user = common.current(request, "teacher")
    return [{"id": c["_id"], "name": c["name"]}
            for c in common.database().exam_courses.find({"owner": user["_id"]}).sort("name", 1)]


@router.post("/courses")
async def create_course(request: Request):
    user = common.current(request, "teacher")
    body = await request.json()
    name = body.get("name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 120:
        common.fail("กรุณาระบุชื่อรายวิชาไม่เกิน 120 ตัวอักษร")
    name = " ".join(name.split())
    course_id = common.digest(user["_id"] + ":course:" + name.casefold())
    try:
        common.database().exam_courses.insert_one({"_id": course_id, "owner": user["_id"], "name": name, "created": common.now_ms()})
    except DuplicateKeyError:
        common.fail("มีรายวิชาชื่อนี้แล้ว", 409)
    return {"id": course_id, "name": name}


@router.get("/exams")
def exams(request: Request):
    user = common.current(request, "teacher")
    return [{"id": e["_id"], **e["body"], "code": e["code"], "created": e["created"]}
            for e in common.database().exam_exams.find({"owner": user["_id"]}).sort("created", -1)]


@router.post("/exams")
async def create_exam(request: Request):
    user = common.current(request, "teacher")
    body = await request.json()
    course_id = body.get("courseId")
    course = None
    if course_id is not None:
        if not isinstance(course_id, str):
            common.fail("รายวิชาไม่ถูกต้อง")
        course = common.database().exam_courses.find_one({"_id": course_id, "owner": user["_id"]})
        if not course:
            common.fail("ไม่พบรายวิชาหรือไม่มีสิทธิ์ใช้งาน", 403)
    questions = body.get("questions")
    device_mode = "pc"
    if not isinstance(body.get("title"), str) or not body["title"].strip() or len(body["title"]) > 200 or type(body.get("minutes")) is not int or not 1 <= body["minutes"] <= 180 or not isinstance(questions, list) or not 1 <= len(questions) <= 100:
        common.fail("ตรวจสอบชื่อข้อสอบ เวลา และคำถาม")
    opens_at, closes_at = body.get("opensAt"), body.get("closesAt")
    if any(value is not None and (type(value) is not int or not 0 < value <= 8640000000000000) for value in (opens_at, closes_at)):
        common.fail("วันเวลาเปิด–ปิดสอบไม่ถูกต้อง")
    if opens_at is not None and closes_at is not None and closes_at <= opens_at:
        common.fail("เวลาปิดสอบต้องอยู่หลังเวลาเปิดสอบ")
    random_questions = body.get("randomQuestions", False)
    shuffle_options = body.get("shuffleOptions", False)
    question_count = body.get("questionCount", len(questions)) if random_questions else len(questions)
    if type(random_questions) is not bool or type(shuffle_options) is not bool or type(question_count) is not int or not 1 <= question_count <= len(questions):
        common.fail("ตรวจสอบจำนวนข้อที่ต้องการสุ่ม")
    if sum(len(q.get("image", "")) for q in questions if isinstance(q, dict) and isinstance(q.get("image", ""), str)) > 8000000:
        common.fail("รูปภาพรวมมีขนาดใหญ่เกินไป")
    for q in questions:
        if not isinstance(q, dict) or not isinstance(q.get("text"), str) or not q["text"].strip() or not isinstance(q.get("options"), list) or len(q["options"]) != 4 or any(not isinstance(o, str) or not o.strip() for o in q["options"]) or type(q.get("correct")) is not int or not 0 <= q["correct"] < 4:
            common.fail("ตรวจสอบคำถามและตัวเลือก")
    for q in questions:
        image = q.get("image", "")
        if not isinstance(image, str) or len(image) > 1400000 or (image and not re.fullmatch(r"data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+", image)):
            common.fail("รูปคำถามต้องเป็น PNG, JPEG หรือ WebP ขนาดไม่เกิน 1 MB")
    exam_id = uuid.uuid4().hex
    code = secrets.token_hex(5).upper()
    common.database().exam_exams.insert_one({"_id": exam_id, "owner": user["_id"], "code": code,
                                     "body": {"title": body["title"], "courseId": course_id, "subject": course["name"] if course else str(body.get("subject", "ทั่วไป"))[:200], "minutes": body["minutes"], "deviceMode": device_mode, "opensAt": opens_at, "closesAt": closes_at, "questions": questions, "randomQuestions": random_questions, "questionCount": question_count, "shuffleOptions": shuffle_options}, "created": common.now_ms()})
    return {"id": exam_id, "code": code}


@router.post("/exams/{exam_id}/availability")
async def set_exam_availability(exam_id: str, request: Request):
    user = common.current(request, "teacher")
    body = await request.json()
    if type(body.get("acceptingAttempts")) is not bool:
        common.fail("สถานะเปิดรับเข้าสอบไม่ถูกต้อง")
    db = common.database()
    exam = db.exam_exams.find_one({"_id": exam_id, "owner": user["_id"]})
    if not exam:
        common.fail("ไม่พบข้อสอบหรือไม่มีสิทธิ์", 403)
    updates = {"acceptingAttempts": body["acceptingAttempts"]}
    if body["acceptingAttempts"] and ("opensAt" in body or "closesAt" in body):
        opens_at, closes_at = body.get("opensAt"), body.get("closesAt")
        if any(value is not None and (type(value) is not int or not 0 < value <= 8640000000000000) for value in (opens_at, closes_at)):
            common.fail("วันเวลาเปิด–ปิดสอบไม่ถูกต้อง")
        if opens_at is not None and closes_at is not None and closes_at <= opens_at:
            common.fail("เวลาปิดสอบต้องอยู่หลังเวลาเปิดสอบ")
        if closes_at is not None and closes_at <= common.now_ms():
            common.fail("กรุณากำหนดเวลาปิดสอบในอนาคต หรือเว้นว่างเพื่อไม่จำกัด")
        updates.update({"opensAt": opens_at, "closesAt": closes_at})
    result = db.exam_exams.update_one(
        {"_id": exam_id, "owner": user["_id"]},
        {"$set": {"body." + key: value for key, value in updates.items()}})
    if not result.matched_count:
        common.fail("ไม่พบข้อสอบหรือไม่มีสิทธิ์", 403)
    if body["acceptingAttempts"] is False:
        for attempt in db.exam_attempts.find({"exam": exam_id, "submitted": None}):
            common.finalize_attempt(db, attempt["_id"], exam["body"], forced=True)
    return updates



