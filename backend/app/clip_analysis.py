"""Authenticated clip analysis adapter for ExamFlow's proctoring service contract."""
from __future__ import annotations

import os
import secrets
import io
import math
import json
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from gridfs import GridFSBucket
from pymongo.errors import PyMongoError

from .database import database

router = APIRouter()
MAX_BYTES = 20 * 1024 * 1024
MAX_SECONDS = 30
MAX_ANALYSIS_SECONDS = 20
MAX_ANALYSIS_FRAMES = 20
FRAME_WINDOW_SIZE = 5
CONSECUTIVE_FRAME_THRESHOLD = 3
MAX_SOURCE_FRAMES = 1800
FEATURE_ALERT_RATIOS = {
    "multiple_people": 0.50,
    "no_face": 0.50,
    "head_turn": 0.50,
    "object_phone": 0.20,
    "object_book": 0.40,
    "head_tilted": 0.50,
    "gaze_away": 0.50,
}
FEATURE_DETECTION_CODES = {
    "multiple_people": ("multiple_people",),
    "no_face": ("no_face",),
    "head_turn": ("head_turned", "head_turned_strong"),
    "object_phone": ("object_phone",),
    "object_book": ("object_book",),
    "head_tilted": ("head_tilted",),
    "gaze_away": ("gaze_away",),
}


# Observed frame signals, not feature attribution for the classifier's decision.
OBSERVATION_FLAGS = {
    "flag_multi_person": "multiple_people", "flag_no_face": "no_face",
    "flag_look_away_strong": "head_turned_strong", "flag_look_away": "head_turned",
    "flag_head_pitch": "head_tilted", "flag_gaze_away": "gaze_away",
    "flag_hand_mouth": "hand_near_mouth", "flag_hand_face": "hand_near_face",
    **{f"flag_{name}": f"object_{name}" for name in
       ("phone", "book", "laptop", "tv", "remote")},
}


def frame_observations(record: dict) -> list[str]:
    return [code for flag, code in OBSERVATION_FLAGS.items() if record.get(flag) == 1]


