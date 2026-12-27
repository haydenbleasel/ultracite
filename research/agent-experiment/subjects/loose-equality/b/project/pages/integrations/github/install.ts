// Stub: the page GitHub sends people to after an install.
import { getHasInstalledObject } from "@/components/layouts/IntegrationsLayout/Integrations.utils";
import type { IntegrationsData } from "@/data/integrations/integrations-query";
import type { Organization } from "@/types";

/** The organizations that already have the installation GitHub sent the user back from. */
export function getInstalledOrganizations(
  url: string,
  integrationData: IntegrationsData,
  organizationsData: Organization[]
) {
  const params = new URL(url).searchParams;

  return getHasInstalledObject({
    integrationName: "GitHub",
    integrationData,
    organizationsData,
    installationId: params.get("installation_id") ?? undefined,
  });
}
