// Renders the approved Onterris logo artwork. Per the brand guidelines the
// logo must never be recreated or typeset — these SVGs are the official files
// (web/public/brand/). Use `positive` on light backgrounds, `negative` on dark.
// The wrapper padding preserves the required clear space around the mark.

export function Logo({
  variant = "positive",
  width = 150,
  className = "",
}: {
  variant?: "positive" | "negative";
  width?: number;
  className?: string;
}) {
  const src =
    variant === "negative"
      ? "/brand/onterris-negative.svg"
      : "/brand/onterris-positive.svg";
  // Artwork aspect ratio is 2626.24 x 952.64.
  const height = Math.round((width * 952.64) / 2626.24);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Onterris"
      width={width}
      height={height}
      className={className}
    />
  );
}
