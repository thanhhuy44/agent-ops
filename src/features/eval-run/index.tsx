import { EvalRunView } from "./components/eval-run-view";
import { EvalRunContextProvider } from "./context";

export const EvalRunPage = ({
  workspaceSlug,
  evalRunId,
}: {
  workspaceSlug: string;
  evalRunId: string;
}): React.ReactNode => {
  return (
    <EvalRunContextProvider workspaceSlug={workspaceSlug} evalRunId={evalRunId}>
      <EvalRunView />
    </EvalRunContextProvider>
  );
};
