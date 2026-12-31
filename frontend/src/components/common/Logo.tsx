// The ship of the logo, on a 24 x 24 grid; build/icon/trayicon.svg has the same one.
export const CARGO_ON_TOP = { x: 9.5, y: 2.7 };
export const CARGO = [3.8, 9.5, 15.2].map((x) => ({ x, y: 8.6 }));
export const CARGO_SIZE = { width: 5, height: 5, rx: 1 };
export const HULL = "M1.9 14.5H22.1A.7.7 0 0 1 22.7 15.5L20.6 19.9A2.4 2.4 0 0 1 18.4 21.3H5.6A2.4 2.4 0 0 1 3.4 19.9L1.3 15.5A.7.7 0 0 1 1.9 14.5Z";

// The Theseus logo in the color of the text around it.
export function Logo(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={props.className}>
      <rect {...CARGO_ON_TOP} {...CARGO_SIZE} opacity="0.5" />
      {CARGO.map((at) => (
        <rect key={at.x} {...at} {...CARGO_SIZE} />
      ))}
      <path d={HULL} />
    </svg>
  );
}
