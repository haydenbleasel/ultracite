/*
 * Source:    supabase/supabase — apps/studio/components/interfaces/Organization/Documents/TIA.tsx (whole file)
 * Commit:    09f80f528ec47569841408a81668dff90525c48a
 * Permalink: https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/Documents/TIA.tsx
 * License:   Apache-2.0 (LICENSE in this folder)
 */
import { DownloadIcon } from "lucide-react";
import { Button } from "ui";

import {
  ScaffoldSection,
  ScaffoldSectionContent,
  ScaffoldSectionDetail,
} from "@/components/layouts/Scaffold";
import { useTrack } from "@/lib/telemetry/track";

export const TIA = () => {
  const track = useTrack();

  return (
    <ScaffoldSection className="py-12">
      <ScaffoldSectionDetail>
        <h4 className="mb-5">Transfer Impact Assessment (TIA)</h4>
        <div className="text-foreground-light space-y-2 text-sm [&_p]:m-0">
          <p>
            All organizations can access and use our TIA as part of their
            GDPR-compliant data transfer process.
          </p>
        </div>
      </ScaffoldSectionDetail>
      <ScaffoldSectionContent>
        <div className="h-full items-center justify-center @lg:flex">
          <Button asChild iconRight={<DownloadIcon />}>
            <a
              href="https://supabase.com/downloads/docs/Supabase+TIA+250314.pdf"
              target="_blank"
              rel="noreferrer noopener"
              download={true}
              onClick={() =>
                track("document_view_button_clicked", { documentName: "TIA" })
              }
            >
              Download TIA
            </a>
          </Button>
        </div>
      </ScaffoldSectionContent>
    </ScaffoldSection>
  );
};
