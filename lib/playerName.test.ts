import { describe, expect, it } from "vitest";
import { cleanPlayerName, shortenPlayerName } from "./playerName";

describe("cleanPlayerName", () => {
  it("puts a trailing particle back before the surname, with capitals", () => {
    expect(cleanPlayerName("ayoub khafi el")).toBe("Ayoub El Khafi");
    expect(cleanPlayerName("youssef fahli al")).toBe("Youssef Al Fahli");
    expect(cleanPlayerName("reda chgraoui ech")).toBe("Reda Ech Chgraoui");
  });

  it("capitalises a lowercase surname in a mixed-case name", () => {
    expect(cleanPlayerName("Hamza malki")).toBe("Hamza Malki");
  });

  it("keeps lowercase particles inside a properly written name", () => {
    expect(cleanPlayerName("Diogo da Silva")).toBe("Diogo da Silva");
    expect(cleanPlayerName("Brahim El Idrissi Bouzidi")).toBe("Brahim El Idrissi Bouzidi");
  });

  it("drops stray whitespace", () => {
    expect(cleanPlayerName("Abdellah Farah\t")).toBe("Abdellah Farah");
  });
});

describe("shortenPlayerName", () => {
  it("shortens long names to initial + surname", () => {
    expect(shortenPlayerName("Diogo Filipe Spencer Marques")).toBe("D. Marques");
    expect(shortenPlayerName("Naoufal Mohamed Tahiri")).toBe("N. Tahiri");
  });

  it("keeps the particle with the surname", () => {
    expect(shortenPlayerName("ayoub khafi el")).toBe("A. El Khafi");
    expect(shortenPlayerName("S. El Bouchqali")).toBe("S. El Bouchqali");
    expect(shortenPlayerName("Diogo da Silva")).toBe("D. da Silva");
  });

  it("leaves short names as they are", () => {
    expect(shortenPlayerName("R. Silva")).toBe("R. Silva");
    expect(shortenPlayerName("Megue")).toBe("Megue");
  });
});
