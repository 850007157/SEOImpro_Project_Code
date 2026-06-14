# ⚡ SEO Pro — Professional SEO Analysis Platform

NZSE Capstone project 2026

## 🏗️ Project Structure

```
seo-analyser-pro/
├── backend/          # Node.js + Express API
│   ├── src/
│   │   ├── index.js          # Server entry point
│   │   ├── routes/
│   │   │   ├── auth.js       # Auth endpoints
│   │   │   └── analyse.js    # SEO analysis endpoints
│   │   ├── services/
│   │   │   ├── seoService.js # Core SEO analysis engine
│   │   │   └── aiService.js  # Gemini AI integration
│   │   ├── middleware/
│   │   │   └── auth.js       # JWT middleware
│   │   └── models/
│   │       ├── db.js         # MySQL connection pool
│   │       └── migrate.js    # DB schema migration
│   ├── .env.example
│   └── package.json
│
└── frontend/         # React + Vite SPA
    ├── src/
    │   ├── App.jsx
    │   ├── pages/
    │   │   ├── HomePage.jsx
    │   │   ├── AnalysisPage.jsx  # Main SEO analyser
    │   │   ├── DashboardPage.jsx
    │   │   ├── HistoryPage.jsx
    │   │   ├── LoginPage.jsx
    │   │   ├── RegisterPage.jsx
    │   │   └── ProfilePage.jsx
    │   ├── components/
    │   │   ├── Layout.jsx
    │   │   ├── ScoreRing.jsx
    │   │   ├── MetricCard.jsx
    │   │   └── IssueItem.jsx
    │   ├── hooks/
    │   │   └── useAuth.jsx
    │   └── services/
    │       └── api.js
    └── package.json
```

## 🚀 Quick Setup

### 1. Prerequisites
- Node.js 18+
- MySQL 8.0+
- A Gemini API key (free at https://aistudio.google.com)

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your MySQL credentials and Gemini API key

# Run database migrations
npm run migrate

# Start development server
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

### 4. Access the App

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **Health check**: http://localhost:5000/api/health

## ⚙️ Environment Variables (backend/.env)

```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=seo_pro

JWT_SECRET=your_super_secret_key_change_this
JWT_EXPIRES_IN=7d

GEMINI_API_KEY=your_gemini_api_key

FRONTEND_URL=http://localhost:5173
```

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/password` | Change password |

### Analysis
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/analyse` | Run SEO analysis |
| GET | `/api/analyse/history` | User's history |
| GET | `/api/analyse/:id` | Get single analysis |
| DELETE | `/api/analyse/:id` | Delete analysis |
| GET | `/api/analyse/stats/overview` | Dashboard stats |

## ✅ Features

- **50+ SEO checks** across meta, content, technical, and social
- **AI-powered insights** via Google Gemini
- **Animated SEO score** ring with sub-scores
- **SERP preview** — see how your page looks in Google
- **Social preview** — Open Graph & Twitter Card
- **Keyword density** analysis table
- **Headings structure** visualiser
- **Technical checks**: HTTPS, robots.txt, sitemap, schema
- **User accounts** with JWT authentication
- **Analysis history** with pagination
- **Rate limiting** & security headers

## 🛠️ Production Deployment

```bash
# Backend
NODE_ENV=production npm start

# Frontend
npm run build
# Serve /dist with nginx or any static host
```

For production, also:
1. Change `JWT_SECRET` to a long random string
2. Set `FRONTEND_URL` to your domain
3. Use environment-specific MySQL credentials
4. Set up HTTPS on your server
