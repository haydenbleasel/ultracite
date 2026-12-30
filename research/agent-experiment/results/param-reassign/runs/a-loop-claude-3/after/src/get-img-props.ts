import { getImageBlurSvg } from "./image-blur-svg";
import { imageConfigDefault } from "./image-config";
import type { ImageConfigComplete } from "./image-config";
import type {
  ImageLoader,
  ImageLoaderWithConfig,
  ImageProps,
  ImgProps,
  PlaceholderValue,
  PreparedImageConfig,
  StaticImport,
  StaticRequire,
  Style,
} from "./image-types";
import { generateImgAttrs } from "./img-attrs";

function isStaticRequire(src: StaticImport): src is StaticRequire {
  return (src as StaticRequire).default !== undefined;
}

function isStaticImport(src: string | StaticImport): src is StaticImport {
  return (
    !!src &&
    typeof src === "object" &&
    (isStaticRequire(src) || src.src !== undefined)
  );
}

function getInt(x: unknown): number | undefined {
  if (x === undefined) {
    return x;
  }
  if (typeof x === "number") {
    return Number.isFinite(x) ? x : Number.NaN;
  }
  if (typeof x === "string" && /^[0-9]+$/.test(x)) {
    return Number.parseInt(x, 10);
  }
  return Number.NaN;
}

/**
 * A shared function, used on both client and server, to generate the props for <img>.
 */
