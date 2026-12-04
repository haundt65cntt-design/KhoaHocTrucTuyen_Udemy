# Udemy learning platform

Frontend: Next.js, TypeScript, and MUI. Backend: NestJS and TypeScript. PostgreSQL is hosted on Neon and accessed through the Prisma 8 contract in `src/prisma/`.

## Local development

1. Copy `.env.example` to `.env` at the repository root.
2. Set `DATABASE_URL` to the group's Neon PostgreSQL connection string, replace `JWT_SECRET` with a private random secret, and configure `SMTP_USER` plus `SMTP_APP_PASSWORD` using a Google App Password. Never commit `.env` or share the App Password.
3. Install dependencies once from the repository root, then start the frontend:

   ```powershell
   npm install
   npm run dev
   ```

4. In another terminal at the repository root, start the backend:

   ```powershell
   npm run dev:backend
   ```

The frontend runs at `http://localhost:3000`; the API runs at `http://localhost:3001/api`. Registration sends an email verification code before creating the account. The API implements `POST /api/auth/register/request-code`, `POST /api/auth/register/verify-code`, and `POST /api/auth/login`. Authentication sessions are returned in an HttpOnly cookie.

The database contract and generated Prisma files are under `src/prisma/`. The backend expects the contract tables to exist in Neon; it does not run schema-changing commands on startup. Registration creates the `HocVien` role on demand if it is missing.

## Student frontend demo

The cart, checkout, purchased-course list, lesson progress, and course review are frontend-only demo flows stored in this browser's `localStorage` under `udemy-student-demo-v1`. Checkout creates a simulated order only; it does not charge a payment method or call a purchase API. Enter `HOC10` at checkout to preview the 10% demo discount. Data stays in the current browser and can be cleared by removing that local-storage entry.

The demo profile (name, email, bio, and avatar) is stored separately under `udemy-student-profile-v1`. Demo certificates are available after every lesson in a purchased course is marked complete. The certificate page can be printed or saved as PDF through the browser's print dialog; it is not an accredited credential.
