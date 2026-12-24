import { RunDetailView } from "./components/detail-view";
import { RunDetailContextProvider } from "./context/detail";

export const RunDetailPage = ({
  workspaceSlug,
  runId,
}: {
  workspaceSlug: string;
  runId: string;
}): React.ReactNode => {
  return (
    <RunDetailContextProvider workspaceSlug={workspaceSlug} runId={runId}>
      <RunDetailView />
    </RunDetailContextProvider>
  );
};
