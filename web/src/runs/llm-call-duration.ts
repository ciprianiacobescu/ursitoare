import { formatDuration } from "../ui/format.ts";
import type { LlmCallView } from "./llm-calls.ts";

export function callDurationDetails(call: LlmCallView): { term: string; value: string }[] {
  if (call.endedAt === null) return [];
  return [
    {
      term: "Duration",
      value: formatDuration(call.startedAt, call.endedAt, Date.parse(call.startedAt)),
    },
  ];
}
