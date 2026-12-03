import { describe, expect, it } from "vitest";
import { NotFoundError } from "@prismicio/client";
import { homeProjects, loadHome, type HomeClient } from "./home-load";

const link = (uid: string, extra: Record<string, unknown> = {}) => ({
  case_study: {
    link_type: "Document",
    type: "case_study",
    id: uid,
    uid,
    data: { title: uid },
    ...extra,
  },
});
const producing = (...rows: unknown[]) =>
  ({
    uid: "producing",
    type: "page",
    data: { slices: [{ slice_type: "case_study_grid", primary: { case_studies: rows } }] },
  }) as never;
const photo = {
  url: "https://images.prismic.io/x/p.jpg",
  alt: "P",
  dimensions: { width: 3, height: 2 },
};
const study = (uid: string, slices: unknown[] = []) =>
  ({
    uid,
    type: "case_study",
    data: {
      title: `${uid} - Role`,
      thumbnail: {
        url: `https://images.prismic.io/x/${uid}.jpg`,
        alt: "",
        dimensions: { width: 16, height: 9 },
      },
      slices,
    },
  }) as never;

describe("homeProjects", () => {
  it("follows the Producing grid's order and leaves out what it does not list", () => {
    const out = homeProjects(producing(link("b"), link("a")), [study("a"), study("b"), study("c")]);
    expect(out.map((p) => p.uid)).toEqual(["b", "a"]);
    expect(out[0]).toMatchObject({ href: "/producing/b", title: "b - Role" });
  });

  it("carries each project's stills", () => {
    const grid = {
      slice_type: "photo_grid",
      primary: { photos: [{ image: photo }, { image: photo }] },
    };
    const [p] = homeProjects(producing(link("a")), [study("a", [grid])]);
    expect(p.stills).toHaveLength(2);
  });

  it("skips a listed study that is not published", () => {
    expect(homeProjects(producing(link("gone")), [])).toEqual([]);
  });
});

describe("loadHome", () => {
  const client = (producingDoc: unknown | Error): HomeClient => ({
    async getByUID(_type: "page", uid: string) {
      if (uid === "home")
        return { uid: "home", type: "page", data: { slices: [], title: [] } } as never;
      if (producingDoc instanceof Error) throw producingDoc;
      return producingDoc as never;
    },
    async getAllByType() {
      return [study("a")];
    },
  });

  it("gives the projects with the home page", async () => {
    const data = await loadHome(client(producing(link("a"))));
    expect(data.projects.map((p) => p.uid)).toEqual(["a"]);
  });

  it("a missing Producing page costs only the projects", async () => {
    const data = await loadHome(client(new NotFoundError("none", "https://x", undefined)));
    expect(data.projects).toEqual([]);
  });

  it("puts Nairobi on the sheet by its first photo, and does without it when missing", async () => {
    const withNairobi: HomeClient = {
      ...client(producing(link("a"))),
      async getByUID(_type: "page", uid: string) {
        if (uid === "nairobi")
          return {
            uid,
            type: "page",
            data: {
              slices: [{ slice_type: "photo_grid", primary: { photos: [{ image: photo }] } }],
            },
          } as never;
        return client(producing(link("a"))).getByUID("page", uid);
      },
    };
    expect((await loadHome(withNairobi)).nairobiCover?.url).toBe(photo.url);
    const without: HomeClient = {
      ...client(producing(link("a"))),
      async getByUID(_type: "page", uid: string) {
        if (uid === "nairobi") throw new NotFoundError("none", "https://x", undefined);
        return client(producing(link("a"))).getByUID("page", uid);
      },
    };
    expect((await loadHome(without)).nairobiCover).toBeNull();
  });

  it("an outage stays loud", async () => {
    await expect(loadHome(client(new Error("503")))).rejects.toThrow("503");
  });
});
