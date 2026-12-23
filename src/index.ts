import { runAgent } from "./agent.js";

const DEFAULT_MESSAGE =
  "My trainer didn't turn up for Monday's personal training session. I want " +
  "a refund. Can you also move Thursday's yoga class to Saturday? " +
  "My email is maya@example.com. Bookings: BK-1041 and BK-1058.";

try {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is missing. Add it to .env.");
  const answer = await runAgent(process.argv[2] ?? DEFAULT_MESSAGE);
  console.log(`\nFinal answer:\n${answer}`);
} catch (error) {
  console.error(`\nError: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
