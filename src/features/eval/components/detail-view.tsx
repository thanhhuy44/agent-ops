import { useEvalDetailContext } from "../context/detail";
import { CasesTable } from "./cases-table";
import { RunsHistory } from "./runs-history";
import { SuiteDetailHeader } from "./suite-detail-header";
import { SystemPromptCard } from "./system-prompt-card";

export const SuiteDetailView = (): React.ReactNode => {
  const { suiteQuery } = useEvalDetailContext();

  if (suiteQuery.isLoading && !suiteQuery.data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-32 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-48 animate-pulse rounded-xl border bg-muted/50" />
      </div>
    );
  }

  if (suiteQuery.isError && !suiteQuery.data) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load eval suite.</p>
        <p className="mt-1 text-sm opacity-80">
          {suiteQuery.error?.message ?? "Please try refreshing the page."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SuiteDetailHeader />
      <SystemPromptCard />
      <CasesTable />
      <RunsHistory />
    </div>
  );
};
