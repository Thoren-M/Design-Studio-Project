const express = require('express');
const multer = require('multer');

const router = express.Router();

const supportedTypes = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 0
  },
  fileFilter(req, file, callback) {
    if (!supportedTypes.has(file.mimetype)) {
      return callback(
        new Error('Choose an MP3, WAV, FLAC, OGG, WebM, or M4A audio file.')
      );
    }

    callback(null, true);
  }
});

router.post('/api/transcribe', (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      message: 'Audio transcription is not configured on the server.'
    });
  }

  upload.single('audio')(req, res, async uploadError => {
    if (uploadError) {
      const message =
        uploadError.code === 'LIMIT_FILE_SIZE'
          ? 'The audio file must be 10 MB or smaller.'
          : uploadError instanceof multer.MulterError
            ? 'Upload one audio file using the audio field.'
            : uploadError.message;

      return res.status(400).json({ message });
    }

    if (!req.file || req.file.size === 0) {
      return res.status(400).json({
        message: 'Choose a non-empty audio file.'
      });
    }

    let ai;
    let uploadedFile;

    try {
      const { GoogleGenAI } = await import('@google/genai');

      ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          apiVersion: 'v1beta',
          timeout: 90000
        }
      });

      const mimeType = {
        'audio/mp3': 'audio/mpeg',
        'audio/x-wav': 'audio/wav',
        'audio/x-m4a': 'audio/mp4'
      }[req.file.mimetype] || req.file.mimetype;

      uploadedFile = await ai.files.upload({
        file: new Blob([req.file.buffer], { type: mimeType }),
        config: { mimeType }
      });

      if (!uploadedFile.uri) {
        throw new Error('Audio upload did not return a file URI.');
      }

      const response = await ai.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            uri: uploadedFile.uri,
            mime_type: uploadedFile.mimeType || mimeType
          }
        ]
      });

      const transcript = response.output_text?.trim();

      if (!transcript) {
        return res.status(422).json({
          message: 'No transcript was returned. Try a clearer recording.'
        });
      }

      return res.json({ transcript });
    } catch (error) {
      // Avoid logging credentials or the full upstream response.
      const status = Number(error.status || error.code);

      console.error(
        'Audio transcription failed. Status:',
        Number.isFinite(status) ? status : 'unknown'
      );

      if (status === 429) {
        return res.status(429).json({
          message: 'Gemini quota was reached. Check your API quota and try later.'
        });
      }

      return res.status(502).json({
        message:
          'Unable to transcribe audio. Check the API key, model access, and connection.'
      });
    } finally {
      if (ai && uploadedFile?.name) {
        try {
          await ai.files.delete({ name: uploadedFile.name });
        } catch {
          console.error('Could not remove the uploaded audio from Gemini.');
        }
      }
    }
  });
});

module.exports = router;