# syntax=docker/dockerfile:1
# One image for web (frontend:3000 + backend:8000), Celery worker, and Celery beat.
# PostgreSQL and Redis are external.

FROM node:24-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npx vite build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DJANGO_DEBUG=False

WORKDIR /app

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend /frontend/dist ./frontend_dist

# Collect static files (including Django admin CSS) during build
RUN DJANGO_SECRET_KEY=build-only python manage.py collectstatic --noinput

RUN useradd --uid 10001 --no-create-home app \
    && chown -R 10001:10001 /app
USER 10001

EXPOSE 3000 8000

# Serve built SPA on :3000 (with index.html fallback) and Gunicorn on :8000.
# If either process exits, terminate the other and exit with its status.
CMD ["sh", "-c", "\
  python -c 'import os, functools, http.server, socketserver; d=\"/app/frontend_dist\"; \
  class H(http.server.SimpleHTTPRequestHandler): \
    def translate_path(self, p): \
      clean=p.split(\"?\",1)[0].split(\"#\",1)[0]; \
      full=os.path.normpath(os.path.join(d, clean.lstrip(\"/\"))); \
      return full if (full.startswith(os.path.abspath(d)) and os.path.isfile(full)) else os.path.join(d, \"index.html\"); \
    def log_message(self, *a): pass; \
  socketserver.ThreadingTCPServer.allow_reuse_address=True; \
  socketserver.ThreadingTCPServer((\"0.0.0.0\", 3000), functools.partial(H, directory=d)).serve_forever()' & \
  FRONT_PID=$!; \
  gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 3 --access-logfile - & \
  BACK_PID=$!; \
  trap 'kill $FRONT_PID $BACK_PID 2>/dev/null; wait' TERM INT; \
  wait -n $FRONT_PID $BACK_PID; \
  CODE=$?; \
  kill $FRONT_PID $BACK_PID 2>/dev/null; \
  wait; \
  exit $CODE"]