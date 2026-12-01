type PendoMetadataValue = string | number | boolean | null | undefined;

interface PendoVisitor {
  id: string | number;
  [key: string]: PendoMetadataValue;
}

interface PendoAccount {
  id: string | number;
  [key: string]: PendoMetadataValue;
}

interface PendoIdentity {
  visitor: PendoVisitor;
  account?: PendoAccount;
}

interface PendoLocationTransform {
  attr: "search" | "hash" | "pathname" | "hostname" | "href" | "protocol";
  action: "AllowOnlyKeys" | "ExcludeKeys" | "AddTo" | "Replace" | "Clear" | "ForceSecure";
  data?: string | string[] | ((value: string, url: URL) => string | string[]);
}

interface PendoInitializeOptions extends PendoIdentity {
  location?: {
    transforms: PendoLocationTransform[];
  };
}

interface PendoAgent {
  initialize: (options: PendoInitializeOptions) => void;
  identify: (identity: PendoIdentity) => void;
  // The install snippet does not stub clearSession, so it only exists after the agent script loads.
  clearSession?: () => void;
}

declare var pendo: PendoAgent | undefined;
