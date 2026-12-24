import { createContext, type ReactNode, useContext } from "react";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useParams, useSearch } from "@tanstack/react-router";

import { orpc } from "@/orpc/client";

export interface AuditEntry {
  id: string;
  workspaceId: string;
  actorUserId: string | null;
  actorAgentId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date | string;
  actorName: string | null;
  actorEmail: string | null;
}

export interface AuditContextType {
  workspaceSlug: string;
  listQuery: UseQueryResult<ListResponse<AuditEntry[]>, Error>;
}

const AuditContext = createContext<AuditContextType>({} as AuditContextType);

export const AuditContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/audit/",
  });
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/audit/",
  });

  const listQuery = useQuery(
    orpc.audit.list.queryOptions({
      input: {
        workspaceSlug,
        page: searchParams.page,
        limit: searchParams.limit,
        action: searchParams.action,
      },
    }),
  );

  return (
    <AuditContext.Provider value={{ workspaceSlug, listQuery }}>
      {children}
    </AuditContext.Provider>
  );
};

export const useAuditContext = (): AuditContextType => {
  const context = useContext(AuditContext);
  if (!context) {
    throw new Error("useAuditContext must be used within AuditContextProvider");
  }
  return context;
};
