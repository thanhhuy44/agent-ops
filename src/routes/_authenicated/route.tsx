import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { getSession } from "@/lib/auth/functions";

const AuthenticatedLayout = (): React.ReactNode => {
  return <Outlet />;
};

export const Route = createFileRoute("/_authenicated")({
  beforeLoad: async () => {
    const session = await getSession();
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return { user: session.user };
  },
  component: AuthenticatedLayout,
});
