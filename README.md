# HindiTranslate AI — Hindi to English AI Translator

A modern, full-stack AI-powered Hindi-to-English translation web application built with **Node.js**, **Express**, the official **OpenAI Node.js SDK**, and **HTML5 / CSS3 / Vanilla JavaScript**.

---

## Features

- **Accurate AI Translation**: Translates Hindi sentences, paragraphs, and longer text into natural, grammatically correct English while preserving meaning and tone.
- **Unicode Hindi Support**: Full Devanagari input support (`यहाँ हिंदी में लिखें...`) with clean typography (`Inter` + `Noto Sans Devanagari`).
- **Swap Languages**: Toggle seamlessly between **Hindi → English** and **English → Hindi**.
- **Copy & Clear Controls**: One-click copy with confirmation, clear source, clear output, and clear both panels.
- **Translation History**: Automatically saved in browser `localStorage` — click any previous translation to restore it.
- **Dark & Light Theme**: Toggleable theme persisted in `localStorage`.
- **API Status Indicator**: Live backend connectivity & configuration status badge in the header (never exposes API keys).
- **Security & Validation**: Server-side input validation, character limit enforcement, rate limiting, and safe error handling without leaking credentials.

---

## Folder Structure

```text
hindi-english-translator/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── openai.js
│   │   ├── controllers/
│   │   │   └── translationController.js
│   │   ├── routes/
│   │   │   └── translationRoutes.js
│   │   ├── services/
│   │   │   └── translationService.js
│   │   └── server.js
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
│
├── frontend/
│   ├── assets/
│   │   └── logo.svg
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── app.js
│   │   └── translator.js
│   └── index.html
│
├── .gitignore
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** (v18 or higher recommended)
- **npm**
- An **OpenAI API key** from [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)

---

## Installation & Configuration

### 1. Install Backend Dependencies

From the `hindi-english-translator/backend` directory:

```bash
cd backend
npm install
```

*(Or from the root `hindi-english-translator` folder: `npm run install:backend`)*

### 2. Configure Your OpenAI API Key

Open `backend/.env` (or copy `backend/.env.example` to `backend/.env`) and replace `your_openai_api_key` with your real OpenAI API key:

```env
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxx
OPENAI_MODEL=gpt-4o-mini
PORT=5000
ALLOWED_ORIGINS=
MAX_TEXT_LENGTH=5000
```

> **Security Note:** Never put your OpenAI API key in any `frontend/` file and never commit `backend/.env` to Git. `backend/.env` is already listed in `.gitignore`.

### 3. Run the Application

From `hindi-english-translator/backend`:

```bash
# Development mode (auto-restarts on file changes)
npm run dev

# Or standard production mode
npm start
```

*(Or from the root `hindi-english-translator` folder: `npm run dev` or `npm start`)*

### 4. Open in Browser

Express serves both the API and the frontend automatically. Open:

```text
http://localhost:5000
```

Check the top-right status badge in the header:
- **API Connected** (green): Backend is running and `OPENAI_API_KEY` is configured.
- **API Key Needed** (amber): Backend is running, but `backend/.env` still has the placeholder key.
- **API Offline** (red): Backend server is not running.

---

## API Documentation

### 1. Health Check

**`GET /api/health`**

Checks whether the backend API is running and whether an OpenAI API key is configured on the server.

**Response (`200 OK`)**
```json
{
  "success": true,
  "message": "Translation API is running",
  "apiKeyConfigured": true,
  "maxTextLength": 5000
}
```

### 2. Translate Text

**`POST /api/translate`**

**Request Headers**
```http
Content-Type: application/json
```

**Request Body**
```json
{
  "text": "मुझे अंग्रेजी सीखनी है।",
  "sourceLanguage": "Hindi",
  "targetLanguage": "English"
}
```

**Success Response (`200 OK`)**
```json
{
  "success": true,
  "translatedText": "I want to learn English."
}
```

**Error Responses**

- `400 Bad Request` — Empty text, text exceeding `MAX_TEXT_LENGTH`, invalid language pair, or malformed JSON:
```json
{
  "success": false,
  "error": "Please enter some text to translate."
}
```

- `401 Unauthorized` — Invalid `OPENAI_API_KEY`:
```json
{
  "success": false,
  "error": "Invalid OpenAI API key. Please verify OPENAI_API_KEY in backend/.env and restart the server."
}
```

- `429 Too Many Requests` — Rate limit or OpenAI quota exceeded:
```json
{
  "success": false,
  "error": "OpenAI rate limit reached. Please wait a few seconds and try again."
}
```

- `503 Service Unavailable` — Missing API key or OpenAI network failure:
```json
{
  "success": false,
  "error": "OpenAI API key is not configured. Please add your OPENAI_API_KEY in backend/.env and restart the server."
}
```
