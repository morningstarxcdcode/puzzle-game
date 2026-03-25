import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (relativePath: string): string => {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
};

describe("iconography and resource compliance", () => {
  test("keeps mandatory resource links and icon libraries", () => {
    const footer = read("src/components/Footer.tsx");
    const html = read("index.html");
    const main = read("src/main.tsx");
    const globalCss = read("src/styles/global.css");

    expect(footer).toContain("https://bluestock.in/developers/brand-guide/");
    expect(footer).toContain("https://fontawesome.com/");
    expect(footer).toContain("https://icons.getbootstrap.com/");
    expect(footer).toContain("https://www.flaticon.com/");
    expect(footer).toContain("flaticon-strip");
    expect(footer).toContain("flaticon-attribution-list");
    expect(footer).toContain("Meet Our Logo");
    expect(footer).toContain("Brand Colors");
    expect(footer).toContain("Typography");
    expect(footer).toContain("/assets/brand/logo/logo.webp");
    expect(footer).toContain("/assets/brand/logo/logo.png");
    expect(footer).toContain("/assets/brand/logo/logo.jpg");
    expect(footer).toContain("https://www.flaticon.com/free-icon/puzzle_147380");
    expect(footer).toContain("https://www.flaticon.com/free-icon/brain_2591936");
    expect(footer).toContain("https://www.flaticon.com/free-icon/trophy_4692522");
    expect(footer).toContain("https://www.flaticon.com/authors/freepik");
    expect(footer).toContain("icon designed by");

    expect(html).not.toContain("cdnjs.cloudflare.com/ajax/libs/font-awesome");
    expect(html).not.toContain("cdn.jsdelivr.net/npm/bootstrap-icons");
    expect(html).toContain('rel="manifest"');
    expect(main).toContain("@fortawesome/fontawesome-free/css/all.min.css");
    expect(main).toContain("bootstrap-icons/font/bootstrap-icons.css");
    expect(globalCss).toContain('i[class^="fa"]');
    expect(globalCss).toContain('i[class^="bi"]');
    expect(globalCss).toContain("font-style: normal;");
  });
});
