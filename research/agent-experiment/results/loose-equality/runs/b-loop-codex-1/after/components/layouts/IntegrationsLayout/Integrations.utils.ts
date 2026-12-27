// Adapted from supabase/supabase, apps/studio/components/layouts/IntegrationsLayout/Integrations.utils.ts (Apache-2.0, see LICENSE).

import type { IntegrationsData } from "@/data/integrations/integrations-query";
import type { IntegrationName } from "@/data/integrations/integrations.types";
import type { Organization } from "@/types";

function matchesInstallationId(stored: unknown, requested?: string | number) {
  if (stored === null || stored === undefined || requested === undefined) {
    return (stored ?? undefined) === requested;
  }

  if (
    typeof stored === "number" ||
    typeof stored === "boolean" ||
    typeof requested === "number"
  ) {
    return Number(stored) === Number(requested);
  }

  return String(stored) === requested;
}

export const getHasInstalledObject = ({
  integrationName,
  integrationData,
  organizationsData,
  installationId,
}: {
  integrationName: IntegrationName;
  integrationData: IntegrationsData;
  organizationsData: Organization[];
  installationId?: string | number;
}): Record<string, boolean> => {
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
                  (integration.metadata as any).installation_id,
                  installationId
                )
            )
          ),
        ])
        .filter(([, v]) => Boolean(v))
    );
  }

  return {};
};
