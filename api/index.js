import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
  // 1. CORS Headers (Keep the door open)
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { email, problem } = req.body;
    if (!problem) return res.status(400).json({ error: "No problem provided" });

    console.log(`Processing lead: ${email}`);

    // --- DEFINING THE TASKS (BUT NOT RUNNING THEM YET) ---
    
    // Task A: The AI Generation
    const aiTask = async () => {
        const key = process.env.GEMINI_API_KEY;
        if (!key) throw new Error("Gemini Key Missing");
        
        const genAI = new GoogleGenerativeAI(key.trim());
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" }); // Your working model
        
        const result = await model.generateContent(`
            Act as an e-commerce automation architect.
            Problem: "${problem}"
            Provide 1 specific automation idea using n8n or Zapier. Max 2 sentences.
        `);
        return result.response.text();
    };

    // Task B: The WhatsApp Notification
    const notificationTask = async (aiAnswer = "AI failed to generate answer") => {
        if (!process.env.CALLMEBOT_API_KEY) return;
        
        const text = `🚀 *New Lead!* \n\n📧 ${email}\n🛑 ${problem}\n🤖 ${aiAnswer}`;
        const url = `https://api.callmebot.com/whatsapp.php?phone=${process.env.PHONE_NUMBER}&text=${encodeURIComponent(text)}&apikey=${process.env.CALLMEBOT_API_KEY}`;
        
        await fetch(url);
        return "Notification Sent";
    };

    // --- RUNNING THEM IN PARALLEL (The "Try-Catch" Magic) ---
    
    // We start AI first because we want the answer included in the notification if possible
    let aiResponse = null;
    let aiError = null;

    try {
        aiResponse = await aiTask();
    } catch (err) {
        console.error("AI Failed:", err);
        aiError = "I couldn't generate a specific idea right now, but I will email you personally!";
    }

    // Now we send the notification (regardless of whether AI worked)
    // We don't "await" this properly so the user gets their response faster
    notificationTask(aiResponse || "AI Generation Failed").catch(err => console.error("Notification Failed:", err));

    // --- SENDING RESPONSE TO USER ---
    
    if (aiResponse) {
        return res.status(200).json({ aiResponse });
    } else {
        // Even if AI failed, we return a "Success" 200 code so the frontend doesn't show an error red box
        return res.status(200).json({ 
            aiResponse: "We have received your request! Our AI is experiencing high traffic, but Mitchel has been notified and will send your custom plan manually." 
        });
    }

  } catch (error) {
    console.error("Critical Server Error:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}
