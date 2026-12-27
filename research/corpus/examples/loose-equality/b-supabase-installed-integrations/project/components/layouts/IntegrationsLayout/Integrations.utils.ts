// Adapted from supabase/supabase apps/studio/components/layouts/IntegrationsLayout/Integrations.utils.ts at commit 09f80f528ec47569841408a81668dff90525c48a
// (Apache-2.0; LICENSE in this folder): https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/layouts/IntegrationsLayout/Integrations.utils.ts#L1

import type { IntegrationsData } from '@/data/integrations/integrations-query'
import type { IntegrationName } from '@/data/integrations/integrations.types'
import type { Organization } from '@/types'

export function getHasInstalledObject({
  integrationName,
  integrationData,
  organizationsData,
  installationId,
}: {
  integrationName: IntegrationName
  integrationData: IntegrationsData
  organizationsData: Organization[]
  installationId?: string | number
}): { [orgSlug: string]: boolean } {
  if (integrationName === 'Vercel') {
    return Object.fromEntries(
      organizationsData
        .map((org) => [
          org.slug,
          Boolean(
            integrationData.find(
              (integration) =>
                integration.organization.slug === org.slug &&
                integration.integration.name === 'Vercel'
            )
          ),
        ])
        .filter(([, v]) => Boolean(v))
    )
  }

  if (integrationName === 'GitHub') {
    return Object.fromEntries(
      organizationsData
        .map((org) => [
          org.slug,
          Boolean(
            integrationData.find(
              (integration) =>
                integration.organization.slug === org.slug &&
                integration.integration.name === 'GitHub' &&
                integration.metadata !== undefined &&
                'installation_id' in (integration.metadata as any) &&
                (integration.metadata as any).installation_id == installationId
            )
          ),
        ])
        .filter(([, v]) => Boolean(v))
    )
  }

  return {}
}
