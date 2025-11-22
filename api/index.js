const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize Gemini with the secure key from Vercel
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

module.exports = async (req, res) => {
  // --- 1. CORS Setup (Allows your website to talk to this) ---
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
//ir
  try {
    const { email, problem } = req.body;

    if (!problem) {
      return res.status(400).json({ error: "Problem description is required." });
    }

    // --- 2. Ask Gemini ---
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const prompt = `
      You are an e-commerce automation expert. A client has this manual task: "${problem}".
      Give 1 specific, technical automation idea (using n8n/Zapier) to solve it. 
      Max 2 sentences. Start with "Here is your blueprint:"
    `;

    const result = await model.generateContent(prompt);
    const aiResponse = result.response.text();

    // --- 3. Send to Your WhatsApp (CallMeBot) ---
    try {
      const phone = process.env.PHONE_NUMBER; 
      const apikey = process.env.CALLMEBOT_API_KEY;
      
      // Format the message neatly
      const text = `🚀 *New Lead Alert!* \n\n📧 *Email:* ${email || "Not provided"}\n🛑 *Problem:* ${problem}\n\n🤖 *AI Proposed:* ${aiResponse}`;
      
      // Send it!
      const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encodeURIComponent(text)}&apikey=${apikey}`;
      await fetch(url);
      console.log("WhatsApp notification sent.");
    } catch (whatsappError) {
      console.error("WhatsApp failed, but proceeding:", whatsappError);
    }

    // --- 4. Reply to User ---
    return res.status(200).json({ aiResponse: aiResponse });

  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};