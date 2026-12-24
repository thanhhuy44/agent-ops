import { SettingsHeader } from "./components/header";
import { WorkspaceSettingsForm } from "./components/workspace-settings-form";
import { SettingsContextProvider } from "./context";

export const SettingsPage = (): React.ReactNode => {
  return (
    <SettingsContextProvider>
      <div className="space-y-6">
        <SettingsHeader />
        <WorkspaceSettingsForm />
      </div>
    </SettingsContextProvider>
  );
};
