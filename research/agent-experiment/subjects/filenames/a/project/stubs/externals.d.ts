// Stubs: the packages the copied files import, each export typed any (a few typed so the copied
// calls with type arguments check), and the globals they read.
declare module "@/components/interfaces/Support/SupportLink" {
  export const SupportLink: any;
  export type SupportLink<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/layouts/DefaultLayout" {
  export const DefaultLayout: any;
  export type DefaultLayout<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/layouts/OrganizationLayout" {
  const _default: any;
  export default _default;
}

declare module "@/components/layouts/ProjectLayout/OrganizationSettingsLayout" {
  export const OrganizationSettingsLayout: any;
  export type OrganizationSettingsLayout<
    A = any,
    B = any,
    C = any,
    D = any,
  > = any;
}

declare module "@/components/layouts/Scaffold" {
  export const ScaffoldContainer: any;
  export type ScaffoldContainer<A = any, B = any, C = any, D = any> = any;
  export const ScaffoldDivider: any;
  export type ScaffoldDivider<A = any, B = any, C = any, D = any> = any;
  export const ScaffoldSection: any;
  export type ScaffoldSection<A = any, B = any, C = any, D = any> = any;
  export const ScaffoldSectionContent: any;
  export type ScaffoldSectionContent<A = any, B = any, C = any, D = any> = any;
  export const ScaffoldSectionDetail: any;
  export type ScaffoldSectionDetail<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/ui/InlineLink" {
  export const InlineLink: any;
  export type InlineLink<A = any, B = any, C = any, D = any> = any;
  export const InlineLinkClassName: any;
  export type InlineLinkClassName<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/ui/NoPermission" {
  export const NoPermission: any;
  export type NoPermission<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/ui/UnknownInterface" {
  export const UnknownInterface: any;
  export type UnknownInterface<A = any, B = any, C = any, D = any> = any;
}

declare module "@/components/ui/UpgradePlanButton" {
  export const UpgradePlanButton: any;
  export type UpgradePlanButton<A = any, B = any, C = any, D = any> = any;
}

declare module "@/data/documents/document-query" {
  export const getDocument: any;
  export type getDocument<A = any, B = any, C = any, D = any> = any;
}

declare module "@/hooks/custom-content/CustomContent.types" {
  export const CustomContentTypes: any;
  export type CustomContentTypes<A = any, B = any, C = any, D = any> = any;
}

declare module "@/hooks/custom-content/useCustomContent" {
  export const useCustomContent: any;
  export type useCustomContent<A = any, B = any, C = any, D = any> = any;
}

declare module "@/hooks/misc/useCheckEntitlements" {
  export const useCheckEntitlements: any;
  export type useCheckEntitlements<A = any, B = any, C = any, D = any> = any;
}

declare module "@/hooks/misc/useCheckPermissions" {
  export const useAsyncCheckPermissions: any;
  export type useAsyncCheckPermissions<
    A = any,
    B = any,
    C = any,
    D = any,
  > = any;
}

declare module "@/hooks/misc/useIsFeatureEnabled" {
  export const useIsFeatureEnabled: any;
  export type useIsFeatureEnabled<A = any, B = any, C = any, D = any> = any;
}

declare module "@/hooks/misc/useSelectedOrganization" {
  export const useSelectedOrganizationQuery: any;
  export type useSelectedOrganizationQuery<
    A = any,
    B = any,
    C = any,
    D = any,
  > = any;
}

declare module "@/lib/telemetry/track" {
  export const useTrack: any;
  export type useTrack<A = any, B = any, C = any, D = any> = any;
}

declare module "@/types" {
  export const NextPageWithLayout: any;
  export type NextPageWithLayout<A = any, B = any, C = any, D = any> = any;
}

declare module "@supabase/shared-types/out/constants" {
  export const PermissionAction: any;
  export type PermissionAction<A = any, B = any, C = any, D = any> = any;
}

declare module "common" {
  export const useParams: any;
  export type useParams<A = any, B = any, C = any, D = any> = any;
}

declare module "lucide-react" {
  export const DownloadIcon: any;
  export type DownloadIcon<A = any, B = any, C = any, D = any> = any;
  export const ExternalLinkIcon: any;
  export type ExternalLinkIcon<A = any, B = any, C = any, D = any> = any;
}

declare module "next/link" {
  const _default: any;
  export default _default;
}

declare module "react" {
  export const Fragment: any;
  export type Fragment<A = any, B = any, C = any, D = any> = any;
  export const useState: any;
  export type useState<A = any, B = any, C = any, D = any> = any;
}

declare module "sonner" {
  export const toast: any;
  export type toast<A = any, B = any, C = any, D = any> = any;
}

declare module "ui" {
  export const Button: any;
  export type Button<A = any, B = any, C = any, D = any> = any;
}

declare module "ui-patterns/Dialogs/ConfirmationModal" {
  const _default: any;
  export default _default;
}

declare module "ui-patterns/PageHeader" {
  export const PageHeader: any;
  export type PageHeader<A = any, B = any, C = any, D = any> = any;
  export const PageHeaderDescription: any;
  export type PageHeaderDescription<A = any, B = any, C = any, D = any> = any;
  export const PageHeaderMeta: any;
  export type PageHeaderMeta<A = any, B = any, C = any, D = any> = any;
  export const PageHeaderSummary: any;
  export type PageHeaderSummary<A = any, B = any, C = any, D = any> = any;
  export const PageHeaderTitle: any;
  export type PageHeaderTitle<A = any, B = any, C = any, D = any> = any;
}

declare module "ui-patterns/ShimmeringLoader" {
  export const ShimmeringLoader: any;
  export type ShimmeringLoader<A = any, B = any, C = any, D = any> = any;
}

declare module "react/jsx-runtime" {
  export namespace JSX {
    type Element = any;
    type IntrinsicElements = Record<string, any>;
    interface ElementChildrenAttribute {
      children: {};
    }
  }
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}
