# CloudAttend

CloudAttend is a responsive college attendance management application built with React, Vite, Firebase Authentication, and Cloud Firestore. It runs immediately in **local demo mode** when Firebase environment variables are not present; demo records persist in the browser's localStorage.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints. On the sign-in page, choose an Admin, Faculty, or Student demo account. Demo changes are stored locally in the browser.

## Enable Firebase

1. Create a Firebase project and enable **Email/Password** in Authentication.
2. Create a Cloud Firestore database and publish the rules in `firestore.rules`.
3. Copy `.env.example` to `.env` and set the six `VITE_FIREBASE_*` values from your Firebase web app configuration.
4. Create the initial Firebase Authentication admin account in the Firebase Console, then create `users/{authUid}` in Firestore with `role: "admin"`, `name`, and `email`. This trusted bootstrap step prevents users from granting themselves Admin privileges.
5. Sign in as that Admin and open **Users** to provision Student and Faculty email/password accounts and link each account to an existing student or faculty record. An existing Admin may also provision additional Admin profiles. Passwords are sent only to Firebase Authentication and are never saved in Firestore.

The app switches to Cloud Firestore/Auth only when all required Firebase environment values are present. Cloud sign-in and role profiles are restored from Firebase Auth and Firestore; the role is never trusted from localStorage. Removing a user's CloudAttend profile revokes app access but does not delete their Firebase Authentication account; delete that account separately in Firebase Console if required. Do not place service-account credentials in this Vite application.

The Firebase Web App configuration is not present in this workspace. Copy `.env.example` to `.env`, add your project's web app values, and restart Vite to enable cloud mode. Until then, the app uses local demo mode and does not create Firebase accounts.

## Features

- Role-aware Admin, Faculty, and Student views.
- Admin student, faculty, and subject create/edit/delete management, plus Firebase user provisioning and role access management.
- Faculty attendance register with date/subject selection, editing, and duplicate-safe deterministic IDs.
- Student attendance summaries, subject percentages, history, and a warning below 75%.
- Attendance analytics, CSV report export, responsive layout, and localStorage-backed demo mode.
- Firestore rules restrict role profiles to Admins, scope attendance access by role, and require deterministic attendance document IDs to prevent duplicate class-date records.

## Firebase Hosting

Build with `npm run build`, then initialize Firebase Hosting with `dist` as the public directory and SPA rewrites enabled. Deploy using `firebase deploy` after selecting your Firebase project.
