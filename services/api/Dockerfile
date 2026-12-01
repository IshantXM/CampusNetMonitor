# syntax=docker/dockerfile:1
FROM python:3.13.7-slim
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,id=campusnet-python,target=/root/.cache \
    pip install uv==0.13.10 && UV_LINK_MODE=copy UV_HTTP_TIMEOUT=180 uv sync --locked --no-dev --python /usr/local/bin/python
COPY services/api/app ./app
COPY services/api/migrations ./migrations
COPY services/api/alembic.ini ./alembic.ini
COPY artifacts/mesh-model.json artifacts/mesh-evaluation.json ./artifacts/
ENV MODEL_DIR=/app/artifacts
USER 10001:10001
EXPOSE 8000
CMD ["sh", "-ec", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log --log-level ${LOG_LEVEL:-info}"]
