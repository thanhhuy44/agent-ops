export const OverviewHeader = (): React.ReactNode => {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      <p className="text-sm text-muted-foreground">
        Workspace health at a glance — active runs, approvals, failures and eval
        quality.
      </p>
    </div>
  );
};
