/*
 * Source:    supabase/supabase — apps/studio/components/interfaces/Organization/Documents/HIPAA.tsx (whole file)
 * Commit:    09f80f528ec47569841408a81668dff90525c48a
 * Permalink: https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/Documents/HIPAA.tsx
 * License:   Apache-2.0 (LICENSE in this folder)
 */
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "ui";

import {
  ScaffoldSection,
  ScaffoldSectionContent,
  ScaffoldSectionDetail,
} from "@/components/layouts/Scaffold";
import { useTrack } from "@/lib/telemetry/track";

export const HIPAA = () => {
  const track = useTrack();

  return (
    <ScaffoldSection className="py-12">
      <ScaffoldSectionDetail>
        <h4 className="mb-5">HIPAA</h4>
        <div className="text-foreground-light space-y-2 text-sm [&_p]:m-0">
          <p>
            This is only for HIPAA requests. Please ignore this if you already
            have HIPAA enabled.
          </p>
          <p>
            Organizations on the Team Plan or above are eligible for a paid
            HIPAA compliance add-on. You can submit a request here and we will
            get back to you on the pricing and process for your use case.
          </p>
          <p>
            Organizations on the Free or Pro Plan can also submit a request for
            HIPAA. Note that you are still required to upgrade to the Team Plan
            after your request is approved.
          </p>
        </div>
      </ScaffoldSectionDetail>
      <ScaffoldSectionContent>
        <div className="h-full items-center justify-center @lg:flex">
          <Button asChild iconRight={<ExternalLinkIcon />}>
            <a
              href="https://forms.supabase.com/hipaa2"
              target="_blank"
              rel="noreferrer noopener"
              onClick={() => track("hipaa_request_button_clicked")}
            >
              Request HIPAA
            </a>
          </Button>
        </div>
      </ScaffoldSectionContent>
    </ScaffoldSection>
  );
};
