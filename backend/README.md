# NestJS authentication API

The API uses the Prisma 8 contract at `../src/prisma/contract.prisma` and the Neon database configured by the repository-root `.env`.

## Run locally

From the repository root:

```powershell
npm install
npm run dev:backend
```

The API listens on `http://localhost:3001/api`. `GET /health` checks that the server is running. Authentication endpoints:

- `POST /auth/register/request-code` with `{ "name", "email", "password" }`
- `POST /auth/register/verify-code` with `{ "email", "code" }`
- `POST /auth/login` with `{ "email", "password" }`

Registration emails a six-digit code that expires after 10 minutes. Codes can be resent after 60 seconds; verification is limited to five attempts. A successful verification creates the account and sets an HttpOnly `access_token` cookie. The API validates inputs, hashes passwords, and gives new accounts the `HocVien` role. Pending verification codes are held in backend memory and are cleared if the backend restarts.

Use the root `.env.example` as a template. Never commit database credentials or `JWT_SECRET`.

For Gmail delivery, enable 2-Step Verification on the sending Google account and create an App Password. Put the Gmail address in `SMTP_USER` and the App Password in `SMTP_APP_PASSWORD` in the local root `.env`; do not use or share your normal Google password. Set `SMTP_FROM` to a sender name and that same Gmail address.
