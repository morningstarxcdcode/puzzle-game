import { BRAND_COLORS } from "../lib/theme";

const brandColorEntries = [
  ["Ink", BRAND_COLORS.ink],
  ["Primary", BRAND_COLORS.primary],
  ["Tint Blue", BRAND_COLORS.tintBlue],
  ["Accent Orange", BRAND_COLORS.accentOrange],
  ["Mist", BRAND_COLORS.mist],
  ["White", BRAND_COLORS.white],
  ["Violet", BRAND_COLORS.violet],
  ["Deep Indigo", BRAND_COLORS.deepIndigo],
  ["Frost", BRAND_COLORS.frost],
  ["Powder", BRAND_COLORS.powder],
  ["Slate", BRAND_COLORS.slate],
  ["Cobalt", BRAND_COLORS.cobalt],
  ["Steel", BRAND_COLORS.steel],
  ["Lilac", BRAND_COLORS.lilac]
] as const;

const flaticonAssets = [
  {
    label: "Puzzle",
    pageUrl: "https://www.flaticon.com/free-icon/puzzle_147380",
    author: "Freepik",
    iconClass: "bi bi-puzzle-fill"
  },
  {
    label: "Logic",
    pageUrl: "https://www.flaticon.com/free-icon/brain_2591936",
    author: "Freepik",
    iconClass: "fa-solid fa-brain"
  },
  {
    label: "Streaks",
    pageUrl: "https://www.flaticon.com/free-icon/trophy_4692522",
    author: "Freepik",
    iconClass: "fa-solid fa-trophy"
  }
] as const;

export const Footer = (): JSX.Element => {
  return (
    <footer id="resources" className="footer glass reveal" aria-label="Footer resources">
      <div>
        <h3>
          <i className="bi bi-journal-bookmark-fill" aria-hidden="true" />
          Brand Resources
        </h3>
        <p className="font-body-medium">Official links for brand, fonts, logo, and icon compliance.</p>
      </div>

      <div className="brand-grid">
        <section className="brand-block" aria-label="Meet our logo">
          <h4 className="font-open-semi-condensed">
            <i className="fa-solid fa-gem" aria-hidden="true" />
            Meet Our Logo
          </h4>
          <a href="/assets/brand/logo/logo.webp" download="bluestock-logo.webp" className="logo-preview" aria-label="Download logo webp">
            <picture className="brand-logo-wrap">
              <source srcSet="/assets/brand/logo/logo.webp" type="image/webp" />
              <source srcSet="/assets/brand/logo/logo.png" type="image/png" />
              <img src="/assets/brand/logo/logo.jpg" alt="Bluestock official logo" className="brand-logo" loading="lazy" />
            </picture>
          </a>
          <div className="logo-downloads">
            <a href="/assets/brand/logo/logo.jpg" download="bluestock-logo.jpg">
              <i className="fa-solid fa-file-image" aria-hidden="true" />
              JPG
            </a>
            <a href="/assets/brand/logo/logo.png" download="bluestock-logo.png">
              <i className="fa-solid fa-file-image" aria-hidden="true" />
              PNG
            </a>
            <a href="/assets/brand/logo/logo.webp" download="bluestock-logo.webp">
              <i className="fa-solid fa-file-image" aria-hidden="true" />
              WEBP
            </a>
          </div>
        </section>

        <section className="brand-block" aria-label="Brand colors">
          <h4 className="font-open-semi-condensed">
            <i className="bi bi-palette-fill" aria-hidden="true" />
            Brand Colors
          </h4>
          <ul className="brand-swatch-list">
            {brandColorEntries.map(([label, hex]) => (
              <li key={hex}>
                <span
                  className={`brand-swatch ${hex === BRAND_COLORS.white ? "white" : ""}`}
                  style={{ backgroundColor: hex }}
                  aria-hidden="true"
                />
                <span className="font-open-condensed">{label}</span>
                <code>{hex}</code>
              </li>
            ))}
          </ul>
        </section>

        <section className="brand-block" aria-label="Typography">
          <h4 className="font-open-semi-condensed">
            <i className="bi bi-type" aria-hidden="true" />
            Typography
          </h4>
          <div className="font-preview-grid">
            <article>
              <strong className="font-heading-italic">Poppins</strong>
              <p>Primary headings and key stat values.</p>
            </article>
            <article>
              <strong className="font-body-bold">Open Sans</strong>
              <p>Main gameplay and guidance text.</p>
            </article>
            <article>
              <strong className="font-open-condensed">Open Sans Condensed</strong>
              <p>Compact labels, chips, and metadata.</p>
            </article>
            <article>
              <strong className="font-open-semi-condensed">Open Sans SemiCondensed</strong>
              <p>Tooltips, helper copy, and secondary UI text.</p>
            </article>
          </div>
        </section>
      </div>

      <ul className="resource-list">
        <li>
          <a href="https://bluestock.in/developers/brand-guide/" target="_blank" rel="noreferrer">
            <i className="fa-solid fa-shield-halved" aria-hidden="true" />
            Bluestock Brand Guide
          </a>
        </li>
        <li>
          <a href="https://fontawesome.com/" target="_blank" rel="noreferrer">
            <i className="fa-solid fa-icons" aria-hidden="true" />
            Font Awesome
          </a>
        </li>
        <li>
          <a href="https://icons.getbootstrap.com/" target="_blank" rel="noreferrer">
            <i className="bi bi-bootstrap-fill" aria-hidden="true" />
            Bootstrap Icons
          </a>
        </li>
        <li>
          <a href="https://www.flaticon.com/" target="_blank" rel="noreferrer">
            <i className="fa-solid fa-link" aria-hidden="true" />
            Flaticon
          </a>
        </li>
      </ul>

      <div className="flaticon-strip" aria-label="Flaticon preview icons">
        {flaticonAssets.map((asset) => (
          <a key={asset.label} href={asset.pageUrl} target="_blank" rel="noreferrer" className="flaticon-chip">
            <span className="flaticon-icon" aria-hidden="true">
              <i className={asset.iconClass} aria-hidden="true" />
            </span>
            {asset.label}
          </a>
        ))}
      </div>
      <ul className="flaticon-attribution-list">
        {flaticonAssets.map((asset) => (
          <li key={`${asset.label}-attribution`}>
            <a href={asset.pageUrl} target="_blank" rel="noreferrer">
              {asset.label}
            </a>{" "}
            icon designed by{" "}
            <a href="https://www.flaticon.com/authors/freepik" target="_blank" rel="noreferrer">
              {asset.author}
            </a>{" "}
            from{" "}
            <a href="https://www.flaticon.com/" target="_blank" rel="noreferrer">
              Flaticon
            </a>
            .
          </li>
        ))}
      </ul>

      <p className="attribution-note">
        Fonts are self-hosted from provided SIL OFL assets. Flaticon previews run in free-tier mode with explicit
        author attribution and Flaticon license links.
      </p>
      <p className="attribution-note">
        License reference:{" "}
        <a href="https://www.flaticon.com/legal" target="_blank" rel="noreferrer">
          https://www.flaticon.com/legal
        </a>
      </p>
    </footer>
  );
};
