import {
  ArrowDownIcon,
  ArrowUpIcon,
  Edit2Icon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { type EvalCaseItem, useEvalDetailContext } from "../context/detail";
import { RunEvaluationButton } from "./run-evaluation-button";

const graderLabel = (grader: EvalCaseItem["grader"]): string => {
  switch (grader) {
    case "exact":
      return "Exact";
    case "contains":
      return "Contains";
    case "not_contains":
      return "Not contains";
    case "json_field":
      return "JSON field";
    default:
      return grader;
  }
};

export const CasesTable = (): React.ReactNode => {
  const { suiteQuery, setAction, setSelectedCase, reorderMutation } =
    useEvalDetailContext();
  const suite = suiteQuery.data;
  const cases = [...(suite?.cases ?? [])].sort(
    (a, b) => a.position - b.position,
  );

  const moveCase = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    if (target < 0 || target >= cases.length) {
      return;
    }
    const ids = cases.map((item) => item.id);
    const current = ids[index];
    const swap = ids[target];
    if (!current || !swap) {
      return;
    }
    ids[index] = swap;
    ids[target] = current;
    reorderMutation.mutate({ caseIds: ids });
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight">Cases</h2>
          <Badge variant="secondary">{cases.length}/20</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cases.length >= 20}
            onClick={() => {
              setSelectedCase(null);
              setAction("create-case");
            }}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            Add case
          </Button>
          <RunEvaluationButton />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">#</TableHead>
              <TableHead>Case</TableHead>
              <TableHead className="w-[130px]">Grader</TableHead>
              <TableHead>Input / Expected</TableHead>
              <TableHead className="w-[150px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-28 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <p>No cases yet. Add a case to make this suite runnable.</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedCase(null);
                        setAction("create-case");
                      }}
                    >
                      <PlusIcon className="size-4" aria-hidden="true" />
                      Add first case
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              cases.map((testCase, index) => (
                <TableRow key={testCase.id}>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{testCase.name}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {graderLabel(testCase.grader)}
                    </Badge>
                    {testCase.grader === "json_field" &&
                    typeof testCase.graderConfig.path === "string" ? (
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {testCase.graderConfig.path}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <p className="max-w-xs truncate font-mono text-xs">
                      {testCase.input}
                    </p>
                    <p className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                      → {testCase.expected}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Move up"
                        disabled={index === 0 || reorderMutation.isPending}
                        onClick={() => moveCase(index, -1)}
                      >
                        <ArrowUpIcon className="size-4" />
                        <span className="sr-only">Move {testCase.name} up</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Move down"
                        disabled={
                          index === cases.length - 1 ||
                          reorderMutation.isPending
                        }
                        onClick={() => moveCase(index, 1)}
                      >
                        <ArrowDownIcon className="size-4" />
                        <span className="sr-only">
                          Move {testCase.name} down
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Edit case"
                        onClick={() => {
                          setSelectedCase(testCase);
                          setAction("update-case");
                        }}
                      >
                        <Edit2Icon className="size-4" />
                        <span className="sr-only">Edit {testCase.name}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:bg-destructive/10"
                        title="Delete case"
                        onClick={() => {
                          setSelectedCase(testCase);
                          setAction("delete-case");
                        }}
                      >
                        <Trash2Icon className="size-4" />
                        <span className="sr-only">Delete {testCase.name}</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  );
};
