import { OverviewCards } from "./components/cards";
import { OverviewHeader } from "./components/header";
import { RecentRuns } from "./components/recent-runs";
import { OverviewContextProvider } from "./context";

export const OverviewPage = (): React.ReactNode => {
  return (
    <OverviewContextProvider>
      <div className="space-y-5">
        <OverviewHeader />
        <OverviewCards />
        <RecentRuns />
      </div>
    </OverviewContextProvider>
  );
};
