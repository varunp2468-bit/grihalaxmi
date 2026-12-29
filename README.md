# Grihalaxmi Agro Center  (React + Node.js + MySQL)

Same website, pages, roles and rules as the Flask version.

| Part | Technology | Folder |
|---|---|---|
| Frontend | React (JSX) + Vite | `frontend/` |
| Backend  | Node.js + Express  | `backend/`  |
| Database | MySQL 8 (or MariaDB 10.5+) | `database/schema.sql` |

## 1. First-time setup
1. Install Node.js 18+ and MySQL, and make sure MySQL is running.
2. `copy backend\.env.example backend\.env` and put your MySQL user/password in it.
3. From this folder:
   ```
   npm run install:all
   npm run db:init        # creates the "grihalaxmi" database and tables
   npm run build          # builds the React app
   npm start              # http://127.0.0.1:5000
   ```
   (On Windows, `start.bat` does the install/build/start steps for you, after step 2 and `npm run db:init`.)
4. Open http://127.0.0.1:5000. On first visit you create the Owner account (tick "Load the sample data" if you want the demo products and retailers).

## 2. Keeping your existing data
Your old `data.json` is copied to `database/data.json`. To move it into MySQL instead of using the sign-up screen:
```
npm run db:init
npm run db:import                 # or: npm run db:import -- path\to\data.json --force
```
Users keep their old passwords (the password format is the same one Flask used).

## 3. Developing
Run `npm run dev:backend` and `npm run dev:frontend` in two terminals and open http://localhost:5173
(the dev server forwards `/api` to port 5000).

## 4. Tests
`tests/test_selenium.py` is your original Selenium test, pointed at the Node server. It creates its own
`grihalaxmi_test` database, so your real data is not touched:
`python -m pytest tests/test_selenium.py -v`

## API (same as before)
`GET /api/status`, `POST /api/setup|login|logout`, `GET /api/data`, `POST /api/fertilizers|retailers|inward|outward|bills|users`,
`POST /api/unloading/:id/confirm`, `POST /api/users/:id/active`. Roles: OWNER, MANAGER, STAFF, BILLING (enforced on the server).

## Notes
- `backend/.env`: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `PORT`, `HOST`, `SESSION_SECRET`.
- The server listens on 127.0.0.1 only. Set `HOST=0.0.0.0` to let other computers on your network use it.
- Stock changes, bills and dispatches run inside MySQL transactions with row locks, so two people saving at once cannot oversell stock.
