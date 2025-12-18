'use server';
/**
 * @fileOverview A flow to generate a sound for a Magic: The Gathering card.
 *
 * - generateSound - A function that handles the sound generation process.
 * - GenerateSoundInput - The input type for the generateSound function.
 * - GenerateSoundOutput - The return type for the generateSound function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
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
function getAvailableModel(preferredModels: ModelReference<any>[]): ModelReference<any> {
    const models = ai.registry.listActions().filter(a => a.type === 'model');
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
  saltLevel: z.number().min(0).max(5).default(0),
  goblinicity: z.number().min(0).max(5).default(0),
  triggerPanic: z.number().min(0).max(5).default(0),
  edgelord: z.number().min(0).max(5).default(0),
  fourthWallBreak: z.number().min(0).max(5).default(0),
  sarcasm: z.number().min(0).max(5).default(0),
  mythicRarityEgo: z.number().min(0).max(5).default(0),
  ancientLore: z.number().min(0).max(5).default(0),
  dadJoke: z.number().min(0).max(5).default(0),
  drunkenDwarf: z.number().min(0).max(5).default(0),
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

// 1. Define the prompt structure
const phrasePromptTemplate = `You are a creative and witty scriptwriter for a popular Magic: The Gathering comedy show.
Your task is to write a very short, clever phrase (max 10 words) for a card's trigger or ability, based on several "personality" sliders.
The card's name is '{{{cardName}}}' and its rules text is: '{{{oracleText}}}'.

Interpret the following personality sliders on a scale of 1 to 5. A value of 0 means the slider is deactivated and should be completely ignored.

1.  **Salt Level ({{{saltLevel}}}):** 1 is polite, 5 is extremely salty and passive-aggressive. (e.g., at 5: "Oh, sure, another island. How original.")
2.  **Goblin-icity ({{{goblinicity}}}):** 1 is Shakespearian English, 5 is chaotic goblin screeching with simple words. (e.g., at 5: "Me find shiny! More shiny for me!")
3.  **Trigger Panic ({{{triggerPanic}}}):** 1 is calm and slow, 5 is a high-speed, urgent delivery. (e.g., at 5: "DONTFORGETTHECARDDRAWWHENIDO!")
4.  **Edgelord ({{{edgelord}}}):** 1 is bright and heroic, 5 is a dark, brooding personality with talk of darkness and the abyss. (e.g., at 5: "From the eternal abyss, I claim your life total.")
5.  **Fourth Wall Break ({{{fourthWallBreak}}}):** 1 stays in character, 5 acknowledges it's a card in a game. (e.g., at 5: "Hey, stop bending my corner! These sleeves aren't cheap.")
6.  **Sarcasm ({{{sarcasm}}}):** 1 is genuinely helpful, 5 is dripping with condescension. (e.g., at 5: "Oh look, you cast a spell. Wow. I'm so impressed. Truly.")
7.  **Mythic Rarity Ego ({{{mythicRarityEgo}}}):** 1 is a humble 1/1 token, 5 is an arrogant, expensive win-condition. (e.g., at 5: "Kneel before me, for I am the win-con your wallet can barely afford.")
8.  **Ancient Lore ({{{ancientLore}}}):** 1 uses modern slang, 5 uses archaic, high-fantasy language. (e.g., at 5: "Hark! The prophecy of the stack hath been fulfilled!")
9.  **Dad Joke Intensity ({{{dadJoke}}}):** 1 has no puns, 5 forces a pun based on the card name or art. (e.g., for 'Llanowar Elves': "I'm here to help your 'man'-a pool.")
10. **Drunken Dwarf Factor ({{{drunkenDwarf}}}):** 1 is sober, 5 is slurring, hiccuping, and has tavern energy. (e.g., at 5: "Oi, pass the... *hic*... treasure token.")

GENERATE ONLY THE PHRASE. Do not add quotation marks or any extra text.`;


// 2. The main flow
const generateSoundFlow = ai.defineFlow(
  {
    name: 'generateSoundFlow',
    inputSchema: GenerateSoundInputSchema,
    outputSchema: GenerateSoundOutputSchema,
  },
  async (input) => {
    // Step 1: Dynamically select an available model
    const textModel = getAvailableModel([
        googleAI.model('gemini-1.5-flash'),
        googleAI.model('gemini-1.0-pro'),
    ]);

    // Step 2: Generate the phrase using the selected model
    const phraseResponse = await ai.generate({
        model: textModel,
        prompt: phrasePromptTemplate,
        input,
        output: {
            schema: z.object({
                phrase: z.string(),
            })
        }
    });

    const phrase = phraseResponse.output?.phrase;

    if (!phrase) {
        throw new Error('Could not generate a phrase.');
    }
    
    // Step 3: Convert the phrase to speech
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

    // Step 4: Convert PCM audio to WAV format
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
