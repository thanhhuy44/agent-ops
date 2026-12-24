import { createFileRoute } from "@tanstack/react-router";

import { JoinContextProvider } from "@/features/workspace/context/join";
import { JoinPage } from "@/features/workspace/join";

const JoinRouteComponent = (): React.ReactNode => {
  const params = Route.useParams();
  return (
    <JoinContextProvider token={params.token}>
      <JoinPage />
    </JoinContextProvider>
  );
};

export const Route = createFileRoute("/_authenicated/join/$token")({
  component: JoinRouteComponent,
});
