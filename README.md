# LifeOS
A digital operating system for my life. A place where different tools help me manage, learn, build, explore and grow.


## Setup

Needs Python 3.12, Node.js, and Redis (only for background tasks:
`sudo apt install redis-server`).

```bash
# Backend (from the project root)
python3 -m venv venv
venv/bin/pip install -r backend/requirements.txt
venv/bin/pip install --no-deps -r backend/requirements-nodeps.txt
cp backend/.env.example backend/.env   # first time only; then edit it
cd backend
../venv/bin/python manage.py migrate
../venv/bin/python manage.py createsuperuser
../venv/bin/python manage.py runserver

# Frontend (second terminal) - http://localhost:3000
cd frontend
npm install
npm run dev
```

Background tasks (from `backend/`, two more terminals):

```bash
../venv/bin/celery -A config worker -l info
../venv/bin/celery -A config beat -l info
```

## Environment variables (`backend/.env`)

Restart Django and Celery after changing any of them. Every one has a default
that works for local development.

| Variable | Default | What it does |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | insecure dev key | Set a long random value |
| `DJANGO_DEBUG` | `True` | Set `False` outside your own machine |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Host names Django accepts |
| `CORS_ALLOWED_ORIGINS` | ports 3000 and 5173 | Frontend addresses allowed |
| `JWT_ACCESS_MINUTES` / `JWT_REFRESH_DAYS` | `30` / `7` | Login lifetime |
| `DB_ENGINE` / `DB_NAME` | SQLite, `db.sqlite3` | Database; `django.db.backends.postgresql` for Postgres |
| `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_PORT` | empty | Postgres connection |
| `DB_CONN_MAX_AGE` | `0` | Seconds to reuse a database connection |
| `CSRF_TRUSTED_ORIGINS` | empty | e.g. `https://lifeos.example.com`, needed for admin login over HTTPS |
| `DJANGO_BEHIND_HTTPS_PROXY` | `False` | `True` behind an ingress that ends TLS and sets `X-Forwarded-Proto` |
| `FIELD_ENCRYPTION_KEY` | uses the secret key | Encrypts saved API keys |
| `AI_ALLOW_PRIVATE_HOSTS` | same as debug | Lets your HTTP tools and memory servers reach local addresses |
| `OPENROUTER_BASE_URL` | OpenRouter | Rarely needed |
| `AI_USE_CELERY` | `False` | `True` sends app tasks to the Celery worker; only while one runs |
| `AI_MAX_ATTEMPTS` | `4` | Tries per task, counting the first |
| `CELERY_BROKER_URL` | `redis://127.0.0.1:6379/0` | Redis address |
| `CELERY_TIMEZONE` | `Africa/Nairobi` | Schedule time zone |
| `EMAIL_HOST` | empty | Empty prints emails to the console |
| `EMAIL_PORT` / `EMAIL_USE_TLS` | `587` / `True` | Mail server connection |
| `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` | empty | Mail login (Gmail needs an app password) |
| `DEFAULT_FROM_EMAIL` | the mail user | Sender address |

Changing `FIELD_ENCRYPTION_KEY` (or `DJANGO_SECRET_KEY` while the former is
empty) makes saved API keys unreadable; enter them again in the app.

The frontend optionally reads `VITE_API_BASE_URL` (default `/api/v1`).

**OpenRouter and mem0 keys are not environment variables.** Enter them in the
app, under AI Assistant: **Settings** (OpenRouter) and **Memory** (mem0).

## Production (Kubernetes)

Set the variables through ConfigMaps and Secrets; no `.env` file is needed.

The `Dockerfile` builds one image with the frontend and backend. PostgreSQL
and Redis are external.

```bash
docker build -t lifeos .

# Once per release, e.g. a Job
python manage.py migrate

# Web, worker and beat deployments
gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 3
celery -A config worker -l info
celery -A config beat -l info          # exactly one replica
```

- Set `DJANGO_DEBUG=False`, `AI_USE_CELERY=True`, and give web, worker and
  beat the same secrets.
- Health probe: `/api/v1/health/`. Send a `Host` header that is listed in
  `DJANGO_ALLOWED_HOSTS`, or the probe gets HTTP 400.
- Point the ingress at the web deployment (port 8000) for all paths.
- In Kubernetes, set the worker and beat commands with `args`/`command`.

### Automatic builds

`.github/workflows/docker.yml` pushes to Docker Hub on every push to `main`
or `staging`, as `<user>/lifeos:<commit>-<branch>` and
`<user>/lifeos:latest-<branch>`. In GitHub, under **Settings → Secrets and
variables → Actions**, add `DOCKERHUB_USERNAME` and the secret
`DOCKERHUB_TOKEN` (a Docker Hub access token). Optionally set the variable
`IMAGE_NAME`.

## Agent memory

- **Built-in** (default): stored in this app's database and matched by
  keywords. Nothing to install or configure.
- **mem0**: matches by meaning. Create an API key at mem0.ai, then
  **Memory → Add memory → mem0 Platform**, paste it, and **Make default**.
  No package to install.

Before each task the agent looks up related memories. It saves facts when it
has the **Save to memory** tool; with mem0, **Learn from every run** also
extracts them automatically.
