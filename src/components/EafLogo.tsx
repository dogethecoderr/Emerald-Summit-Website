/** The foundation's website. Wherever its seal and name show, they are one link here, in a new tab. */
export const EAF_HOME_URL = 'https://www.ehsacademics.org/home';
export const EAF_VOLUNTEER_URL = 'https://www.ehsacademics.org/get-involved/parent-volunteers';

/**
 * Emerald Academic Foundation seal (navy ring, green EAF, "Empathy | Academics |
 * Fellowship"). Cropped from the foundation's artwork to a 512px square on
 * white, at public/brand/eaf-logo.png; show it inside a white circle.
 */
export default function EafLogo({ alt = '' }: { /** Only where the name is not written beside it. */ alt?: string }) {
  return (
    <img
      src="/brand/eaf-logo.png"
      alt={alt}
      draggable={false}
      className="block h-full w-full object-contain"
    />
  );
}
