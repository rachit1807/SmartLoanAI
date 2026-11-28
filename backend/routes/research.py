import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from dependencies import require_admin


router = APIRouter(
    prefix="/admin/research",
    tags=["Research"],
    dependencies=[Depends(require_admin)],
)

REPORT_PATH = Path(__file__).resolve().parent.parent / "research" / "benchmark_metrics.json"


@router.get("/benchmark")
def get_public_benchmark():
    """Return the committed reproducible benchmark without touching the live model."""
    try:
        return json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=503, detail="The research benchmark is temporarily unavailable.") from exc
