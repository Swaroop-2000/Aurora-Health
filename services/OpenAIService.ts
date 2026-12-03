const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

export interface AssistantResponse {
  message: string;
  actions: { type: string; payload: any }[];
}

export async function processUserMessage(message: string): Promise<AssistantResponse> {
  if (!OPENAI_API_KEY) {
    console.warn("OpenAI API Key is not set. Returning mock response.");
    return {
      message: "I understand you said: " + message + ". (Mock response - API key missing)",
      actions: []
    };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "You are Aurora, a calm and modern personal health companion. Keep responses short and conversational. You have tools to log water, sleep, meals, and habits. Use them when the user states they did an activity."
          },
          { role: "user", content: message }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "log_water",
              description: "Log water intake for the user",
              parameters: {
                type: "object",
                properties: {
                  amount_ml: { type: "number", description: "Amount of water in milliliters" }
                },
                required: ["amount_ml"]
              }
            }
          },
          {
            type: "function",
            function: {
              name: "log_sleep",
              description: "Log sleep duration for the user",
              parameters: {
                type: "object",
                properties: {
                  hours: { type: "number", description: "Duration of sleep in hours" }
                },
                required: ["hours"]
              }
            }
          },
          {
            type: "function",
            function: {
              name: "create_habit",
              description: "Create a new daily habit for the user",
              parameters: {
                type: "object",
                properties: {
                  habit_name: { type: "string", description: "The name of the habit" }
                },
                required: ["habit_name"]
              }
            }
          }
        ],
        tool_choice: "auto"
      })
    });

    const data = await response.json();
    const assistantMessage = data.choices[0].message;
    
    const actions: any[] = [];
    let textResponse = assistantMessage.content || "";

    if (assistantMessage.tool_calls) {
      for (const toolCall of assistantMessage.tool_calls) {
        if (toolCall.function.name === 'log_water') {
          const args = JSON.parse(toolCall.function.arguments);
          actions.push({ type: 'LOG_WATER', payload: args });
          textResponse = textResponse || `I've logged ${args.amount_ml}ml of water for you.`;
        } else if (toolCall.function.name === 'log_sleep') {
          const args = JSON.parse(toolCall.function.arguments);
          actions.push({ type: 'LOG_SLEEP', payload: args });
          textResponse = textResponse || `I've updated your sleep log with ${args.hours} hours.`;
        } else if (toolCall.function.name === 'create_habit') {
          const args = JSON.parse(toolCall.function.arguments);
          actions.push({ type: 'CREATE_HABIT', payload: args });
          textResponse = textResponse || `I've created the habit to ${args.habit_name}.`;
        }
      }
    }

    return { message: textResponse, actions };
  } catch (error) {
    console.error("OpenAI API Error:", error);
    return {
      message: "I'm having trouble connecting right now.",
      actions: []
    };
  }
}
