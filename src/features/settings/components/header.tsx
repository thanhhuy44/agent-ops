export const SettingsHeader = (): React.ReactNode => {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="text-sm text-muted-foreground">
        Workspace identity and access settings.
      </p>
    </div>
  );
};
