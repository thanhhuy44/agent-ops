import { Shell } from "./components/shell";
import {
  ShellContextProvider,
  type ShellUser,
  type ShellWorkspace,
} from "./context";
import { CreateWorkspaceModal } from "./modals/create-workspace";

export interface ShellPageProps {
  user: ShellUser;
  workspace: ShellWorkspace;
  children?: React.ReactNode;
}

export const ShellPage = ({
  user,
  workspace,
  children,
}: ShellPageProps): React.ReactNode => {
  return (
    <ShellContextProvider user={user} workspace={workspace}>
      <Shell>{children}</Shell>
      <CreateWorkspaceModal />
    </ShellContextProvider>
  );
};
