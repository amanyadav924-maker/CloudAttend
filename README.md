# CloudAttend

CloudAttend is a college attendance management application built with React, Vite, Firebase Authentication, and Cloud Firestore. Admin, faculty, and student accounts use real Firebase Authentication; the application does not provide demo logins or localStorage-backed records.

## Local frontend setup (Node.js 24+)

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set the Firebase Web App values.
3. Copy `.env.local.example` to `.env.local` and configure one server-side Firebase Admin credential format as described below. This file is ignored by Git.
4. Run `npm run dev` for frontend work, or run `vercel dev` to exercise the Vercel API function locally.

Student registration uses Firebase Authentication and creates its student profile directly in Firestore. Email-verification completion requires the `/api/student-registration` Vercel function, so `npm run dev` alone cannot complete registration. Do not put service-account credentials in `.env`, the Vite bundle, or any `VITE_*` variable.

## Firebase setup

1. Create a Firebase project and enable **Email/Password** in Authentication.
2. Add the deployed app's host (and `localhost` for development) to Firebase Authentication's authorized domains.
3. Create Cloud Firestore and deploy the rules in `firestore.rules`.
4. Create an initial Admin Authentication account and, using a trusted Firebase Console session, create `users/{authUid}` with `uid`, `name`, `email`, and `role: "admin"`. Never create an Admin through public registration.
5. Student self-registration is open: a visitor supplies their name, email, and password, then verifies their email. No pre-existing `students` record or admission number is required. Registration creates a UID-linked student record; Admins can add optional academic details such as roll number and department later.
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

Open registration creates the Firebase Authentication account and atomically creates `users/{uid}` plus `students/{uid}` through narrowly scoped Firestore rules. The assigned role is always `student`; the client cannot create or change admin/faculty roles. The API verifies the authenticated email before finalizing the profile. It also retains completion support for registrations staged by older versions of the app.

Admin-created student accounts remain supported and also require email verification. Admin and faculty accounts continue to use their existing Firestore role profiles. A missing or malformed server-side service-account setting causes registration to fail explicitly; existing authenticated dashboards do not fall back to demo data.

## Firestore data and access

- `users/{uid}` holds the identity and role profile. A signed-in user can create only their own constrained student profile; privileged role changes remain administrator-controlled.
- `students/{studentId}` holds the student record and its Auth `userId` link. Self-registration can create only the signed-in user's UID-linked record; only Admins can update or delete student records.
- `faculty`, `subjects`, and `attendance` retain the existing application structure.
- `studentRegistrationPending/{uid}` is server-only.

### Multi-tenant foundation (Phase 1)

New institution-owned data is scoped under `institutions/{institutionId}`:

- The institution document contains only public institution details and its approval state. Institution creation, approval, activation, and suspension are server-managed.
- `institutions/{institutionId}/members/{uid}` records `uid`, `institutionId`, `role`, and `status`. Membership writes are server-managed; the role must match the user's `users/{uid}` profile.
- `departments`, `courses`, `semesters`, `subjects`, `classes`, `enrollments`, `attendanceSessions`, `attendanceRecords`, and `notifications` are institution subcollections. Each record must include an `institutionId` equal to its path's institution ID.
- A user can access tenant data only with an active membership in an active institution. Tenant admins can manage only their institution's academic catalog and enrollments. Attendance sessions, attendance records, and notifications cannot be written directly by clients; trusted server endpoints will own those operations.
- `superAdmin` and `collegeAdmin` roles are not available through public registration. Bootstrap or change privileged roles only through a trusted operator or secured Admin SDK endpoint.

**Migration status:** the existing dashboards still use the legacy top-level `students`, `faculty`, `subjects`, and `attendance` collections. They remain intact for backward compatibility and have not yet been migrated to institution-scoped paths. Do not onboard another real institution or treat the legacy collections as tenant-isolated until the data migration and tenant-aware dashboard phases are complete.

Students need a verified Firebase email and a correctly linked profile to read their own legacy student and attendance records. Existing Admin and Faculty access remains supported. Deploy rules changes with `firebase deploy --only firestore:rules`; Firebase Admin SDK requests bypass Firestore rules and must remain server-side.

## Features

- Role-aware Admin, Faculty, and Student dashboards.
- Admin student, faculty, subject, and account management.
- Faculty attendance recording with deterministic student/subject/date IDs to prevent duplicate class-date records.
- Student attendance summaries, subject percentages, history, and a warning below 75%.
- Attendance analytics, CSV report export, responsive layout, and cloud persistence.
- Open student email/password registration, email verification, sign-in, and password reset.

## Build and hosting

Run `npm run build` to create the Vite production bundle in `dist`. Vercel can host the Vite frontend and the Node.js registration function together. Firebase Hosting can host the static frontend, but it does not run the Vercel `/api` function; use a compatible serverless deployment for that endpoint or provide an equivalent trusted backend before enabling student self-registration.
