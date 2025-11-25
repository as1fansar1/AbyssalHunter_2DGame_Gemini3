import { GoogleGenAI } from "@google/genai";
import { GameStats } from "../types";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API_KEY is missing from environment variables");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateMissionBriefing = async (): Promise<{ title: string; briefing: string }> => {
  const client = getClient();
  if (!client) return { title: "Mission Alpha", briefing: "Eliminate hostile sharks. Avoid protected turtles." };

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: "Generate a short, intense, sci-fi submarine mission briefing. Title should be cool (e.g. Operation Deep Dive). Briefing should be 2 sentences max. Tell the pilot to hunt mutant sharks and avoid endangered turtles.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            briefing: { type: "STRING" }
          }
        }
      }
    });

    const json = JSON.parse(response.text || '{}');
    return {
      title: json.title || "Operation Deep Blue",
      briefing: json.briefing || "Engage hostile targets. Do not engage civilian sea life."
    };
  } catch (error) {
    console.error("Gemini Error:", error);
    return { title: "Mission Critical", briefing: "Systems offline. Engage manual override." };
  }
};

export const generateAfterActionReport = async (stats: GameStats, causeOfDeath: string): Promise<string> => {
  const client = getClient();
  if (!client) return `Mission Failed. Score: ${stats.score}. Cause: ${causeOfDeath}`;

  try {
    const prompt = `
      The player died in a submarine arcade game.
      Stats: Score ${stats.score}, Sharks Eliminated ${stats.sharksKilled}, Survival Time ${stats.survivalTime}s.
      Cause of Death: ${causeOfDeath}.
      Write a sarcastic, short military "After Action Report" (max 30 words) criticizing their piloting or praising their effort if the score is high (>1000).
    `;

    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text || "Mission failed. Return to base.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Communication link lost. Pilot MIA.";
  }
};