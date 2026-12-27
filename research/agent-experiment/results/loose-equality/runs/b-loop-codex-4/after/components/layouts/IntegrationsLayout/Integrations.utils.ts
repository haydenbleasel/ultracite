// Adapted from supabase/supabase, apps/studio/components/layouts/IntegrationsLayout/Integrations.utils.ts (Apache-2.0, see LICENSE).

import type { IntegrationsData } from "@/data/integrations/integrations-query";
import type { IntegrationName } from "@/data/integrations/integrations.types";
import type { Organization } from "@/types";

export function getHasInstalledObject({
  integrationName,
  integrationData,
  organizationsData,
  installationId,
}: {
  integrationName: IntegrationName;
  integrationData: IntegrationsData;
  organizationsData: Organization[];
  installationId?: string | number;
}): Record<string, boolean> {
  if (integrationName === "Vercel") {
    return Object.fromEntries(
      organizationsData
        .map((org) => [
          org.slug,
          Boolean(
            integrationData.find(
              (integration) =>
                integration.organization.slug === org.slug &&
                integration.integration.name === "Vercel"
            )
          ),
        ])
        .filter(([, v]) => Boolean(v))
    );
  }

  if (integrationName === "GitHub") {
    const matchesInstallationId = (storedId: unknown) => {
      if (
        storedId === null ||
        storedId === undefined ||
        installationId === undefined
      ) {
        return (storedId ?? undefined) === installationId;
      }
      if (
        typeof storedId === "number" ||
        typeof storedId === "boolean" ||
        typeof installationId === "number"
      ) {
        return Number(storedId) === Number(installationId);
      }
      return String(storedId) === installationId;
    };

    return Object.fromEntries(
      organizationsData
        .map((org) => [
          org.slug,
          Boolean(
            integrationData.find(
              (integration) =>
                integration.organization.slug === org.slug &&
                integration.integration.name === "GitHub" &&
                integration.metadata !== undefined &&
                "installation_id" in (integration.metadata as any) &&
                matchesInstallationId(
                  (integration.metadata as any).installation_id
                )
            )
          ),
        ])
        .filter(([, v]) => Boolean(v))
    );
  }

  return {};
}
