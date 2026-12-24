import { AuditFilter } from "./components/filter";
import { AuditHeader } from "./components/header";
import { AuditTable } from "./components/table";
import { AuditContextProvider } from "./context";

export const AuditPage = (): React.ReactNode => {
  return (
    <AuditContextProvider>
      <div className="space-y-6">
        <AuditHeader />
        <AuditFilter />
        <AuditTable />
      </div>
    </AuditContextProvider>
  );
};
