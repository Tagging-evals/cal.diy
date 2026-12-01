"use client";

import { trpc } from "@calcom/trpc/react";
import { useSession } from "next-auth/react";
import { useEffect } from "react";

// Transforms run on every URL the SDK records, so each generic key name is only stripped on the page
// that receives it as a credential.
const SENSITIVE_QUERY_KEYS_BY_PATHNAME = new Map<string, string[]>([
  ["/auth/verify-email-change", ["token"]],
  ["/signup", ["token"]],
  ["/auth/oauth2/authorize", ["state"]],
  ["/apps/alby/setup", ["code"]],
  ["/apps/btcpayserver/setup", ["code"]],
  ["/apps/hitpay/setup", ["code"]],
]);

// The password reset request ID in this path works as a reset token until it expires.
const PASSWORD_RESET_PATH = /^\/auth\/forgot-password\/[^/]+/;

const pendoLocationTransforms: PendoLocationTransform[] = [
  {
    attr: "search",
    action: "ExcludeKeys",
    data: (_search, url) => SENSITIVE_QUERY_KEYS_BY_PATHNAME.get(url?.pathname ?? "") ?? [],
  },
  {
    attr: "pathname",
    action: "Replace",
    data: (pathname) => String(pathname || "").replace(PASSWORD_RESET_PATH, "/auth/forgot-password/redacted"),
  },
];

// The SDK ignores every initialize call after the first one, so guard against remounts and Strict Mode.
let isPendoInitialized = false;

function initializePendo() {
  if (isPendoInitialized || !window.pendo) return;
  isPendoInitialized = true;
  window.pendo.initialize({
    visitor: { id: "" },
    location: { transforms: pendoLocationTransforms },
  });
}

export function clearPendoSession() {
  window.pendo?.clearSession?.();
}

export function PendoTracker() {
  const { status } = useSession();
  const { data } = trpc.viewer.me.pendoMetadata.useQuery(undefined, {
    enabled: status === "authenticated",
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    initializePendo();
  }, []);

  useEffect(() => {
    if (!data) return;
    window.pendo?.identify(
      data.account ? { visitor: data.visitor, account: data.account } : { visitor: data.visitor }
    );
  }, [data]);

  return null;
}
