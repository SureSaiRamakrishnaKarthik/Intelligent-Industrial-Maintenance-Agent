# Intelligent Industrial Maintenance Agent

Backend API that accepts natural-language industrial maintenance complaints, classifies them using an OpenAI-compatible LLM, validates the structured JSON output with Zod, and persists the results in PostgreSQL.

## Tech Stack
- **Node.js** + **TypeScript** (`strict: true`)
- **Express 5** (native async error handling)
- **PostgreSQL** (`pg` with parameterized SQL queries)
- **OpenAI-compatible LLM SDK** (`openai` — works with OpenAI, Gemini, Groq, OpenRouter, Ollama, etc.)
- **Zod** (environment, request payload, and LLM output validation)
- **Pino** (structured logging, pretty-printed in development)

## Project Structure
```text
src/
├── config/
│   ├── env.ts                  # Zod-validated environment configuration
│   ├── db.ts                   # PostgreSQL pool & connectivity check
│   └── logger.ts               # Pino logger configuration
├── db/
│   └── schema.sql              # complaints table DDL (UUID + CHECK constraints)
├── middleware/
│   └── errorHandler.ts         # AppError class & global Express 5 error handler
├── prompts/
│   └── classifyComplaint.ts    # System prompt & classification rubric
├── schemas/
│   └── complaint.schema.ts     # Zod schemas & TypeScript types
├── services/
│   ├── llm.service.ts          # OpenAI-compatible call, timeout & output validation
│   └── complaint.service.ts    # Parameterized PostgreSQL INSERT
├── controllers/
│   └── complaint.controller.ts # HTTP handler for POST /api/complaints
├── routes/
│   └── complaint.routes.ts     # Express router for /api/complaints
├── app.ts                      # Express app, /health, routes, error handler
└── server.ts                   # Entrypoint: DB check, listen, graceful shutdown
```

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
```
Update `.env` with your PostgreSQL credentials and OpenAI-compatible LLM settings:
- **OpenAI**: `LLM_BASE_URL=https://api.openai.com/v1`, `LLM_MODEL=gpt-4o-mini`
- **Google Gemini**: `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`, `LLM_MODEL=gemini-3.5-flash-lite`
- **Groq**: `LLM_BASE_URL=https://api.groq.com/openai/v1`, `LLM_MODEL=llama-3.3-70b-versatile`
- **Ollama (local)**: `LLM_BASE_URL=http://localhost:11434/v1`, `LLM_API_KEY=ollama`, `LLM_MODEL=llama3.2`

> `DB_PASSWORD` may be empty in `NODE_ENV=development` (for passwordless local Homebrew PostgreSQL) but is required when `NODE_ENV=production`.

### 3. Create the database and apply the schema
```bash
createdb maintenance_agent
psql -d maintenance_agent -f src/db/schema.sql
```

### 4. Run the server
```bash
# Development (watch mode)
npm run dev

# Typecheck & production build
npm run typecheck
npm run build
npm start
```

## API Endpoints

### `GET /health`
Returns service and PostgreSQL connectivity status (`200 OK` or `503 Service Unavailable`).
```json
{
  "status": "ok",
  "database": "connected"
}
```

### `POST /api/complaints`
Classifies a complaint and saves it to PostgreSQL.

**Request:**
```json
{
  "complaint": "The motor is vibrating heavily and producing unusual noise."
}
```

**Response (`201 Created`):**
```json
{
  "id": "0d02426d-0942-4da9-b551-ddc4a08a7400",
  "complaint": "The motor is vibrating heavily and producing unusual noise.",
  "category": "Mechanical",
  "priority": "High",
  "reason": "Severe vibration and unusual noise in a motor indicate an imminent mechanical breakdown or failure risk, requiring immediate attention.",
  "created_at": "2026-12-27T17:58:45.158Z"
}
```

**Allowed values:**
- `category`: `Electrical` | `Mechanical` | `Sensor` | `Unknown`
- `priority`: `Low` | `Medium` | `High`

**Error responses:**
- `400 Bad Request` (`INVALID_INPUT`, `INVALID_JSON`) — malformed JSON or missing/empty `complaint`
- `502 Bad Gateway` (`LLM_API_ERROR`, `INVALID_LLM_RESPONSE`) — upstream AI provider error, malformed JSON, or Zod schema mismatch
- `504 Gateway Timeout` (`LLM_TIMEOUT`) — LLM request exceeded `LLM_TIMEOUT_MS`
- `500 Internal Server Error` (`INTERNAL_SERVER_ERROR`) — unexpected server error (internal details logged only, never exposed)

## Quick Test
```bash
curl -i http://localhost:3000/health

curl -i -X POST http://localhost:3000/api/complaints \
  -H "Content-Type: application/json" \
  -d '{"complaint":"The motor is vibrating heavily and producing unusual noise."}'
```

## Design Highlights
- **Layered architecture** separating routes, controllers, services, prompts, schemas, middleware, and config.
- **Double validation with Zod** (incoming HTTP body + AI JSON output) plus matching PostgreSQL `CHECK` constraints.
- **Fail-fast config** validated at startup; never hardcodes secrets.
- **Parameterized SQL** (`$1, $2, $3, $4`) preventing SQL injection.
- **Predictable timeouts** (`maxRetries: 0` on the LLM client + explicit `LLM_TIMEOUT_MS`).
- **Graceful shutdown** on `SIGINT` and `SIGTERM` (HTTP server + `pg` pool).
