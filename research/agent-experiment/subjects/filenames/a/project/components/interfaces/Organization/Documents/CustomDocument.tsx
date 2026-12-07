/*
 * Source:    supabase/supabase — apps/studio/components/interfaces/Organization/Documents/CustomDocument.tsx (whole file)
 * Commit:    09f80f528ec47569841408a81668dff90525c48a
 * Permalink: https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/Documents/CustomDocument.tsx
 * License:   Apache-2.0 (LICENSE in this folder)
 */
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "ui";

import {
  ScaffoldContainer,
  ScaffoldSection,
  ScaffoldSectionContent,
  ScaffoldSectionDetail,
} from "@/components/layouts/Scaffold";
import type { CustomContentTypes } from "@/hooks/custom-content/CustomContent.types";

interface CustomDocumentProps {
  doc: CustomContentTypes["organizationLegalDocuments"][number];
}

export const CustomDocument = ({ doc }: CustomDocumentProps) => (
  <ScaffoldContainer id={doc.id}>
    <ScaffoldSection className="py-12">
      <ScaffoldSectionDetail>
        <p className="m-0 text-base">{doc.name}</p>
        <div className="text-foreground-light space-y-2 text-sm [&_p]:m-0">
          <p>{doc.description}</p>
        </div>
      </ScaffoldSectionDetail>
      <ScaffoldSectionContent>
        <div className="h-full items-center justify-center @lg:flex">
          <Button asChild iconRight={<ExternalLinkIcon />}>
            <a
              download
              href={doc.action.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              {doc.action.text}
            </a>
          </Button>
        </div>
      </ScaffoldSectionContent>
    </ScaffoldSection>
  </ScaffoldContainer>
);
