# syntax=docker/dockerfile:1
# One image for web, Celery worker and Celery beat. PostgreSQL and Redis
# are external.

FROM node:24-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DJANGO_DEBUG=False

WORKDIR /app

# Bring in Node 24 binary so `npm run dev` can run in the final stage
COPY --from=frontend /usr/local/bin/node /usr/local/bin/node
COPY --from=frontend /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/ ./

COPY --from=frontend /frontend /app/frontend

# Restore static asset collection (including Django admin CSS)
RUN DJANGO_SECRET_KEY=build-only python manage.py collectstatic --noinput

RUN useradd --uid 10001 --no-create-home app \
    && chown -R 10001:10001 /app
USER 10001

EXPOSE 3000 8000

CMD ["sh", "-c", "cd /app/frontend && npm run dev -- --host 0.0.0.0 --port 3000 & python /app/manage.py runserver 0.0.0.0:8000"]