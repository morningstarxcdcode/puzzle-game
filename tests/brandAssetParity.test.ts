import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const hashFile = (relativePath: string): string => {
  const file = readFileSync(join(process.cwd(), relativePath));
  return createHash("sha256").update(file).digest("hex");
};

const listFiles = (relativeDir: string): string[] => {
  return readdirSync(join(process.cwd(), relativeDir)).sort();
};

describe("brand assets parity", () => {
  test("project assets match Brand - Guidelines source files", () => {
    const fixedPairs: Array<[string, string]> = [
      ["Brand - Guidelines/logo.webp", "public/assets/brand/logo/logo.webp"],
      ["Brand - Guidelines/logo.png", "public/assets/brand/logo/logo.png"],
      ["Brand - Guidelines/logo.jpg", "public/assets/brand/logo/logo.jpg"],
      ["Brand - Guidelines/Poppins/OFL.txt", "public/assets/brand/fonts/Poppins-OFL.txt"],
      ["Brand - Guidelines/Open_Sans,Poppins/Open_Sans/OFL.txt", "public/assets/brand/fonts/OpenSans-OFL.txt"]
    ];

    for (const [sourcePath, projectPath] of fixedPairs) {
      expect(hashFile(projectPath)).toBe(hashFile(sourcePath));
    }

    const poppinsSourceFiles = listFiles("Brand - Guidelines/Poppins").filter((file) => file.endsWith(".ttf"));
    const poppinsProjectFiles = listFiles("public/assets/brand/poppins").filter((file) => file.endsWith(".ttf"));
    expect(poppinsProjectFiles).toEqual(poppinsSourceFiles);

    for (const fileName of poppinsSourceFiles) {
      expect(hashFile(`public/assets/brand/poppins/${fileName}`)).toBe(hashFile(`Brand - Guidelines/Poppins/${fileName}`));
    }

    const openSansSourceFiles = listFiles("Brand - Guidelines/Open_Sans,Poppins/Open_Sans/static").filter((file) =>
      file.endsWith(".ttf")
    );
    const openSansProjectFiles = listFiles("public/assets/brand/opensans").filter((file) => file.endsWith(".ttf"));
    expect(openSansProjectFiles).toEqual(openSansSourceFiles);

    for (const fileName of openSansSourceFiles) {
      expect(hashFile(`public/assets/brand/opensans/${fileName}`)).toBe(
        hashFile(`Brand - Guidelines/Open_Sans,Poppins/Open_Sans/static/${fileName}`)
      );
    }
  });
});
