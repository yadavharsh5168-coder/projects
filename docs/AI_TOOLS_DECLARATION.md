# Declaration & AI Tools Used

## Declaration
I/we declare that CampusDrive was developed for the ABES Engineering College hackathon (Problem Statement 3) with zero paid services. External deployment links, roll number, and live Supabase credentials are kept in environment variables and are not fabricated.

## AI Tools Used
- **Google Antigravity (Gemini):** Used to architect the multi-tenant system, generate backend Express REST APIs, PostgreSQL schema/RLS migrations, React + Tailwind CSS frontend pages, automated test suite, architecture diagram, and documentation.
- **Optional Runtime AI Module:** Hugging Face Inference API (`facebook/bart-large-cnn`, free tier) when `HUGGINGFACE_API_KEY` is configured, with a pure-JavaScript local extractive summary and keyword-tagging fallback when no key is supplied.

## Verification Commitment
All core business rules—15 MB row-locked quota enforcement, 3-version auto-pruning and restoration, 10-minute SHA-256 hashed share links (404 invalid / 410 expired), magic-byte file signature checks, and cross-tenant isolation—are verified via automated tests in `backend/tests/campusdrive.test.js`.
