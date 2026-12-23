import Anthropic from "@anthropic-ai/sdk";
import { handlers, tools, type Session } from "./tools.js";

const MODEL = "claude-sonnet-5-6";
const MAX_TOKENS = 16000;
const MAX_ROUNDS = 10;
const SYSTEM =
  "You are the support assistant for a gym. " +
  "Only say that something was done if a tool result confirms it. " +
  "Reply in short plain text, without Markdown.";

export async function runAgent(userMessage: string): Promise<string> {
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  const session: Session = {};
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userMessage }];

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      tools,
      messages,
    });
    console.log(`Round ${round}: stop_reason = ${response.stop_reason}`);

    // Claude has finished.
    if (response.stop_reason === "end_turn") return textOf(response);

    // Anything else that is not a tool request is a problem: max_tokens, refusal, ...
    if (response.stop_reason !== "tool_use") {
      throw new Error(`Unexpected stop_reason: ${response.stop_reason}`);
    }

    // Claude wants tools. Keep its message unchanged, run every call,
    // then send all the results back in one user message.
    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type === "tool_use") results.push(runTool(block, session));
    }
    messages.push({ role: "user", content: results });
  }

  throw new Error(`No answer after MAX_ROUNDS = ${MAX_ROUNDS}`);
}

// Runs one tool call. A failure becomes a result too, so Claude can react to it.
function runTool(call: Anthropic.ToolUseBlock, session: Session): Anthropic.ToolResultBlockParam {
  console.log(`  ${call.name} ${JSON.stringify(call.input)}`);
  try {
    const handler = handlers[call.name];
    if (!handler) throw new Error(`Unknown tool: ${call.name}`);
    const content = JSON.stringify(handler(call.input as Record<string, string>, session));
    console.log(`    result: ${content}`);
    return { type: "tool_result", tool_use_id: call.id, content };
  } catch (error) {
    const content = error instanceof Error ? error.message : String(error);
    console.log(`    error: ${content}`);
    return { type: "tool_result", tool_use_id: call.id, content, is_error: true };
  }
}

function textOf(message: Anthropic.Message): string {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}
