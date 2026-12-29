import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useEvalDetailContext } from "../context/detail";

export const SystemPromptCard = (): React.ReactNode => {
  const { suiteQuery } = useEvalDetailContext();
  const suite = suiteQuery.data;
  if (!suite) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>System prompt</CardTitle>
        <CardDescription>
          Sent as the system message for every case in this suite.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <pre className="max-h-60 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-3 font-mono text-xs">
          {suite.systemPrompt || "No system prompt set."}
        </pre>
      </CardContent>
    </Card>
  );
};
