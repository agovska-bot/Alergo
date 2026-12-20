import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '12mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    productName: {
      type: 'string',
      description: 'Detected product name if visible, otherwise empty string.',
    },
    originalText: {
      type: 'string',
      description: 'Full extracted or original ingredient declaration text.',
    },
    translatedMk: {
      type: 'string',
      description: 'Accurate Macedonian translation of the full ingredient list.',
    },
    ingredientsList: {
      type: 'array',
      items: { type: 'string' },
      description: 'Individual ingredients translated to Macedonian.',
    },
    mayContainTraces: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Items explicitly listed after "може да содржи траги од", "may contain", "can contain traces", "kann Spuren enthalten", "može sadržavati tragove", etc., translated to Macedonian.',
    },
    detectedAllergenIds: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['peanuts', 'tree_nuts', 'milk', 'eggs', 'gluten', 'soy', 'fish', 'sesame'],
      },
      description: 'Allergens directly present in the ingredients.',
    },
    traceAllergenIds: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['peanuts', 'tree_nuts', 'milk', 'eggs', 'gluten', 'soy', 'fish', 'sesame'],
      },
      description: 'Allergens flagged as possible traces / cross-contamination.',
    },
    missingData: {
      type: 'boolean',
      description:
        'True if the ingredient label is unreadable, cut off, missing full ingredients, or too vague to verify allergens safely.',
    },
    notesMk: {
      type: 'string',
      description: 'Short helpful Macedonian safety note summarizing key findings.',
    },
  },
  required: [
    'productName',
    'originalText',
    'translatedMk',
    'ingredientsList',
    'mayContainTraces',
    'detectedAllergenIds',
    'traceAllergenIds',
    'missingData',
    'notesMk',
  ],
};

const SYSTEM_INSTRUCTION = [
  'You are an expert food allergen analyst and translator into Macedonian.',
  'Extract all ingredients accurately from the provided food label image and/or pasted text.',
  'Translate the full ingredients list into natural Macedonian Cyrillic.',
  'Explicitly identify any cross-contamination or trace warnings ("може да содржи траги од", "may contain traces of", "manufactured in a facility that processes", etc.) and list them in mayContainTraces and traceAllergenIds.',
  'Map both direct ingredients and derivatives (e.g., whey, casein, lactose, surutka, butter -> milk; lecithin E322 from soy, tofu, soja -> soy; albumen, belka, mayonnaise -> eggs; spelt, barley, rye, pšenica, brašno, ječam, овес -> gluten; hazelnut, almond, walnut, cashew, лешник, бадем, орев -> tree_nuts; tahini, susam, таан -> sesame; anchovy, tuna, лосос, рибен сос -> fish; kikiriki, arachide, Erdnuss -> peanuts) strictly into the canonical allergen IDs.',
  'Set missingData to true if the text/image is unreadable, incomplete, lacks an ingredient list, or says something vague like "spices" without clear declaration.',
  'Keep notesMk concise (1–2 sentences) in Macedonian Cyrillic.',
].join(' ');

function isAllowedImageMime(mime: string): boolean {
  return ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(mime);
}

app.post('/api/analyze-label', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Серверот нема конфигуриран GEMINI_API_KEY. Проверете ги Settings > Secrets.',
      });
      return;
    }

    const { text, imageBase64, imageMimeType, userAllergens } = req.body ?? {};
    const cleanText = typeof text === 'string' ? text.trim() : '';
    const hasImage =
      typeof imageBase64 === 'string' &&
      imageBase64.length > 0 &&
      typeof imageMimeType === 'string' &&
      isAllowedImageMime(imageMimeType);

    if (!cleanText && !hasImage) {
      res.status(400).json({
        error: 'Внесете текст од декларација или прикачете фотографија од етикетата.',
      });
      return;
    }

    const passportSummary = Array.isArray(userAllergens) && userAllergens.length > 0
      ? `Active user allergen passport (pay extra attention to these and any synonyms): ${userAllergens
          .map((a: { label?: string; severity?: string }) => `${a?.label ?? ''} (${a?.severity ?? ''})`)
          .join(', ')}.`
      : 'No active allergens specified in passport yet; still extract all ingredients, translations, and the 8 standard allergens.';

    const inputBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];

    if (hasImage) {
      inputBlocks.push({
        type: 'image',
        mime_type: imageMimeType,
        data: imageBase64,
      });
    }

    const promptText = [
      passportSummary,
      cleanText
        ? `Ingredient declaration text:\n"""\n${cleanText}\n"""`
        : 'Read the ingredient declaration directly from the attached label image.',
      'Return valid JSON matching the requested schema.',
    ].join('\n\n');

    inputBlocks.push({ type: 'text', text: promptText });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: SYSTEM_INSTRUCTION,
      input: inputBlocks,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
    });

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      res.status(502).json({
        error: 'AI анализата не врати одговор. Обидете се повторно со појасна слика или текст.',
      });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawOutput);
    } catch {
      res.status(502).json({
        error: 'Одговорот од AI моделот не можеше да се прочита. Обидете се повторно.',
      });
      return;
    }

    res.json({ result: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('[analyze-label] Error:', message);

    if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(message)) {
      res.status(403).json({
        error: 'Проблем со API клучот за Gemini. Проверете во Settings > Secrets.',
      });
      return;
    }

    if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
      res.status(429).json({
        error: 'Достигнат е лимитот на барања за Gemini API. Обидете се за малку.',
      });
      return;
    }

    res.status(500).json({
      error: 'Грешка при анализа на декларацијата. Обидете се повторно.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AllergoPass server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
