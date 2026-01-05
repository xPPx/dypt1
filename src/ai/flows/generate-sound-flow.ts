'use server';
/**
 * @fileOverview A flow to generate a sound for a Magic: The Gathering card.
 *
 * - generatePhrase - A function that handles phrase generation.
 * - generateSpeech - A function that handles Mira-TTS audio generation.
 * - GeneratePhraseInput - The input type for the generatePhrase function.
 * - GeneratePhraseOutput - The return type for the generatePhrase function.
 * - GenerateSpeechInput - The input type for the generateSpeech function.
 * - GenerateSpeechOutput - The return type for the generateSpeech function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { synthesizeWithMira } from '@/ai/tts/mira-tts';
import { DEFAULT_TONE_ID, TONE_IDS } from '@/lib/tts/tones';
import { saveLocalSoundFromBase64 } from '@/ai/tts/local-sounds';

const PHRASE_MODEL = process.env.GEMINI_PHRASE_MODEL ?? 'gemini-2.0-flash';

const SliderValuesSchema = z.object({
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

const GeneratePhraseInputSchema = z
  .object({
    cardName: z.string().describe('The name of the Magic: The Gathering card.'),
    cardArtist: z.string().describe('The artist of the card artwork.'),
    oracleText: z.string().describe("The card's rules text (oracle text)."),
  })
  .merge(SliderValuesSchema);
export type GeneratePhraseInput = z.infer<typeof GeneratePhraseInputSchema>;

const GeneratePhraseOutputSchema = z.object({
  phrase: z.string().describe('The generated funny phrase for the card.'),
});
export type GeneratePhraseOutput = z.infer<typeof GeneratePhraseOutputSchema>;

const GenerateSpeechInputSchema = z.object({
  phrase: z.string().describe('The phrase to convert to speech.'),
  toneId: z.enum(TONE_IDS).default(DEFAULT_TONE_ID).describe('Selected tone sample for TTS.'),
  metadata: z
    .object({
      cardId: z.string(),
      cardName: z.string().optional(),
      sliders: SliderValuesSchema,
    })
    .optional(),
});
export type GenerateSpeechInput = z.infer<typeof GenerateSpeechInputSchema>;

const GenerateSpeechOutputSchema = z.object({
  audioDataUri: z
    .string()
    .describe(
      "The generated audio as a data URI in WAV format. Expected format: 'data:audio/wav;base64,<encoded_data>'."
    ),
  localPath: z.string().optional(),
  localUrl: z.string().optional(),
});
export type GenerateSpeechOutput = z.infer<typeof GenerateSpeechOutputSchema>;

// The wrapper function we'll call from our component
export async function generatePhrase(input: GeneratePhraseInput): Promise<GeneratePhraseOutput> {
  return generatePhraseFlow(input);
}

export async function generateSpeech(input: GenerateSpeechInput): Promise<GenerateSpeechOutput> {
  return generateSpeechFlow(input);
}

const phrasePromptTemplate = `You are a creative and witty scriptwriter for a popular Magic: The Gathering comedy show.
Your task is to write a very short, clever phrase (max 10 words) for a card's trigger or ability, based on several "personality" sliders.
The card's name is '{{{cardName}}}' and its rules text is: '{{{oracleText}}}'.
Treat the rules text as YOUR card's effect. You are the card's owner.
Write in first person as the controller, addressing the opponent directly.
The line should sound like a brief warning or explanation that your effect just triggered (or is about to).
If the rules text is empty, base the phrase on the card name and its vibe.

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
const generatePhraseFlow = ai.defineFlow(
  {
    name: 'generatePhraseFlow',
    inputSchema: GeneratePhraseInputSchema,
    outputSchema: GeneratePhraseOutputSchema,
  },
  async (input) => {
    const oracleKeywords = extractOracleKeywords(input.oracleText);
    const keywordClause =
      oracleKeywords.length > 0
        ? `Key mechanics keywords: ${oracleKeywords.join(', ')}. The phrase must include at least one keyword or the card name.`
        : 'The rules text is empty. The phrase must include the card name.';
    const prompt = `${phrasePromptTemplate}\n\n${keywordClause}`;

    // Step 1: Generate the phrase using the selected model
    const phraseResponse = await ai.generate({
        model: googleAI.model(PHRASE_MODEL),
        prompt,
        input,
        config: {
            temperature: 0.65,
        },
        output: {
            schema: z.object({
                phrase: z.string(),
            })
        }
    });

    let phrase = phraseResponse.output?.phrase;

    if (!phrase) {
        throw new Error('Could not generate a phrase.');
    }

    if (!phraseMentionsKeyword(phrase, oracleKeywords, input.cardName)) {
      const retryPrompt = `${prompt}

Your previous phrase ignored the required keywords. Rewrite it and include at least one keyword or the card name.
GENERATE ONLY THE PHRASE.`;
      const retryResponse = await ai.generate({
        model: googleAI.model(PHRASE_MODEL),
        prompt: retryPrompt,
        input,
        config: {
          temperature: 0.65,
        },
        output: {
          schema: z.object({
            phrase: z.string(),
          }),
        },
      });
      phrase = retryResponse.output?.phrase ?? phrase;
    }

    return {
        phrase
    };
  }
);

const generateSpeechFlow = ai.defineFlow(
  {
    name: 'generateSpeechFlow',
    inputSchema: GenerateSpeechInputSchema,
    outputSchema: GenerateSpeechOutputSchema,
  },
  async (input) => {
    const audioBase64 = await synthesizeWithMira({
      text: input.phrase,
      toneId: input.toneId,
    });
    const audioDataUri = `data:audio/wav;base64,${audioBase64}`;

    let localInfo: { localPath?: string; localUrl?: string } = {};
    if (input.metadata) {
      try {
        localInfo = await saveLocalSoundFromBase64({
          base64: audioBase64,
          metadata: {
            cardId: input.metadata.cardId,
            cardName: input.metadata.cardName,
            phrase: input.phrase,
            toneId: input.toneId,
            sliders: input.metadata.sliders,
          },
        });
      } catch (error) {
        console.warn('Failed to save local sound file.', error);
      }
    }

    return {
      audioDataUri,
      ...localInfo,
    };
  }
);

const KEYWORD_STOPWORDS = new Set([
  'the',
  'and',
  'or',
  'if',
  'then',
  'target',
  'you',
  'your',
  'a',
  'an',
  'to',
  'of',
  'for',
  'from',
  'with',
  'without',
  'this',
  'that',
  'those',
  'these',
  'each',
  'until',
  'end',
  'at',
  'on',
  'in',
  'is',
  'are',
  'be',
  'as',
  'it',
  'its',
  'may',
  'must',
  'can',
  'cant',
  'cannot',
  'do',
  'does',
  'did',
  'have',
  'has',
  'had',
  'into',
  'by',
  'over',
  'under',
]);

function normalizeToken(token: string) {
  return token.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function tokenize(text: string) {
  return text
    .toLowerCase()
    .match(/[a-z0-9']+/g)
    ?.map(normalizeToken)
    .filter(Boolean) ?? [];
}

function extractOracleKeywords(oracleText: string) {
  const tokens = tokenize(oracleText);
  const keywords: string[] = [];
  for (const token of tokens) {
    if (token.length < 4) continue;
    if (KEYWORD_STOPWORDS.has(token)) continue;
    if (!keywords.includes(token)) {
      keywords.push(token);
    }
    if (keywords.length >= 6) break;
  }
  return keywords;
}

function phraseMentionsKeyword(phrase: string, keywords: string[], cardName: string) {
  const phraseTokens = new Set(tokenize(phrase));
  if (phraseTokens.size === 0) return false;
  for (const token of tokenize(cardName)) {
    if (token.length >= 3 && phraseTokens.has(token)) {
      return true;
    }
  }
  for (const token of keywords) {
    if (phraseTokens.has(token)) {
      return true;
    }
  }
  return false;
}
