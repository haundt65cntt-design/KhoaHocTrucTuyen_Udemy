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

4. To run the bundled NestJS backend separately, open another terminal at the repository root:

   ```powershell
   npm run dev:backend
   ```

The frontend runs at `http://localhost:3000`. The bundled NestJS API runs at `http://localhost:3001`; its `POST /auth/register` endpoint defaults to `HocVien` and accepts `vaiTro: "GiangVien"` for instructor registration. Public registration never accepts `maVaiTro` or the `Admin` role. Set `NEXT_PUBLIC_API_URL=http://localhost:3001` to connect the frontend to this API.

The database contract and generated Prisma files are under `src/prisma/`. The backend expects the contract tables to exist in Neon; it does not run schema-changing commands on startup. Registration creates the selected `HocVien` or `GiangVien` role on demand if it is missing.

## Student frontend demo

The cart, checkout, purchased-course list, lesson progress, and course review are frontend-only demo flows stored in this browser's `localStorage`, scoped by authenticated account ID. Student profile data is scoped the same way. Checkout creates a simulated order only; it does not charge a payment method or call a purchase API. Enter `HOC10` at checkout to preview the 10% demo discount. Legacy unscoped student data is not migrated because its account owner cannot be determined safely.

The demo profile (name, email, bio, and avatar) is stored separately under `udemy-student-profile-v1`. Demo certificates are available after every lesson in a purchased course is marked complete. The certificate page can be printed or saved as PDF through the browser's print dialog; it is not an accredited credential.
