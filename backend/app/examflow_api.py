"""ExamFlow API entry point.

Routes live in examflow_routes/, grouped by feature. This module combines them
under the existing /api prefix so the public URLs stay unchanged.
"""
from fastapi import APIRouter

from .examflow_routes import accounts, attempts, results, teacher
from .examflow_routes.results import video_response

router = APIRouter(prefix="/api")
router.include_router(accounts.router)
router.include_router(teacher.router)
router.include_router(attempts.router)
router.include_router(results.router)