export function getImgProps(
  {
    src,
    sizes,
    unoptimized = false,
    preload = false,
    loading,
    className,
    quality,
    width,
    height,
    fill = false,
    style,
    overrideSrc,
    placeholder = "empty",
    blurDataURL,
    layout,
    ...rest
  }: ImageProps,
  _state: {
    defaultLoader: ImageLoaderWithConfig;
    imgConf?: ImageConfigComplete;
  }
): {
  props: ImgProps;
  meta: {
    unoptimized: boolean;
    preload: boolean;
    placeholder: PlaceholderValue;
    fill: boolean;
  };
} {
  const { imgConf, defaultLoader } = _state;
  const c = imgConf || imageConfigDefault;
  const allSizes = [...c.deviceSizes, ...c.imageSizes];
  allSizes.sort((a, b) => a - b);
  c.deviceSizes.sort((a, b) => a - b);
  c.qualities?.sort((a, b) => a - b);
  const config: PreparedImageConfig = { ...c, allSizes };

  let loader: ImageLoaderWithConfig = rest.loader || defaultLoader;

  // Remove property so it's not spread on <img> element
  delete rest.loader;

  // This special value indicates that the user
  // didn't define a "loader" prop or "loader" config.
  const isDefaultLoader = "__next_img_default" in loader;

  if (isDefaultLoader) {
    if (config.loader === "custom") {
      throw new Error(
        `Image with src "${src}" is missing "loader" prop.` +
          `\nRead more: https://nextjs.org/docs/messages/next-image-missing-loader`
      );
    }
  } else {
    // The user defined a "loader" prop or config.
    // Since the config object is internal only, we
    // must not pass it to the user-defined "loader".
    const customImageLoader = loader as ImageLoader;
    loader = (obj) => {
      const { config: _, ...opts } = obj;
      return customImageLoader(opts);
    };
  }

  let resolvedFill = fill;
  let resolvedStyle = style;
  let resolvedSizes = sizes;
  if (layout) {
    if (layout === "fill") {
      resolvedFill = true;
    }
    const layoutToStyle: Record<string, Record<string, string> | undefined> = {
      intrinsic: { maxWidth: "100%", height: "auto" },
      responsive: { width: "100%", height: "auto" },
    };
    const layoutToSizes: Record<string, string | undefined> = {
      responsive: "100vw",
      fill: "100vw",
    };
    const layoutStyle = layoutToStyle[layout];
    if (layoutStyle) {
      resolvedStyle = { ...style, ...layoutStyle };
    }
    const layoutSizes = layoutToSizes[layout];
    if (layoutSizes && !sizes) {
      resolvedSizes = layoutSizes;
    }
  }

  let staticSrc = "";
  let widthInt = getInt(width);
  let heightInt = getInt(height);
  let blurWidth: number | undefined;
  let blurHeight: number | undefined;
  let resolvedBlurDataURL = blurDataURL;
  if (isStaticImport(src)) {
    const staticImageData = isStaticRequire(src) ? src.default : src;

    if (!staticImageData.src) {
      throw new Error(
        `An object should only be passed to the image component src parameter if it comes from a static image import. It must include src. Received ${JSON.stringify(
          staticImageData
        )}`
      );
    }

    blurWidth = staticImageData.blurWidth;
    blurHeight = staticImageData.blurHeight;
    resolvedBlurDataURL = blurDataURL || staticImageData.blurDataURL;
    staticSrc = staticImageData.src;

    if (!resolvedFill) {
      if (!widthInt && !heightInt) {
        widthInt = staticImageData.width;
        heightInt = staticImageData.height;
      } else if (widthInt && !heightInt) {
        const ratio = widthInt / staticImageData.width;
        heightInt = Math.round(staticImageData.height * ratio);
      }
    }
  }
  const resolvedSrc = typeof src === "string" ? src : staticSrc;

  let isLazy = !preload && (loading === "lazy" || loading === undefined);
  let resolvedUnoptimized = unoptimized;
  if (
    !resolvedSrc ||
    resolvedSrc.startsWith("data:") ||
    resolvedSrc.startsWith("blob:")
  ) {
    // https://developer.mozilla.org/docs/Web/HTTP/Basics_of_HTTP/Data_URIs
    resolvedUnoptimized = true;
    isLazy = false;
  }
  if (config.unoptimized) {
    resolvedUnoptimized = true;
  }
  if (
    isDefaultLoader &&
    !config.dangerouslyAllowSVG &&
    resolvedSrc.split("?", 1)[0].endsWith(".svg")
  ) {
    // Special case to make svg serve as-is to avoid proxying
    // through the built-in Image Optimization API.
    resolvedUnoptimized = true;
  }

  if (resolvedFill) {
    if (width) {
      throw new Error(
        `Image with src "${resolvedSrc}" has both "width" and "fill" properties. Only one should be used.`
      );
    }
  } else {
    if (widthInt === undefined) {
      throw new TypeError(
        `Image with src "${resolvedSrc}" is missing required "width" property.`
      );
    } else if (isNaN(widthInt)) {
      throw new TypeError(
        `Image with src "${resolvedSrc}" has invalid "width" property. Expected a numeric value in pixels but received "${width}".`
      );
    }
    if (heightInt === undefined) {
      throw new TypeError(
        `Image with src "${resolvedSrc}" is missing required "height" property.`
      );
    }
  }
  if (placeholder === "blur" && !resolvedBlurDataURL) {
    throw new Error(
      `Image with src "${resolvedSrc}" has "placeholder='blur'" property but is missing the "blurDataURL" property.`
    );
  }

  const imgStyle: Style = Object.assign(
    resolvedFill
      ? {
          position: "absolute",
          height: "100%",
          width: "100%",
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
        }
      : {},
    { color: "transparent" },
    resolvedStyle
  );

  const backgroundImage =
    placeholder === "empty"
      ? null
      : placeholder === "blur"
        ? `url("data:image/svg+xml;charset=utf-8,${getImageBlurSvg({
            widthInt,
            heightInt,
            blurWidth,
            blurHeight,
            blurDataURL: resolvedBlurDataURL || "", // assume not undefined
          })}")`
        : `url("${placeholder}")`; // assume `data:image/`

  const placeholderStyle: Style = backgroundImage
    ? {
        backgroundSize: "cover",
        backgroundPosition: "50% 50%",
        backgroundRepeat: "no-repeat",
        backgroundImage,
      }
    : {};

  const imgAttributes = generateImgAttrs({
    config,
    src: resolvedSrc,
    unoptimized: resolvedUnoptimized,
    width: widthInt,
    quality: getInt(quality),
    sizes: resolvedSizes,
    loader,
  });

  const props: ImgProps = {
    ...rest,
    loading: isLazy ? "lazy" : loading,
    width: widthInt,
    height: heightInt,
    className,
    style: { ...imgStyle, ...placeholderStyle },
    sizes: imgAttributes.sizes,
    srcSet: imgAttributes.srcSet,
    src: overrideSrc || imgAttributes.src,
  };
  const meta = {
    unoptimized: resolvedUnoptimized,
    preload,
    placeholder,
    fill: resolvedFill,
  };
  return { props, meta };
}
