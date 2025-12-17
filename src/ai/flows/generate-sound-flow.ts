'use server';
/**
 * @fileOverview A flow to generate a sound for a Magic: The Gathering card.
 *
 * - generateSound - A function that handles the sound generation process.
 * - GenerateSoundInput - The input type for the generateSound function.
 * - GenerateSoundOutput - The return type for the generateSound function.
 */

import { ai } from '@/ai/genkit';
import { z, listModels } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import wav from 'wav';
import { ModelReference } from 'genkit/model';

// Define available voices for variety
const voices = [
    'achernar', 'achird', 'algenib', 'algieba', 'alnilam', 'aoede', 'autonoe', 
    'callirrhoe', 'charon', 'despina', 'enceladus', 'erinome', 'fenrir', 'gacrux', 
    'iapetus', 'kore', 'laomedeia', 'leda', 'orus', 'puck', 'pulcherrima', 
    'rasalgethi', 'sadachbia', 'sadaltager', 'schedar', 'sulafat', 'umbriel', 
    'vindemiatrix', 'zephyr', 'zubenelgenubi'
];

// Helper to convert PCM audio buffer to WAV base64 string
async function toWav(
    pcmData: Buffer,
    channels = 1,
    rate = 24000,
    sampleWidth = 2
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const writer = new wav.Writer({
        channels,
        sampleRate: rate,
        bitDepth: sampleWidth * 8,
      });
  
      const bufs: any[] = [];
      writer.on('error', reject);
      writer.on('data', function (d) {
        bufs.push(d);
      });
      writer.on('end', function () {
        resolve(Buffer.concat(bufs).toString('base64'));
      });
  
      writer.write(pcmData);
      writer.end();
    });
}

// Helper to find the first available model from a preferred list
async function getAvailableModel(preferredModels: ModelReference<any>[]): Promise<ModelReference<any>> {
    const { models } = await listModels();
    const availableModelIds = new Set(models.map(m => m.name));
  
    for (const model of preferredModels) {
      if (availableModelIds.has(model.name)) {
        console.log(`Using available model: ${model.name}`);
        return model;
      }
    }
  
    throw new Error('None of the preferred text generation models are available.');
}


const GenerateSoundInputSchema = z.object({
  cardName: z.string().describe('The name of the Magic: The Gathering card.'),
  cardArtist: z.string().describe('The artist of the card artwork.'),
  oracleText: z.string().describe("The card's rules text (oracle text)."),
});
export type GenerateSoundInput = z.infer<typeof GenerateSoundInputSchema>;

const GenerateSoundOutputSchema = z.object({
  phrase: z.string().describe('The generated funny phrase for the card.'),
  audioDataUri: z.string().describe("The generated audio as a data URI in WAV format. Expected format: 'data:audio/wav;base64,<encoded_data>'."),
});
export type GenerateSoundOutput = z.infer<typeof GenerateSoundOutputSchema>;

// The wrapper function we'll call from our component
export async function generateSound(input: GenerateSoundInput): Promise<GenerateSoundOutput> {
  return generateSoundFlow(input);
}

// 1. A prompt to generate the funny phrase
const phrasePrompt = ai.definePrompt({
    name: 'generateCardPhrasePrompt',
    input: { schema: z.object({ cardName: z.string(), oracleText: z.string() }) },
    output: { schema: z.object({ phrase: z.string() }) },
    prompt: `You are a creative and witty scriptwriter for a popular Magic: The Gathering comedy show.
Your task is to write a very short, funny, and clever phrase (maximum 5 words) to remind opponents about a card's trigger or main ability.
The phrase should be inspired by the card's name: '{{{cardName}}}' and its rules text: '{{{oracleText}}}'.
It should be in English. You can occasionally suggest a specific, well-known accent (like German, French, Scottish) if it fits the card's theme, but don't do it every time.

Example for card 'Solemn Simulacrum' with text "When Solemn Simulacrum enters the battlefield, you may search your library for a basic land card, put it onto the battlefield tapped, then shuffle. When Solemn Simulacrum dies, you may draw a card.": "A gift... with consequences."
Example for card 'Rhystic Study' with text "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.": "Do you pay the one?"
Example for card 'Dockside Extortionist' with text "When Dockside Extortionist enters the battlefield, create X Treasure tokens, where X is the number of artifacts and enchantments your opponents control.": "My treasure now, savvy?"

Generate a new phrase for the card: '{{{cardName}}}'`,
});


// 2. The main flow
const generateSoundFlow = ai.defineFlow(
  {
    name: 'generateSoundFlow',
    inputSchema: GenerateSoundInputSchema,
    outputSchema: GenerateSoundOutputSchema,
  },
  async (input) => {
    // Step 1: Dynamically select an available model and generate the phrase
    const textModel = await getAvailableModel([
        googleAI.model('gemini-1.5-flash'),
        googleAI.model('gemini-1.0-pro'),
    ]);
    const phraseResponse = await phrasePrompt.generate({
        input: { cardName: input.cardName, oracleText: input.oracleText },
        model: textModel,
    });
    const phrase = phraseResponse.output?.phrase;

    if (!phrase) {
        throw new Error('Could not generate a phrase.');
    }
    
    // Step 2: Convert the phrase to speech
    const randomVoice = voices[Math.floor(Math.random() * voices.length)];
    
    const { media } = await ai.generate({
        model: googleAI.model('gemini-2.5-flash-preview-tts'),
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
                // Use a random prebuilt voice to get variety
                prebuiltVoiceConfig: { voiceName: randomVoice as any }, 
            },
          },
        },
        prompt: phrase,
      });

    if (!media?.url) {
      throw new Error('Text-to-speech generation failed.');
    }

    // Step 3: Convert PCM audio to WAV format
    const audioBuffer = Buffer.from(
        media.url.substring(media.url.indexOf(',') + 1),
        'base64'
    );
    const wavBase64 = await toWav(audioBuffer);
    const audioDataUri = `data:audio/wav;base64,${wavBase64}`;

    return {
        phrase,
        audioDataUri
    };
  }
);
