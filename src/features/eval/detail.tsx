import { SuiteDetailView } from "./components/detail-view";
import { EvalDetailContextProvider } from "./context/detail";
import { DeleteCaseModal } from "./modals/delete-case";
import { EditSuiteModal } from "./modals/edit-suite";
import { UpsertCaseModal } from "./modals/upsert-case";

export const EvalDetailPage = ({
  workspaceSlug,
  suiteId,
}: {
  workspaceSlug: string;
  suiteId: string;
}): React.ReactNode => {
  return (
    <EvalDetailContextProvider workspaceSlug={workspaceSlug} suiteId={suiteId}>
      <SuiteDetailView />
      <UpsertCaseModal />
      <DeleteCaseModal />
      <EditSuiteModal />
    </EvalDetailContextProvider>
  );
};
