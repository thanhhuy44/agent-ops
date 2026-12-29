import { EvalHeader } from "./components/header";
import { EvalTable } from "./components/table";
import { EvalContextProvider } from "./context";
import { DeleteSuiteModal } from "./modals/delete-suite";
import { UpsertSuiteModal } from "./modals/upsert-suite";

export const EvalsPage = (): React.ReactNode => {
  return (
    <EvalContextProvider>
      <div className="space-y-5">
        <EvalHeader />
        <EvalTable />
        <UpsertSuiteModal />
        <DeleteSuiteModal />
      </div>
    </EvalContextProvider>
  );
};
