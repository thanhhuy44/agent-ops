import { ApprovalHeader } from "./components/header";
import { ApprovalTable } from "./components/table";
import { ApprovalTabs } from "./components/tabs";
import { ApprovalContextProvider } from "./context";
import { DecisionModal } from "./modals/decision";

export const ApprovalsPage = (): React.ReactNode => {
  return (
    <ApprovalContextProvider>
      <div className="space-y-6">
        <ApprovalHeader />
        <ApprovalTabs />
        <ApprovalTable />
        <DecisionModal />
      </div>
    </ApprovalContextProvider>
  );
};
