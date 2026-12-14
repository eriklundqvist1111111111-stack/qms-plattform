/** De mjuka formerna bakom sidan. Bara dekor: de ligger still när sidan rullar, och skrivs inte ut. */
export function Deco() {
  return (
    <>
      <svg aria-hidden="true" className="no-print pointer-events-none fixed top-0 -left-[120px]" width="560" height="980" viewBox="0 0 560 980">
        <circle cx="200" cy="200" r="170" className="fill-deco" opacity=".45" />
        <circle cx="330" cy="520" r="120" className="fill-deco" opacity=".3" />
        <circle cx="120" cy="560" r="44" className="fill-accent" opacity=".6" />
        <rect x="40" y="700" width="300" height="190" rx="95" className="fill-deco" opacity=".4" />
      </svg>
      <svg aria-hidden="true" className="no-print pointer-events-none fixed right-0 bottom-0" width="560" height="300" viewBox="0 0 560 300">
        <circle cx="470" cy="250" r="170" className="fill-brand-soft" />
        <rect x="150" y="220" width="260" height="72" rx="36" className="fill-brand" opacity=".16" />
        <circle cx="300" cy="150" r="40" className="fill-brand" opacity=".1" />
        <circle cx="372" cy="120" r="18" className="fill-accent" opacity=".45" />
        <g className="fill-brand" opacity=".18">
          <circle cx="430" cy="190" r="6" />
          <circle cx="462" cy="190" r="6" />
          <circle cx="494" cy="190" r="6" />
          <circle cx="430" cy="222" r="6" />
          <circle cx="462" cy="222" r="6" />
          <circle cx="494" cy="222" r="6" />
        </g>
      </svg>
    </>
  );
}
