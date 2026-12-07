/*
 * Source:    supabase/supabase — apps/studio/components/interfaces/Organization/Documents/Documents.tsx (whole file)
 * Commit:    09f80f528ec47569841408a81668dff90525c48a
 * Permalink: https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/Documents/Documents.tsx
 * License:   Apache-2.0 (LICENSE in this folder)
 */
import { Fragment } from "react";

import { SupportLink } from "@/components/interfaces/Support/SupportLink";
import {
  ScaffoldContainer,
  ScaffoldDivider,
  ScaffoldSection,
  ScaffoldSectionDetail,
} from "@/components/layouts/Scaffold";
import { InlineLinkClassName } from "@/components/ui/InlineLink";
import { useCustomContent } from "@/hooks/custom-content/useCustomContent";

import { CustomDocument } from "./custom-document";
import { DPA } from "./dpa";
import { HIPAA } from "./hipaa";
import { ISO27001 } from "./iso-27001";
import { SecurityQuestionnaire } from "./security-questionnaire";
import { SOC2 } from "./soc-2";
import { TIA } from "./tia";

export const Documents = () => {
  const { organizationLegalDocuments } = useCustomContent([
    "organization:legal_documents",
  ]);

  if (Array.isArray(organizationLegalDocuments)) {
    return organizationLegalDocuments.map((doc, idx) => (
      <Fragment key={doc.id}>
        <CustomDocument doc={doc} />
        {idx !== organizationLegalDocuments.length - 1 && <ScaffoldDivider />}
      </Fragment>
    ));
  }

  return (
    <>
      <ScaffoldContainer id="dpa" className="px-6 xl:px-10">
        <DPA />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer id="tia" className="px-6 xl:px-10">
        <TIA />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer id="soc2" className="px-6 xl:px-10">
        <SOC2 />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer id="iso27001" className="px-6 xl:px-10">
        <ISO27001 />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer id="hipaa" className="px-6 xl:px-10">
        <HIPAA />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer id="security-questionnaire" className="px-6 xl:px-10">
        <SecurityQuestionnaire />
      </ScaffoldContainer>

      <ScaffoldDivider />

      <ScaffoldContainer className="px-6 xl:px-10">
        <ScaffoldSection className="py-12">
          <ScaffoldSectionDetail className="col-span-full">
            <p className="text-foreground-light m-0 text-sm">
              <SupportLink className={InlineLinkClassName}>
                Submit a support request
              </SupportLink>{" "}
              if you require additional documents for financial or tax reasons,
              such as a W-9 form.
            </p>
          </ScaffoldSectionDetail>
        </ScaffoldSection>
      </ScaffoldContainer>
    </>
  );
};
