import { GoogleGenAI } from "@google/genai";

export type SummaryOptions = {
  length: 'brief' | 'detailed';
  language: 'arabic' | 'english';
  focusArea?: string;
};

export async function summarizeText(text: string, options: SummaryOptions, onStream: (text: string) => void): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  if (!text.trim()) {
    throw new Error('Text is empty.');
  }

  const lengthInstruction = options.length === 'brief' 
    ? 'Provide a concise and brief summary focusing only on the core conclusions and key findings.' 
    : 'Provide a detailed and comprehensive summary that covers the methodology, key arguments, nuanced findings, and overall conclusions.';

  const languageInstruction = options.language === 'arabic'
    ? 'You MUST respond in professional, academic Arabic (Fusha).'
    : 'You MUST respond in professional, academic English.';

  const focusInstruction = options.focusArea && options.focusArea.trim() !== ''
    ? `\nCRITICAL: Pay special attention to and focus the summary heavily on the following topic/area: "${options.focusArea}". Ensure this specific aspect is thoroughly covered based on the provided text.`
    : '';

  const systemInstruction = `You are an expert scientific researcher and academic summarizer. 
Your task is to summarize the provided academic or scientific text.
Make the summary suitable for inclusion in a formal scientific presentation.
Use professional terminology, clear structure, and academic tone.
${lengthInstruction}
${languageInstruction}${focusInstruction}

Ensure the output is well-structured, possibly using bullet points for key findings if appropriate, and is ready to be pasted directly into presentation slides.`;

  try {
    const responseStream = await ai.models.generateContentStream({
      model: "gemini-3.1-pro-preview",
      contents: text,
      config: {
        systemInstruction,
        temperature: 0.2, // Low temperature for more factual and consistent summaries
      }
    });

    let fullSummary = '';
    for await (const chunk of responseStream) {
      if (chunk.text) {
        fullSummary += chunk.text;
        onStream(fullSummary);
      }
    }
    
    return fullSummary;
  } catch (err: any) {
    console.error("Gemini API Error:", err);
    throw new Error(err.message || 'Error occurred while summarizing.');
  }
}
