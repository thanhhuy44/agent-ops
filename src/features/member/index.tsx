import { MemberHeader } from "./components/header";
import { InvitesSection } from "./components/invites-section";
import { MembersTable } from "./components/members-table";
import { MemberContextProvider } from "./context";
import { CreateInviteModal } from "./modals/create-invite";
import { InviteLinkModal } from "./modals/invite-link";
import { RemoveMemberModal } from "./modals/remove-member";

export const MembersPage = (): React.ReactNode => {
  return (
    <MemberContextProvider>
      <div className="space-y-5">
        <MemberHeader />
        <MembersTable />
        <InvitesSection />
        <CreateInviteModal />
        <InviteLinkModal />
        <RemoveMemberModal />
      </div>
    </MemberContextProvider>
  );
};
