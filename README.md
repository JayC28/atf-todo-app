TaskFlow – ATF to-do-app

ATF AI Challenge Warm-Up

Project Overview

TaskFlow is a responsive web-based To-Do List application developed for the African Technology Forum (ATF) AI Challenge Web App Warm-Up Exercise.

It allows users to securely manage personal task lists, organise tasks and track outstanding work.

Live Application

https://atf-todo-app-675k.vercel.app/

Source Code

https://github.com/JayC28/atf-todo-app

Features

- User registration, login and logout.
- Persistent authentication sessions.
- Create, rename and delete task lists.
- Create, edit and delete tasks.
- Mark tasks as completed or reopen them.
- Track outstanding tasks.
- Persistent database storage.
- User-specific data access.
- Responsive interface for mobile and desktop devices.

Technology Stack

- React
- TypeScript
- Vite
- Supabase Authentication
- Supabase PostgreSQL
- PostgreSQL Row Level Security (RLS)
- Vercel
- GitHub

Hosting

The application is deployed on Vercel and accessible through a public HTTPS URL.

Local Setup

1. Clone the repository:
   
   "git clone https://github.com/JayC28/atf-todo-app.git"

2. Enter the project directory:
   
   "cd atf-todo-app"

3. Install dependencies:
   
   "npm install"

4. Create a ".env.local" file in the project root with:
   
   "VITE_SUPABASE_URL=https://inlurapokvqwsernofvk.supabase.co"
   
   "VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_UR5eUFMSd1lDAy7IfYggLw_blWh3WQR"

5. Start the development server:
   
   "npm run dev"

6. Open the local URL displayed by Vite.

Security and Data Privacy

Supabase Authentication manages user authentication. PostgreSQL Row Level Security policies are used to restrict access to user-specific lists and tasks.

Environment credentials must remain outside the public repository. Never commit actual secret values.

Testing

The application has undergone development testing covering authentication, list and task management, persistence and separation of user data.

Production login and previously stored data have also been verified. Team acceptance testing has been completed. The application has undergone functional testing, including authentication, task and list management, data persistence and user-data isolation.

Known Issues

No unresolved production-blocking issue has been confirmed at the time of this documentation. Additional issues identified during team testing will be documented here.

Team

- Project Lead / Product Owner
- Technical Lead / Systems Engineering
- Architecture and Design Review
- Medical Requirements and Usability Review
- Quality Assurance and Testing

Project Status

The application is publicly deployed and undergoing final team validation for the ATF AI Challenge Warm-Up submission.
