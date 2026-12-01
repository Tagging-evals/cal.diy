import prisma from "@calcom/prisma";
import type { Prisma } from "@calcom/prisma/client";
import { teamMetadataSchema, userMetadata } from "@calcom/prisma/zod-utils";
import type { TrpcSessionUser } from "@calcom/trpc/server/types";
import type { Session } from "next-auth";

type PendoMetadataOptions = {
  ctx: {
    user: NonNullable<TrpcSessionUser>;
    session: Session;
  };
};

const pendoUserSelect = {
  id: true,
  uuid: true,
  email: true,
  name: true,
  username: true,
  role: true,
  createdDate: true,
  lastActiveAt: true,
  trialEndsAt: true,
  emailVerified: true,
  completedOnboarding: true,
  identityProvider: true,
  twoFactorEnabled: true,
  locale: true,
  timeZone: true,
  timeFormat: true,
  weekStart: true,
  appTheme: true,
  verified: true,
  locked: true,
  isPlatformManaged: true,
  creationSource: true,
  hideBranding: true,
  metadata: true,
} satisfies Prisma.UserSelect;

const pendoOrganizationSelect = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
  isOrganization: true,
  isPlatform: true,
  isPrivate: true,
  pendingPayment: true,
  hideBranding: true,
  timeZone: true,
  smsLockState: true,
  metadata: true,
  organizationSettings: {
    select: {
      isOrganizationVerified: true,
      isOrganizationConfigured: true,
      isAdminReviewed: true,
      isAdminAPIEnabled: true,
    },
  },
} satisfies Prisma.TeamSelect;

type PendoUser = Prisma.UserGetPayload<{ select: typeof pendoUserSelect }>;
type PendoOrganization = Prisma.TeamGetPayload<{ select: typeof pendoOrganizationSelect }>;

function toIsoString(date: Date | null | undefined): string | null {
  if (!date) return null;
  return date.toISOString();
}

function buildVisitor(user: PendoUser, session: Session, organizationId: number | null) {
  const parsedUserMetadata = userMetadata.safeParse(user.metadata);
  return {
    id: user.id,
    uuid: user.uuid,
    email: user.email,
    full_name: user.name,
    username: user.username,
    // The session reports INACTIVE_ADMIN for admins who haven't met the security requirements yet.
    role: session.user.role ?? user.role,
    organizationId,
    orgRole: session.user.org?.role ?? null,
    createdDate: toIsoString(user.createdDate),
    lastActiveAt: toIsoString(user.lastActiveAt),
    trialEndsAt: toIsoString(user.trialEndsAt),
    emailVerified: toIsoString(user.emailVerified),
    completedOnboarding: user.completedOnboarding,
    identityProvider: user.identityProvider,
    twoFactorEnabled: user.twoFactorEnabled,
    locale: user.locale,
    timeZone: user.timeZone,
    timeFormat: user.timeFormat,
    weekStart: user.weekStart,
    appTheme: user.appTheme,
    verified: user.verified,
    locked: user.locked,
    isPlatformManaged: user.isPlatformManaged,
    creationSource: user.creationSource,
    hideBranding: user.hideBranding,
    isPremium: parsedUserMetadata.data?.isPremium ?? null,
    belongsToActiveTeam: session.user.belongsToActiveTeam ?? null,
  };
}

function buildAccount(organization: PendoOrganization) {
  const teamMetadata = teamMetadataSchema.safeParse(organization.metadata).data;
  const settings = organization.organizationSettings;
  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    createdAt: toIsoString(organization.createdAt),
    isOrganization: organization.isOrganization,
    isPlatform: organization.isPlatform,
    isPrivate: organization.isPrivate,
    pendingPayment: organization.pendingPayment,
    hideBranding: organization.hideBranding,
    timeZone: organization.timeZone,
    smsLockState: organization.smsLockState,
    orgSeats: teamMetadata?.orgSeats ?? null,
    orgPricePerSeat: teamMetadata?.orgPricePerSeat ?? null,
    billingPeriod: teamMetadata?.billingPeriod ?? null,
    isOrganizationVerified: settings?.isOrganizationVerified ?? null,
    isOrganizationConfigured: settings?.isOrganizationConfigured ?? null,
    isAdminReviewed: settings?.isAdminReviewed ?? null,
    isAdminAPIEnabled: settings?.isAdminAPIEnabled ?? null,
  };
}

async function findOrganization(organizationId: number | null): Promise<PendoOrganization | null> {
  if (!organizationId) return null;
  return prisma.team.findUnique({ where: { id: organizationId }, select: pendoOrganizationSelect });
}

export const pendoMetadataHandler = async ({ ctx }: PendoMetadataOptions) => {
  const { user: sessionUser, session } = ctx;
  const organizationId = session.user.org?.id ?? sessionUser.organizationId ?? null;

  const [user, organization] = await Promise.all([
    prisma.user.findUnique({ where: { id: sessionUser.id }, select: pendoUserSelect }),
    findOrganization(organizationId),
  ]);

  if (!user) return null;

  return {
    visitor: buildVisitor(user, session, organizationId),
    account: organization ? buildAccount(organization) : null,
  };
};
