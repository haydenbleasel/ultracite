/*
 * Source:    supabase/supabase — apps/studio/components/interfaces/Organization/Documents/DPA.tsx (whole file)
 * Commit:    09f80f528ec47569841408a81668dff90525c48a
 * Permalink: https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/Documents/DPA.tsx
 * License:   Apache-2.0 (LICENSE in this folder)
 */
import { Button } from "ui";

import {
  ScaffoldSection,
  ScaffoldSectionContent,
  ScaffoldSectionDetail,
} from "@/components/layouts/Scaffold";
import { InlineLink } from "@/components/ui/InlineLink";
import { useTrack } from "@/lib/telemetry/track";

export const DPA = () => {
  const track = useTrack();

  return (
    <ScaffoldSection className="py-12">
      <ScaffoldSectionDetail>
        <h4 className="mb-5">Data Processing Addendum (DPA)</h4>
        <div className="text-foreground-light space-y-2 text-sm [&_p]:m-0">
          <p>
            Our Data Processing Addendum is incorporated into our{" "}
            <InlineLink href="https://supabase.com/terms">
              Terms of Service
            </InlineLink>
            , so all organizations get its protections automatically. No
            separate signed DPA is needed.
          </p>
          <p>
            If you signed a DPA with us previously, that agreement remains
            binding.
          </p>
        </div>
      </ScaffoldSectionDetail>
      <ScaffoldSectionContent>
        <div className="h-full items-center justify-center @lg:flex">
          <Button asChild>
            <a
              href="https://supabase.com/legal/customer-resources/data-processing-addendum"
              target="_blank"
              rel="noreferrer noopener"
              onClick={() =>
                track("document_view_button_clicked", { documentName: "DPA" })
              }
            >
              View DPA
            </a>
          </Button>
        </div>
      </ScaffoldSectionContent>
    </ScaffoldSection>
  );
};
