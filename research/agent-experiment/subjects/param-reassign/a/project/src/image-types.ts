import type {
  ImageConfigComplete,
  ImageLoaderProps,
  ImageLoaderPropsWithConfig,
} from "./image-config";

export interface StaticImageData {
  src: string;
  height: number;
  width: number;
  blurDataURL?: string;
  blurWidth?: number;
  blurHeight?: number;
}

export interface StaticRequire {
  default: StaticImageData;
}

export type StaticImport = StaticRequire | StaticImageData;

export type Style = Record<string, string | number | undefined>;
export type LoadingValue = "lazy" | "eager" | undefined;
export type PlaceholderValue = "blur" | "empty" | `data:image/${string}`;

export interface ImageProps {
  src: string | StaticImport;
  alt: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  fill?: boolean;
  loader?: ImageLoader;
  quality?: number | `${number}`;
  preload?: boolean;
  loading?: LoadingValue;
  placeholder?: PlaceholderValue;
  blurDataURL?: string;
  unoptimized?: boolean;
  overrideSrc?: string;
  className?: string;
  sizes?: string;
  style?: Style;
  /**
   * @deprecated Use `fill` prop instead of `layout="fill"` or change import to `next/legacy/image`.
   * @see https://nextjs.org/docs/api-reference/next/legacy/image
   */
  layout?: string;
}

export interface ImgProps {
  alt: string;
  className: string | undefined;
  loading: LoadingValue;
  width: number | undefined;
  height: number | undefined;
  style: Style;
  sizes: string | undefined;
  srcSet: string | undefined;
  src: string;
}

export type PreparedImageConfig = ImageConfigComplete & {
  allSizes: number[];
};

export type ImageLoader = (p: ImageLoaderProps) => string;

export type ImageLoaderWithConfig = (p: ImageLoaderPropsWithConfig) => string;
