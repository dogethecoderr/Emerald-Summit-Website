/** The foundation's website. Wherever its seal and name show, they are one link here, in a new tab. */
export const EAF_HOME_URL = 'https://www.ehsacademics.org/home';

/**
 * EHS Academic Foundation seal (navy ring, green EAF, "Empathy | Academics |
 * Fellowship"). Cropped from the foundation's artwork to a 512px square on
 * white, at public/brand/eaf-logo.png; show it inside a white circle.
 */
export default function EafLogo() {
  return (
    <img
      src="/brand/eaf-logo.png"
      alt=""
      draggable={false}
      className="block h-full w-full object-contain"
    />
  );
}
