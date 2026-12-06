# CloudAttend

CloudAttend is a college attendance management application built with React, Vite, Firebase Authentication, and Cloud Firestore. Admin, faculty, and student accounts use real Firebase Authentication; the application does not provide demo logins or localStorage-backed records.

## Local frontend setup (Node.js 24+)

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set the Firebase Web App values.
3. Copy `.env.local.example` to `.env.local` and configure one server-side Firebase Admin credential format as described below. This file is ignored by Git.
4. Run `npm run dev` for frontend work, or run `vercel dev` to exercise the Vercel API function locally.

Student registration requires the `/api/student-registration` Vercel function, so `npm run dev` alone cannot complete registration. Do not put service-account credentials in `.env`, the Vite bundle, or any `VITE_*` variable.

## Firebase setup

1. Create a Firebase project and enable **Email/Password** in Authentication.
2. Add the deployed app's host (and `localhost` for development) to Firebase Authentication's authorized domains.
3. Create Cloud Firestore and deploy the rules in `firestore.rules`.
4. Create an initial Admin Authentication account and, using a trusted Firebase Console session, create `users/{authUid}` with `uid`, `name`, `email`, and `role: "admin"`. Never create an Admin through public registration.
5. In Firebase Console, create student records in `students` with a unique `rollNo`, canonical `name`, and university `email`. Student registration requires the entered email to match the existing record. Existing record IDs are preserved and linked; registration never writes attendance data.
6. Configure the Vite variables in `.env` (locally) and in Vercel project settings:

   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

7. Configure Firebase Admin credentials for the Vercel function. The simplest format is one server-only variable containing the Base64-encoded complete service-account JSON:

   ```dotenv
   FIREBASE_ADMIN_SERVICE_ACCOUNT_BASE64=<base64-encoded-service-account-json>
   ```

   To encode the downloaded service-account JSON locally on Windows PowerShell, run the following with its actual local path (the file itself does not need to be changed or uploaded):

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\service-account.json"))
   ```

   Alternatively, configure these three individual server-only variables from the same service account:

   ```dotenv
   FIREBASE_PROJECT_ID=your-firebase-project-id
   FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@your-firebase-project-id.iam.gserviceaccount.com
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n<private-key-body>\n-----END PRIVATE KEY-----\n"
   ```

   For local `vercel dev`, put the selected format in the project-root `.env.local`. For deployment, add the same variable(s) in **Vercel Project → Settings → Environment Variables** for every environment you use (Production, Preview, and Development). The service account's `project_id` (or `FIREBASE_PROJECT_ID` when using individual fields) must match `VITE_FIREBASE_PROJECT_ID`. For the Base64 option, the JSON must include `project_id`, `client_email`, and `private_key`; the server validates and decodes it before initializing the Admin SDK. The private key may contain escaped `\n` or real line breaks. Raw JSON may also be supplied as `FIREBASE_ADMIN_SERVICE_ACCOUNT` or `FIREBASE_SERVICE_ACCOUNT_KEY`. Never prefix Admin variables with `VITE_`, put Admin credentials in `.env`, or commit service-account files. If using Base64, set only `FIREBASE_ADMIN_SERVICE_ACCOUNT_BASE64`; it takes precedence over the JSON and individual-field alternatives. Redeploy after changing Vercel environment variables.
8. Deploy the site and API function to Vercel. Vercel serves `api/student-registration.js` at `/api/student-registration`.

The API uses the Admin SDK to stage a registration against one unique student `rollNo`, verify the university email matches the record, and reject records already linked to another account. The student record and `users/{uid}` profile are atomically linked only after Firebase Authentication confirms the email. Pending registration data is stored in `studentRegistrationPending` and is inaccessible to client SDKs; it is removed when registration completes. The resulting role is always `student`; the public API has no privileged-role assignment action.

Admin-created student accounts remain supported and also require email verification. Admin and faculty accounts continue to use their existing Firestore role profiles. A missing or malformed server-side service-account setting causes registration to fail explicitly; existing authenticated dashboards do not fall back to demo data.

## Firestore data and access

- `users/{uid}` holds the trusted role profile. Clients cannot create or change role profiles except through an authenticated Admin account.
- `students/{studentId}` holds the existing university record and its Auth `userId` link.
- `faculty`, `subjects`, and `attendance` retain the existing application structure.
- `studentRegistrationPending/{uid}` is server-only.

Students need a verified Firebase email and a correctly linked profile to read their own student and attendance records. Students cannot edit their profile, admission number, or attendance. Faculty attendance access is limited to subjects assigned to their faculty profile. Deploy `firestore.rules` whenever its policy changes; Admin SDK requests bypass Firestore rules and must remain server-side.

## Features

- Role-aware Admin, Faculty, and Student dashboards.
- Admin student, faculty, subject, and account management.
- Faculty attendance recording with deterministic student/subject/date IDs to prevent duplicate class-date records.
- Student attendance summaries, subject percentages, history, and a warning below 75%.
- Attendance analytics, CSV report export, responsive layout, and cloud persistence.
- Student email/password registration, email verification, sign-in, and password reset.

## Build and hosting

Run `npm run build` to create the Vite production bundle in `dist`. Vercel can host the Vite frontend and the Node.js registration function together. Firebase Hosting can host the static frontend, but it does not run the Vercel `/api` function; use a compatible serverless deployment for that endpoint or provide an equivalent trusted backend before enabling student self-registration.
