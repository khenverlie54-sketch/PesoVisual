# Vercel entry point: runs the same FastAPI helper as server/main.py
# as a serverless function, so /api/* works on your Vercel site.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from server.main import app  # noqa: E402,F401
