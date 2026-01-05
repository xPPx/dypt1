import dotenv from 'dotenv';
import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';

dotenv.config({ path: '.env.local' });

export const ai = genkit({
  plugins: [googleAI()],
});
