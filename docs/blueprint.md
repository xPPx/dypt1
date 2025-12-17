# **App Name**: DYPT1

## Core Features:

- User Authentication: Enable users to sign in with Google using Firebase Authentication and manage user sessions via React Context.
- Dashboard: Display user's saved card buttons fetched from Firestore, which playback audio and show transcription on click.
- Scryfall Card Search: Implement a search input that queries the Scryfall API to find Magic: The Gathering cards by name.
- Community Recordings: Display community submitted voice lines, hosted on Firebase, for the selected card and allow user to save to their dashboard.
- Microphone Recording: Capture audio via the MediaRecorder API, transcribe speech-to-text using the SpeechRecognition API and save it as a new card option.
- Audio File Upload: Allow users to upload .mp3 or .wav audio files, paired with a mandatory transcription text input, to use as voice lines, saving them to Firebase Storage and metadata to Firestore.
- Save Button Configuration: Store the user's custom soundboard button configurations in Firestore, linking card data, audio recordings, and optional custom labels.

## Style Guidelines:

- Primary color: Deep Indigo (#4B0082) evoking magic and mystery.
- Background color: Light gray (#F0F0F0), subtly tinted toward the indigo to visually connect with the primary, yet providing enough contrast.
- Accent color: Electric Violet (#8F00FF), significantly different in brightness and saturation, is used for interactive elements and highlights.
- Body and headline font: 'Inter', a grotesque-style sans-serif providing a clean and modern aesthetic.
- Use a set of consistent, minimalist icons from a library like FontAwesome or Material Icons for key actions like 'play,' 'record,' and 'save'.
- Mobile-first, grid-based layout optimized for various screen sizes.
- Subtle fade-in/out animations on card loads and audio playback.