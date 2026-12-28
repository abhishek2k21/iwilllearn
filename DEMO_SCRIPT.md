# iwilllearn — 5-Minute Government Funding Demo Script

**One-liner:** *Backend engineering in Hinglish + English, where every code snippet, SQL query, and production lab is CI-verified.*

## 0:00 – 0:45 | The Problem & Hook
- Millions of Indian engineering students and freshers understand logic fast in **Hinglish**, yet get filtered out in technical interviews conducted in **English**.
- Existing blogs/courses have outdated, unverified code snippets and zero hands-on production debugging.
- **On screen:** Open `https://abhishek2k21.github.io/iwilllearn/` (or local `index.html` backup) — highlight **587 chapters · 622 Java files · 38 courses** at a glance.

## 0:45 – 1:45 | Bilingual Learning + Zero-Lie CI Verification
- Open `course/spring/h2-and-postgres/` in **Hinglish** — show plain, spoken-Hindi intuition.
- Click the **English** toggle in the header — same URL, instant switch to interview-ready English.
- Point to the **CI-Verified ("Zero-Lie") badge** (`JDK 21 / SQL / CI`) — explain that every Java program, SQL query, and `api/` code reference (`:::code-ref`) is compiled and output-checked in CI before shipping.

## 1:45 – 2:30 | Interview Mode (90-Second Bridge)
- Open a pilot chapter (`course/system-design/caching/` or `consistent-hashing/`).
- Toggle **Interview Mode**: explanations hide, a **90-second timer** starts, and at the end it reveals **Junior vs. Senior** phrasing (*"Don't say X; say Y because Z"*).

## 2:30 – 3:45 | Live "Break & Fix" Production Lab (N+1 Queries)
- Open `labs/n-plus-one-queries/`:
  ```sh
  docker compose -f docker-compose.lab.yml up --build -d
  ./verify.sh   # -> FAIL: sqlQueries=11 for 10 orders
  patch -p1 < fix.patch
  docker compose -f docker-compose.lab.yml up --build -d
  ./verify.sh   # -> PASS: sqlQueries=1 (N+1 eliminated)
  ```
- Show how students reproduce real production bottlenecks (`11 queries → 1`) and fix them in 2 lines.

## 3:45 – 4:30 | 30-Min Interview Cram & Enterprise Backend
- Open `/cram/` — show how it ranks quiz mistakes and incomplete chapters into a **30-minute cram plan**, powered by **Java 21 + Spring Boot 3.4.1 + PostgreSQL 16 + Redis 7** (`GET /api/v1/cram`) with automatic **offline `localStorage` fallback** for zero-connectivity campuses.

## 4:30 – 5:00 | Open-Core Model & Funding Ask
- **Open-Core:** Content (`CC-BY-SA-4.0`) + code (`MIT`) stay open and one-command self-hostable (`docker compose up`).
- **Funding Ask:** Cloud sandbox infrastructure for browser-based Break & Fix lab execution + expanding vernacular tracks + college/campus cohort pilots across India.
