import React from "react";

export default function NextImage({
  src,
  alt = "",
  ...rest
}: React.ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; priority?: boolean }) {
  return <img src={typeof src === "string" ? src : ""} alt={alt} {...rest} />;
}
