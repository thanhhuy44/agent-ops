import { AgentFilter } from "./components/filter";
import { AgentHeader } from "./components/header";
import { AgentTable } from "./components/table";
import { AgentContextProvider } from "./context";
import { AgentConfirmModal } from "./modals/confirm";
import { ApiKeyRevealModal } from "./modals/key-reveal";
import { UpsertAgentModal } from "./modals/upsert";

export const AgentsPage = (): React.ReactNode => {
  return (
    <AgentContextProvider>
      <div className="space-y-6">
        <AgentHeader />
        <AgentFilter />
        <AgentTable />
        <UpsertAgentModal />
        <AgentConfirmModal />
        <ApiKeyRevealModal />
      </div>
    </AgentContextProvider>
  );
};
