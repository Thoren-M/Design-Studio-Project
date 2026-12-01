# StudyNest - Group 6

An integrated Angular application with Flashcards, Assignment Manager,
and Content Library. All three components share one Express backend
and MongoDB database. Content Library also uses Gemini to transcribe
audio recordings into study notes.

## Team

- Thoren Moore: Flashcards
- Trinity Miller: Assignment Manager
- Yugandhar Varma Vegesna: Content Library

## Project location

From the repository root, open:

Varma_ContentLibrary/StudyNest_M2

Run all commands below from this application folder.

## Requirements

- Node.js 24 and npm
- MongoDB Atlas access for Milestone 3
- A Gemini API key with access to the transcription model
- Available ports: 3000 for Express and 4200 for Angular

Local MongoDB on port 27017 can be used for local development.

## Environment setup

Create a `.env` file in the application folder, beside `package.json`.

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:ENCODED_PASSWORD@CLUSTER_HOST/studynest
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Replace all placeholders with your connection details and API key.
URL-encode special characters in the MongoDB username or password.

For Atlas access:
1. Obtain database credentials and the cluster connection string.
2. Have your current public IP added to the Atlas IP Access List.
3. Set MONGODB_URI in your local .env file.

Never commit .env, API keys, passwords, or connection strings
containing credentials. Keep the Gemini key on the backend.

Without MONGODB_URI, the backend uses:

mongodb://127.0.0.1:27017/studynest

Without GEMINI_API_KEY, transcription returns a configuration error.

Restart the backend after changing .env.

## Start the backend

```powershell
npm ci --prefix server
node server/server.js
```

The backend runs at http://localhost:3000.

## Start the frontend

Open a second terminal in the application folder:

```powershell
npm ci
npx ng serve --port 4200
```

Open http://localhost:4200.

Keep both terminals running.

## Navigation

- /flashcards
- /assignments
- /content-library

The default page is Content Library.

## Features

### Flashcards

- Create cards with front and back text
- View saved cards
- Edit and update cards
- Delete cards with confirmation

### Assignment Manager

- Create assignments with a title, course, description, due date,
  and completion status
- View saved assignments
- Edit and update assignments
- Delete assignments

### Content Library

- Create materials with a title, course, and notes
- View and refresh saved materials
- Search by title, course, or notes
- Clear searches and view result counts
- View a message when no materials match
- Edit and update materials
- Delete materials with confirmation
- Transcribe audio with Gemini
- Review and edit transcripts before adding them to notes
- Save reviewed notes in MongoDB Atlas

## Gemini audio transcription

The Express backend uses @google/genai and the
gemini-3.5-transcribe model. Multer handles audio uploads.

Usage:
1. Choose an MP3, WAV, FLAC, OGG, WebM, or M4A recording, up to 10 MB.
2. Click Transcribe Audio.
3. Review and edit the returned transcript.
4. Click Add Transcript to Notes.
5. Enter a material title and course.
6. Click Save Material.

Audio is sent to Google for transcription. Transcripts may contain
recognition errors, so review the text before saving.

The application saves the reviewed notes to Atlas when Save Material
is clicked. The recording itself is not stored in MongoDB.
The backend attempts to delete the uploaded file from Gemini
after processing.

The interface displays transcription progress and errors.
The backend handles missing configuration, invalid uploads,
quota errors, and upstream API failures.

## Database collections

All three components use the same database connection.

- cards: Flashcards
- assignments: Assignment Manager
- materials: Content Library

Use the Atlas configuration for Milestone 3 verification.

## API endpoints

These collection endpoints support GET and POST.
Individual records support PUT and DELETE at /:id.

- /cards
- /api/assignments
- /api/materials

Audio transcription:
- POST /api/transcribe
- Request: multipart/form-data with an audio field
- Successful response: JSON containing transcript

## Verification commands

```powershell
npx ng test --watch=false
npx ng build
npm audit
npm audit --prefix server
```

## Verification results

Earlier baseline verification:
- 7 tests passed across 5 test files.
- Production build succeeded.
- Frontend dependency audit reported 0 vulnerabilities.

Milestone 3 verification:
- Production build succeeded after Gemini integration.
- Backend dependency audit reported 0 vulnerabilities after
  installing the Gemini SDK and Multer.
- Content Library search tested by title, course, and notes,
  including no-match results and clearing searches.
- Required-field validation and backend error recovery tested.
- Shared navigation tested across all three components.
- Create, read, update, and delete workflows exercised through
  the integrated application for all three components.
- Creation, updates, and deletion verified directly in Atlas
  for all three components.
- WAV and M4A recordings successfully returned transcripts.
- A recorded voice clip correctly transcribed:
  "MongoDB Atlas stores our course notes in the cloud."
- Transcript editing and transfer to notes verified.
- Saved transcript content verified in the Atlas materials collection.
- Backend-unavailable transcription error and recovery tested.
- Browser Network panel confirmed POST /api/transcribe returned
  HTTP 200 with the transcript in the JSON response.

The earlier automated test results predate Gemini integration.

## Remaining submission work

- Prepare the final group report and testing tables.
- Prepare the group demonstration video.
- Complete team review of the proposed feature scope.

## Repository

https://github.com/Thoren-M/Design-Studio-Project