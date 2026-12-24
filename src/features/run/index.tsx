import { RunFilter } from "./components/filter";
import { RunHeader } from "./components/header";
import { RunTable } from "./components/table";
import { RunContextProvider } from "./context";

export const RunsPage = (): React.ReactNode => {
  return (
    <RunContextProvider>
      <div className="space-y-6">
        <RunHeader />
        <RunFilter />
        <RunTable />
      </div>
    </RunContextProvider>
  );
};
