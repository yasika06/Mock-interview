# AI Mock Interview

AI-powered mock interview platform with a React/Vite frontend and FastAPI backend.

## Live Demo
- **Frontend (Vercel):** https://mock-interview-kohl-psi.vercel.app

## Project Structure
- `frontend/` — React + Vite + Tailwind CSS
- `backend/` — FastAPI + SQLAlchemy + OpenAI API

## Local Development

### Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
