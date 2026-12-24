export const ApprovalHeader = (): React.ReactNode => {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">Approvals</h1>
      <p className="text-sm text-muted-foreground">
        Review risky tool calls requested by agents before they run.
      </p>
    </div>
  );
};