def analyze_video(data: bytes, suffix: str) -> dict:
    import av
    from .main import extract_observations, predict_image

    risk_frames = 0
    feature_hits = Counter()
    frame_series = []
    analyzed = 0
    try:
        with av.open(io.BytesIO(data), mode="r") as container:
            stream = container.streams.video[0]
            fps = float(stream.average_rate or 5)
            if not math.isfinite(fps) or fps <= 0 or fps > 240:
                fps = 5.0
            start_time = None
            last_time = -1.0
            next_sample = 0.0
            sample_interval = 1.0
            for index, frame in enumerate(container.decode(stream)):
                if index >= MAX_SOURCE_FRAMES or frame.width * frame.height > 12_000_000:
                    raise HTTPException(status_code=413, detail="Video exceeds frame limits")
                timestamp = float(frame.time) if frame.time is not None else index / fps
                if not math.isfinite(timestamp):
                    raise HTTPException(status_code=422, detail="Invalid video timestamp")
                if start_time is None:
                    start_time = timestamp
                timestamp -= start_time
                if timestamp < last_time or timestamp > MAX_SECONDS:
                    raise HTTPException(status_code=422, detail="Video duration or timestamp is invalid")
                last_time = timestamp
                # Use a fixed timestamp schedule, not random sampling: one frame
                # at 0, 1, 2, ... 19 seconds.
                if timestamp >= MAX_ANALYSIS_SECONDS:
                    break
                if timestamp + 1e-6 < next_sample:
                    continue
                bgr_frame = frame.to_ndarray(format="bgr24")
                result = predict_image(bgr_frame)
                extracted = extract_observations(bgr_frame)
                object_detections = json.loads(extracted.get("objects", "[]"))
                phone_confidence = max(
                    (float(item[1]) for item in object_detections
                     if len(item) > 1 and item[0] == "phone"),
                    default=0.0,
                )
                analyzed += 1
                risk_frames += result["prediction"] == "risk_flag"
                frame_observations_set = set(extracted.get("observations", [])) & set(OBSERVATION_FLAGS.values())
                feature_hits.update(frame_observations_set)
                frame_series.append({
                    "index": analyzed,
                    "time_s": round(timestamp, 2),
                    "observations": sorted(frame_observations_set),
                    "phone_confidence": phone_confidence,
                })
                next_sample += sample_interval
                if analyzed >= MAX_ANALYSIS_FRAMES:
                    break
    except (av.FFmpegError, IndexError, OSError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Video cannot be decoded") from exc
    if not analyzed:
        raise HTTPException(status_code=422, detail="Video contains no readable frames")
    clip_duration = min(MAX_ANALYSIS_SECONDS, max(0.0, last_time + 1 / fps))
    feature_windows = {}
    for feature, codes in FEATURE_DETECTION_CODES.items():
        matches = [any(code in frame["observations"] for code in codes) for frame in frame_series]
        windows = []
        run_start = None
        for index, matched in enumerate(matches + [False]):
            if (feature == "object_phone" and not matched and run_start is not None
                    and index < len(matches) - 1 and matches[index + 1]):
                continue
            if matched and run_start is None:
                run_start = index
            if not matched and run_start is not None:
                run_length = index - run_start
                minimum_run = 1 if feature == "object_phone" else CONSECUTIVE_FRAME_THRESHOLD
                if run_length >= minimum_run:
                    windows.append({
                        "round": run_start // FRAME_WINDOW_SIZE + 1,
                        "frame_start": run_start + 1,
                        "frame_end": min(index, len(frame_series)),
                        "time_s": frame_series[run_start]["time_s"],
                        "consecutive": run_length,
                    })
                run_start = None
        required_hits = math.ceil(len(frame_series) * FEATURE_ALERT_RATIOS[feature])
        has_enough_hits = (
            sum(matches) > 0 if feature == "object_phone"
            else sum(matches) >= required_hits
        )
        has_long_enough_run = bool(windows)
        feature_windows[feature] = (
            windows if has_enough_hits and has_long_enough_run else []
        )

    # Turn each continuous window into a small event record for the review UI.
    # Confidence here describes how consistently the signal appeared in the
    # sampled frames during that event, not the importance of the event.
    feature_labels = {
        "multiple_people": "พบหลายคน",
        "no_face": "ไม่พบใบหน้า",
        "head_turn": "หันหน้าออกด้านข้าง",
        "object_phone": "พบโทรศัพท์",
        "object_book": "พบหนังสือ",
        "head_tilted": "ก้ม/เงยหน้า",
        "gaze_away": "สายตาเบน",
    }
    events = []
    for feature, windows in feature_windows.items():
        codes = FEATURE_DETECTION_CODES[feature]
        for window in windows:
            first_frame = window["frame_start"] - 1
            last_frame = window["frame_end"] - 1
            event_frames = frame_series[first_frame:last_frame + 1]
            found_frames = sum(
                any(code in frame["observations"] for code in codes)
                for frame in event_frames
            )
            start_time = event_frames[0]["time_s"]
            end_time = min(
                event_frames[-1]["time_s"] + sample_interval,
                clip_duration,
            )
            is_phone = feature == "object_phone"
            events.append({
                "type": "phone_visible" if is_phone else feature,
                "label": feature_labels[feature],
                "start_time_s": start_time,
                "end_time_s": end_time,
                "duration_s": round(max(0.0, end_time - start_time), 2),
                "count": 1,
                "confidence": round(
                    max((frame["phone_confidence"] for frame in event_frames), default=0.0)
                    if is_phone else found_frames / len(event_frames), 2
                ),
                "confidence_source": "yolo_detection" if is_phone else "temporal_consistency",
                "severity": "high" if is_phone else "review",
            })

    # A phone and diverted gaze in the same sampled frame is a possible
    # interaction signal. It is a reason to review, not proof of misconduct.
    interaction_indices = [
        index for index, frame in enumerate(frame_series)
        if "object_phone" in frame["observations"] and "gaze_away" in frame["observations"]
    ]
    interaction_groups = []
    for index in interaction_indices:
        if not interaction_groups or index > interaction_groups[-1][-1] + 1:
            interaction_groups.append([index])
        else:
            interaction_groups[-1].append(index)
    for group in interaction_groups:
        first_frame = frame_series[group[0]]
        last_frame = frame_series[group[-1]]
        start_time = first_frame["time_s"]
        end_time = min(last_frame["time_s"] + sample_interval, clip_duration)
        events.append({
            "type": "possible_phone_interaction",
            "label": "อาจใช้โทรศัพท์ร่วมกับการเบนสายตา",
            "start_time_s": start_time,
            "end_time_s": end_time,
            "duration_s": round(max(0.0, end_time - start_time), 2),
            "count": 1,
            "confidence": round(max(frame["phone_confidence"] for frame in
                                     (frame_series[i] for i in group)), 2),
            "confidence_source": "phone_detection_with_diverted_gaze",
            "severity": "high",
        })
    events.sort(key=lambda event: (event["start_time_s"], event["type"]))

    # A clip is sampled as 20 time-series frames. Require a strong majority
    # of classifier risk predictions and at least 3 consecutive feature frames.
    model_high_risk = analyzed >= 5 and risk_frames >= math.ceil(analyzed * 0.8)
    observations = []
    if feature_windows["head_turn"]:
        observations.append("prolonged_head_turn")
    observations.extend(feature for feature in (
        "multiple_people", "no_face", "object_phone", "object_book", "head_tilted", "gaze_away"
    ) if feature_windows[feature])
    flagged = bool(observations)
    # The classifier alone was producing near-universal alerts; require a
    # persistent/strong visual signal before a clip enters the review list.
    # A phone sighting alone must not be treated as proof of cheating.
    other_behavior_found = any(
        feature_windows[feature]
        for feature in FEATURE_DETECTION_CODES if feature != "object_phone"
    )
    high_risk = model_high_risk and flagged and other_behavior_found
    flagged_times = []
    if feature_windows["head_turn"]:
        flagged_times.append(feature_windows["head_turn"][0]["time_s"])
    flagged_times.extend(
        feature_windows[feature][0]["time_s"]
        for feature in ("multiple_people", "no_face", "object_phone", "object_book", "head_tilted", "gaze_away")
        if feature_windows[feature]
    )
    first_flag_time = round(min(flagged_times), 1) if flagged_times else 0.0
    flags = ([{"time_s": first_flag_time, "label": "cheating" if high_risk else "suspicious",
               "confidence": risk_frames / analyzed,
               "observations": observations}] if flagged else [])
    return {"status": "analyzed", "prediction": "risk_flag" if flagged else "normal",
            "confidence": risk_frames / analyzed, "risk_frames": risk_frames,
            "risk_frame_total": risk_frames,
            "review_flags": flags,
            "frames_analyzed": analyzed,
            "feature_stats": {
                "frames": analyzed,
                "hits": dict(feature_hits),
                "series": frame_series,
                "windows": feature_windows,
                "events": events,
                "event_count": len(events),
                "duration_s": round(clip_duration, 2),
            },
            "model_version": "mobilenet_original_2class"}


async def read_clip(request: Request) -> tuple[bytes, str, str]:
    token = os.getenv("PROCTORING_API_TOKEN", "")
    if not token:
        raise HTTPException(status_code=503, detail="Analysis service is not configured")
    auth = request.headers.get("authorization", "")
    if not secrets.compare_digest(auth, "Bearer " + token):
        raise HTTPException(status_code=401, detail="Unauthorized")
    content_type = request.headers.get("content-type", "").split(";", 1)[0].lower()
    if content_type not in ("video/webm", "video/mp4"):
        raise HTTPException(status_code=415, detail="Only WebM and MP4 are supported")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_BYTES:
            raise HTTPException(status_code=413, detail="Video exceeds the upload limit")
    if not data:
        raise HTTPException(status_code=400, detail="Video is empty")
    return bytes(data), content_type, ".webm" if content_type == "video/webm" else ".mp4"


@router.post("/analyze")
async def analyze(request: Request) -> dict:
    data, _, suffix = await read_clip(request)
    return await run_in_threadpool(analyze_video, data, suffix)


def store_flagged_clip(data: bytes, content_type: str, attempt_id: str, result: dict) -> str:
    bucket = GridFSBucket(database(), bucket_name="review_clips")
    file_id = bucket.upload_from_stream(
        "review-clip", data,
        metadata={"attempt_id": attempt_id, "content_type": content_type,
                  "created_at": datetime.now(timezone.utc), "analysis": result},
    )
    return str(file_id)


@router.post("/analyze-and-store")
async def analyze_and_store(request: Request) -> dict:
    data, content_type, suffix = await read_clip(request)
    attempt_id = request.headers.get("x-attempt-id", "")
    if not attempt_id or len(attempt_id) > 100 or not all(c.isalnum() or c in "-_" for c in attempt_id):
        raise HTTPException(status_code=400, detail="Invalid attempt ID")
    result = await run_in_threadpool(analyze_video, data, suffix)
    if not result["review_flags"]:
        return {**result, "clip_id": None}
    try:
        clip_id = await run_in_threadpool(store_flagged_clip, data, content_type, attempt_id, result)
    except (PyMongoError, RuntimeError) as exc:
        raise HTTPException(status_code=503, detail="Could not store the flagged clip") from exc
    return {**result, "clip_id": clip_id}
