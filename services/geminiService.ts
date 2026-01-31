import { GoogleGenAI, Type } from "@google/genai";
import { Character, Relationship, PlotEvent } from "../types";

// Helper to get safe API client
const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");
  return new GoogleGenAI({ apiKey });
};

// 1. Generate Character
export const generateCharacterAI = async (prompt: string): Promise<Partial<Character>> => {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Create a fictional character profile based on this description: "${prompt}". 
    Output MUST be in Simplified Chinese (简体中文).
    Summarize appearance and background into a single description field. 
    Extract key attributes as short tags (max 5). 
    Suggest a hex color code representing their vibe.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          color: { type: Type.STRING },
        },
        required: ["name", "description", "tags", "color"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  return JSON.parse(text);
};

// 2. Analyze Relationships
export const analyzeRelationshipsAI = async (text: string, existingCharacterNames: string[]): Promise<Partial<Relationship>[]> => {
  const ai = getAiClient();
  const namesContext = existingCharacterNames.length > 0 
    ? `Use these existing character names if applicable: ${existingCharacterNames.join(', ')}.` 
    : "";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze the following text and extract relationships between characters. ${namesContext}
    Input Text: "${text}".
    Output MUST be in Simplified Chinese (简体中文).
    Return a list of relationships. For 'source' and 'target', use the character names. 'label' should be the relationship type (e.g. friend, enemy).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            sourceName: { type: Type.STRING },
            targetName: { type: Type.STRING },
            label: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["sourceName", "targetName", "label"],
        },
      },
    },
  });

  const textRes = response.text;
  if (!textRes) throw new Error("No response from AI");
  // Note: The UI layer will need to map names back to IDs
  return JSON.parse(textRes);
};

// 3. Generate Plot Event
export const generateEventAI = async (prompt: string, characterNames: string[]): Promise<Partial<PlotEvent>> => {
  const ai = getAiClient();
   const namesContext = characterNames.length > 0 
    ? `Involve these characters if they fit: ${characterNames.join(', ')}.` 
    : "";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Write a short plot event or scene summary based on: "${prompt}". ${namesContext}
    Output MUST be in Simplified Chinese (简体中文).
    Provide a title, a logical timestamp (e.g., 'Day 1 Morning'), the content summary, and a list of character names involved.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          timestamp: { type: Type.STRING },
          content: { type: Type.STRING },
          involvedCharacterNames: { type: Type.ARRAY, items: { type: Type.STRING } },
          color: { type: Type.STRING, description: "A hex color representing the mood of the event" },
        },
        required: ["title", "timestamp", "content", "color"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  return JSON.parse(text);
};
