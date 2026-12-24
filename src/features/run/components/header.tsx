export const RunHeader = (): React.ReactNode => {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">Runs</h1>
      <p className="text-sm text-muted-foreground">
        Watch agent runs, tool calls, token usage and cost.
      </p>
    </div>
  );
};
