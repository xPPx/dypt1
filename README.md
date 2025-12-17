# DYPT1 - Your Personal Magic Soundboard

DYPT1 (Don't You Pay The 1?) is a web application that allows you to bring your favorite Magic: The Gathering cards to life. Search for any card, use generative AI to create unique and funny voice lines for its abilities, and build a personalized soundboard for your next game night. Never miss a trigger again!

## Features

- **Universal Card Search**: Utilizes the Scryfall API to allow searching for any Magic: The Gathering card ever printed.
- **AI-Powered Voice Generation**: Leverages Genkit and Google's Gemini models to generate witty, short phrases for card triggers and convert them into speech.
- **Personal Soundboard**: Save cards to your personal dashboard and manage the sounds associated with them.
- **Favorites**: Mark your most-used cards as favorites for quick access.
- **Secure Authentication**: Uses Firebase Authentication for easy and secure sign-in with Google.

## Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [ShadCN UI](https://ui.shadcn.com/)
- **AI/Generative**: [Genkit (Google)](https://firebase.google.com/docs/genkit) with Gemini models
- **Backend & Database**: [Firebase](https://firebase.google.com/) (Authentication, Firestore, Cloud Storage)

## Getting Started

Follow these instructions to get a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- [Node.js](https://nodejs.org/) (v20 or later)
- [npm](https://www.npmjs.com/) or a compatible package manager
- A Firebase project with Authentication, Firestore, and Storage enabled.
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/app/apikey).

### Installation & Setup

1.  **Clone the repository**
    ```bash
    git clone <repository-url>
    cd <repository-name>
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Configure Environment Variables**

    Create a `.env.local` file in the root of your project and add the following variables.

    ```bash
    # Firebase Configuration
    # You can get these from your Firebase project settings
    NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_firebase_project_id
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_firebase_storage_bucket
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_firebase_messaging_sender_id
    NEXT_PUBLIC_FIREBASE_APP_ID=your_firebase_app_id

    # Gemini API Key for Generative AI
    # Get this from Google AI Studio
    GEMINI_API_KEY=your_gemini_api_key
    ```
    
    > **Note:** When using Firebase Studio, the Firebase configuration is often handled automatically. You will still need to provide the `GEMINI_API_KEY`.

### Running the Application

1.  **Start the development server:**
    ```bash
    npm run dev
    ```
    This will start the Next.js application, typically on `http://localhost:9002`.

2.  **Start the Genkit development server (in a separate terminal):**
    This allows you to inspect and debug your AI flows.
    ```bash
    npm run genkit:dev
    ```
    The Genkit developer UI will be available at `http://localhost:4000`.

## Available Scripts

- `npm run dev`: Starts the Next.js application in development mode.
- `npm run build`: Builds the application for production.
- `npm run start`: Starts a production server.
- `npm run lint`: Runs ESLint to check for code quality issues.
- `npm run typecheck`: Runs the TypeScript compiler to check for type errors.
- `npm run genkit:dev`: Starts the Genkit development server.
- `npm run genkit:watch`: Starts the Genkit server in watch mode, restarting on file changes.
